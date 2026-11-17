"""
Google Earth Engine (GEE) - ERA5-Land Local API Server
Solar Energy Monitoring System BMKG Cilacap

Fitur Utama:
  - Otomatis sinkronisasi data ERA5-Land terbaru dari Google Earth Engine
  - Background worker yang memeriksa data baru setiap 15 menit
  - Endpoint REST API untuk query data per jam, status, dan sinkronisasi realtime
"""

import os
import sys
import json
import time
import threading
from datetime import datetime, timedelta, timezone
import ee
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

PORT = 5055
KEY_FILE = 'gee-key.json'
DEFAULT_LAT = -7.7187090
DEFAULT_LON = 109.0146142

is_initialized = False
init_error = None
project_id = 'rich-experience-462701-f1'
client_email = ''

# Global state untuk tracking sinkronisasi otomatis
sync_lock = threading.Lock()
sync_state = {
    'status': 'init',
    'isSyncing': False,
    'latestAvailableWib': None,
    'latestAvailableUtc': None,
    'firstAvailableWib': None,
    'totalRecords': 0,
    'lastSyncTime': None,
    'nextCheckTime': None,
    'message': 'Menunggu inisialisasi awal...'
}

def init_earth_engine():
    global is_initialized, init_error, project_id, client_email
    try:
        if not os.path.exists(KEY_FILE):
            init_error = f"File {KEY_FILE} tidak ditemukan di root direktori."
            print(f"[ERROR] {init_error}")
            return False

        with open(KEY_FILE, 'r') as f:
            key_data = json.load(f)

        project_id = key_data.get('project_id', project_id)
        client_email = key_data.get('client_email', '')

        credentials = ee.ServiceAccountCredentials(client_email, KEY_FILE)
        ee.Initialize(credentials, project=project_id)
        is_initialized = True
        init_error = None
        print(f"[OK] Earth Engine terhubung sukses! Project: {project_id}, Service Account: {client_email}")
        return True
    except Exception as e:
        init_error = str(e)
        is_initialized = False
        print(f"[ERROR] Gagal inisialisasi Earth Engine: {e}")
        return False

# Inisialisasi awal saat server load
init_earth_engine()

def sync_era5_cache(start_date='2026-10-01', lat=DEFAULT_LAT, lon=DEFAULT_LON):
    """
    Mengambil data ERA5-Land dari Google Earth Engine sampai data paling baru yang tersedia,
    lalu memperbarui file cache CSV lokal di folder public/ agar dashboard selalu up to date.
    """
    global is_initialized, sync_state
    if not is_initialized:
        if not init_earth_engine():
            sync_state['status'] = 'error'
            sync_state['message'] = f"Gagal koneksi GEE: {init_error}"
            return False

    with sync_lock:
        sync_state['isSyncing'] = True
        sync_state['status'] = 'syncing'
        sync_state['message'] = 'Sedang memeriksa dan mengunduh data terbaru dari Google Earth Engine...'

    try:
        point = ee.Geometry.Point([lon, lat])

        # Ambil tanggal besok lusa (UTC) sebagai batas akhir query agar seluruh citra terbaru terambil
        now_utc = datetime.now(timezone.utc)
        end_date_filter = (now_utc + timedelta(days=2)).strftime('%Y-%m-%d')

        print(f"[SYNC] Mengambil data ERA5-Land dari GEE: {start_date} s/d {end_date_filter}...")
        dataset = (ee.ImageCollection('ECMWF/ERA5_LAND/HOURLY')
                   .filterBounds(point)
                   .filterDate(start_date, end_date_filter)
                   .select('surface_solar_radiation_downwards_hourly'))

        raw_region = dataset.getRegion(point, 1000).getInfo()
        if not raw_region or len(raw_region) <= 1:
            with sync_lock:
                sync_state['isSyncing'] = False
                sync_state['status'] = 'empty'
                sync_state['message'] = 'Tidak ada citra yang dikembalikan oleh GEE.'
            return False

        header = raw_region[0]
        rows = raw_region[1:]
        time_idx = header.index('time')
        rad_idx = header.index('surface_solar_radiation_downwards_hourly')
        rows.sort(key=lambda r: r[time_idx])

        csv_header = "waktu_UTC,waktu_WIB,latitude,longitude,radiasi_J_m2_per_jam,irradiansi_rata2_W_m2,energi_radiasi_kWh_m2_per_jam\n"
        csv_rows = []
        first_wib = None
        last_wib = None
        last_utc = None

        for r in rows:
            ts_ms = r[time_idx]
            dt_utc = datetime.fromtimestamp(ts_ms / 1000.0, timezone.utc)
            dt_wib = dt_utc + timedelta(hours=7)

            raw_j_m2 = float(r[rad_idx]) if r[rad_idx] is not None else 0.0
            if raw_j_m2 < 0:
                raw_j_m2 = 0.0

            # Rumus fisik: 1 W = 1 J/s -> Watt/m² = Joule/m² / 3600 detik
            flux_w_m2 = round(raw_j_m2 / 3600.0, 2)
            if flux_w_m2 > 1400.0:
                flux_w_m2 = 1400.0

            kwh = round(flux_w_m2 / 1000.0, 4)
            utc_str = dt_utc.strftime('%Y-%m-%d %H:%M:%S')
            wib_str = dt_wib.strftime('%Y-%m-%d %H:%M:%S')

            if first_wib is None:
                first_wib = wib_str
            last_wib = wib_str
            last_utc = utc_str

            csv_rows.append(f"{utc_str},{wib_str},{lat},{lon},{raw_j_m2},{flux_w_m2},{kwh}")

        csv_content = csv_header + "\n".join(csv_rows)

        # Simpan ke file cache publik
        os.makedirs('public', exist_ok=True)
        with open('public/era5_cilacap_latest.csv', 'w', encoding='utf-8') as f:
            f.write(csv_content)
        with open('public/era5_cilacap_october.csv', 'w', encoding='utf-8') as f:
            f.write(csv_content)

        now_wib_str = (now_utc + timedelta(hours=7)).strftime('%Y-%m-%d %H:%M:%S')
        next_check_str = (now_utc + timedelta(hours=7, minutes=15)).strftime('%Y-%m-%d %H:%M:%S')

        with sync_lock:
            sync_state['isSyncing'] = False
            sync_state['status'] = 'success'
            sync_state['latestAvailableWib'] = last_wib
            sync_state['latestAvailableUtc'] = last_utc
            sync_state['firstAvailableWib'] = first_wib
            sync_state['totalRecords'] = len(csv_rows)
            sync_state['lastSyncTime'] = now_wib_str
            sync_state['nextCheckTime'] = next_check_str
            sync_state['message'] = f"Data ERA5-Land berhasil disinkronkan sampai {last_wib} WIB ({len(csv_rows)} data per jam)."

        print(f"[SYNC OK] Berhasil memperbarui {len(csv_rows)} rekaman! Data terbaru GEE: {last_wib} WIB")
        return True

    except Exception as e:
        print(f"[SYNC ERROR] Gagal sinkronisasi data ERA5: {e}")
        with sync_lock:
            sync_state['isSyncing'] = False
            sync_state['status'] = 'error'
            sync_state['message'] = f"Error sinkronisasi: {str(e)}"
        return False

def auto_sync_worker():
    """Background worker yang berjalan terus setiap 15 menit untuk mengecek data baru di GEE"""
    # Jalankan sinkronisasi awal setelah server menyala
    time.sleep(2)
    sync_era5_cache()

    while True:
        try:
            # Tunggu 15 menit (900 detik)
            time.sleep(900)
            print("[AUTO-SYNC] Menjalankan pengecekan otomatis data ERA5 terbaru dari GEE...")
            sync_era5_cache()
        except Exception as e:
            print(f"[AUTO-SYNC LOOP ERROR] {e}")
            time.sleep(60)

# Jalankan worker di background thread
sync_thread = threading.Thread(target=auto_sync_worker, daemon=True)
sync_thread.start()

@app.route('/api/status', methods=['GET'])
def get_status():
    global is_initialized, init_error, sync_state
    if not is_initialized:
        init_earth_engine()

    return jsonify({
        'status': 'connected' if is_initialized else 'error',
        'project': project_id,
        'client_email': client_email,
        'error': init_error,
        'syncState': sync_state,
        'defaultCoordinates': {
            'lat': DEFAULT_LAT,
            'lon': DEFAULT_LON,
            'locationName': 'Stamet BMKG Cilacap'
        }
    })

@app.route('/api/era5/status', methods=['GET'])
def get_era5_status():
    return jsonify(sync_state)

@app.route('/api/era5/sync', methods=['GET', 'POST'])
def trigger_sync():
    """Endpoint untuk memicu sinkronisasi langsung dari dashboard"""
    success = sync_era5_cache()
    return jsonify({
        'success': success,
        'syncState': sync_state
    })

@app.route('/api/era5', methods=['GET'])
def get_era5_data():
    global is_initialized
    if not is_initialized:
        if not init_earth_engine():
            return jsonify({'error': f"Earth Engine belum terhubung: {init_error}"}), 500

    try:
        start_date = request.args.get('start', '2026-10-01')
        end_date = request.args.get('end', 'latest')
        lat = float(request.args.get('lat', DEFAULT_LAT))
        lon = float(request.args.get('lon', DEFAULT_LON))

        # Jika end adalah 'latest', 'now', atau kosong: ambil sampai waktu sekarang + 2 hari
        if not end_date or end_date.lower() in ('latest', 'now', 'today'):
            now_utc = datetime.now(timezone.utc)
            end_date_filter = (now_utc + timedelta(days=2)).strftime('%Y-%m-%d')
            end_date_label = 'Data Terbaru'
        else:
            try:
                end_dt = datetime.strptime(end_date, '%Y-%m-%d')
                end_date_filter = (end_dt + timedelta(days=1)).strftime('%Y-%m-%d')
                end_date_label = end_date
            except Exception:
                end_date_filter = end_date
                end_date_label = end_date

        point = ee.Geometry.Point([lon, lat])

        dataset = (ee.ImageCollection('ECMWF/ERA5_LAND/HOURLY')
                   .filterBounds(point)
                   .filterDate(start_date, end_date_filter)
                   .select('surface_solar_radiation_downwards_hourly'))

        raw_region = dataset.getRegion(point, 1000).getInfo()

        if not raw_region or len(raw_region) <= 1:
            return jsonify({
                'records': [],
                'count': 0,
                'message': f"Tidak ada rekaman ERA5 untuk periode {start_date} s/d {end_date_label}."
            })

        header = raw_region[0]
        rows = raw_region[1:]

        time_idx = header.index('time')
        rad_idx = header.index('surface_solar_radiation_downwards_hourly')
        id_idx = header.index('id')

        rows.sort(key=lambda r: r[time_idx])

        records = []
        for r in rows:
            ts_ms = r[time_idx]
            dt_utc = datetime.fromtimestamp(ts_ms / 1000.0, timezone.utc)
            dt_wib = dt_utc + timedelta(hours=7)

            raw_j_m2 = float(r[rad_idx]) if r[rad_idx] is not None else 0.0
            if raw_j_m2 < 0:
                raw_j_m2 = 0.0

            utc_date_str = dt_utc.strftime('%Y-%m-%d')
            utc_time_str = dt_utc.strftime('%Y-%m-%d %H:%M:%S')
            wib_time_str = dt_wib.strftime('%Y-%m-%d %H:%M:%S')

            # Formula langsung: J/m² dibagi 3600 detik = W/m² rata-rata
            flux_w_m2 = round(raw_j_m2 / 3600.0, 2)
            if flux_w_m2 > 1400.0:
                flux_w_m2 = 1400.0

            records.append({
                'id': r[id_idx],
                'sysIndex': r[id_idx],
                'timestampUtc': utc_time_str,
                'timestampWib': wib_time_str,
                'waktu': wib_time_str,
                'waktu_wib': wib_time_str,
                'waktu_utc': utc_time_str,
                'radiasi_j_m2': raw_j_m2,
                'raw_j_m2': raw_j_m2,
                'delta_j_m2': raw_j_m2,
                'irradiansi_rata2_w_m2': flux_w_m2,
                'era5_w_m2': flux_w_m2,
                'w_m2': flux_w_m2,
                'utcDateStr': utc_date_str,
                'wibDateStr': dt_wib.strftime('%Y-%m-%d'),
                'utcHour': dt_utc.hour,
                'wibHour': dt_wib.hour,
                'hourKeyWib': dt_wib.strftime('%Y-%m-%d %H:00'),
                'hourKeyUtc': dt_utc.strftime('%Y-%m-%d %H:00'),
                'wibHourKey': dt_wib.strftime('%Y-%m-%d %H:00'),
                'utcHourKey': dt_utc.strftime('%Y-%m-%d %H:00'),
                'dateStr': dt_wib.strftime('%Y-%m-%d'),
                'timeStr': dt_wib.strftime('%H:%M')
            })

        csv_header = "waktu_UTC,waktu_WIB,latitude,longitude,radiasi_J_m2_per_jam,irradiansi_rata2_W_m2,energi_radiasi_kWh_m2_per_jam\n"
        csv_rows = []
        for rec in records:
            kwh = round(rec['irradiansi_rata2_w_m2'] / 1000.0, 4)
            csv_rows.append(f"{rec['waktu_utc']},{rec['waktu_wib']},{lat},{lon},{rec['radiasi_j_m2']},{rec['irradiansi_rata2_w_m2']},{kwh}")
        csv_text = csv_header + "\n".join(csv_rows)

        return jsonify({
            'success': True,
            'source': 'Google Earth Engine (Live API)',
            'dataset': 'ECMWF/ERA5_LAND/HOURLY',
            'coordinates': {'lat': lat, 'lon': lon},
            'startDate': start_date,
            'endDate': records[-1]['wibDateStr'] if records else end_date_label,
            'count': len(records),
            'latestWib': records[-1]['waktu_wib'] if records else None,
            'records': records,
            'csvText': csv_text
        })

    except Exception as e:
        print(f"[ERROR] Query ERA5 error: {e}")
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    print(f"Starting GEE Local Server on http://localhost:{PORT}")
    app.run(host='0.0.0.0', port=PORT, debug=False)
