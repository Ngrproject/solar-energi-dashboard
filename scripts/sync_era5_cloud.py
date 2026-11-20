"""
Script Sinkronisasi Otomatis Data ERA5-Land dari Google Earth Engine (Cloud & Local)
Solar Energy Monitoring System - BMKG Cilacap

Dapat dijalankan:
1. Secara lokal: python scripts/sync_era5_cloud.py (membaca gee-key.json)
2. Di Cloud (GitHub Actions): membaca secret GEE_SERVICE_ACCOUNT_KEY dari environment variable
"""

import os
import sys
import json
from datetime import datetime, timedelta, timezone
import ee

LAT = -7.7187090
LON = 109.0146142
START_DATE = '2026-10-01'
PROJECT_ID = 'rich-experience-462701-f1'
OUTPUT_LATEST = 'public/era5_cilacap_latest.csv'
OUTPUT_OCTOBER = 'public/era5_cilacap_october.csv'

def authenticate_gee():
    """Autentikasi ke Google Earth Engine dari Env Var Secret atau File Lokal."""
    # 1. Coba baca dari Environment Variable (GitHub Actions Secret)
    env_key = os.environ.get('GEE_SERVICE_ACCOUNT_KEY')
    if env_key and env_key.strip():
        print("[AUTH] Menggunakan credentials dari GEE_SERVICE_ACCOUNT_KEY environment variable...")
        try:
            # Jika env_key adalah JSON string langsung
            key_data = json.loads(env_key)
            project = key_data.get('project_id', PROJECT_ID)
            client_email = key_data.get('client_email')
            credentials = ee.ServiceAccountCredentials(client_email, key_data=env_key)
            ee.Initialize(credentials, project=project)
            print(f"[AUTH OK] Berhasil terhubung ke GEE (Project: {project}, Account: {client_email})")
            return True
        except Exception as e:
            print(f"[AUTH WARN] Gagal inisialisasi dari JSON string, mencoba path: {e}")
            if os.path.exists(env_key):
                credentials = ee.ServiceAccountCredentials(None, key_file=env_key)
                ee.Initialize(credentials, project=PROJECT_ID)
                return True

    # 2. Coba baca dari file lokal gee-key.json
    local_key_paths = ['gee-key.json', '../gee-key.json']
    for path in local_key_paths:
        if os.path.exists(path):
            print(f"[AUTH] Menggunakan file key lokal: {path}")
            with open(path, 'r', encoding='utf-8') as f:
                key_data = json.load(f)
            project = key_data.get('project_id', PROJECT_ID)
            client_email = key_data.get('client_email')
            credentials = ee.ServiceAccountCredentials(client_email, path)
            ee.Initialize(credentials, project=project)
            print(f"[AUTH OK] Berhasil terhubung ke GEE (Project: {project}, Account: {client_email})")
            return True

    print("[AUTH ERROR] Tidak ditemukan credentials GEE (GEE_SERVICE_ACCOUNT_KEY atau gee-key.json)!")
    return False

def sync_era5():
    if not authenticate_gee():
        sys.exit(1)

    point = ee.Geometry.Point([LON, LAT])
    now_utc = datetime.now(timezone.utc)
    end_date_filter = (now_utc + timedelta(days=2)).strftime('%Y-%m-%d')

    print(f"[FETCH] Mengunduh data ERA5-Land dari {START_DATE} s/d {end_date_filter}...")
    dataset = (ee.ImageCollection('ECMWF/ERA5_LAND/HOURLY')
               .filterBounds(point)
               .filterDate(START_DATE, end_date_filter)
               .select('surface_solar_radiation_downwards_hourly'))

    raw_region = dataset.getRegion(point, 1000).getInfo()
    if not raw_region or len(raw_region) <= 1:
        print("[ERROR] Dataset kosong atau tidak ada data yang dikembalikan oleh GEE.")
        sys.exit(1)

    header = raw_region[0]
    rows = raw_region[1:]
    time_idx = header.index('time')
    rad_idx = header.index('surface_solar_radiation_downwards_hourly')
    rows.sort(key=lambda r: r[time_idx])

    csv_header = "waktu_UTC,waktu_WIB,latitude,longitude,radiasi_J_m2_per_jam,irradiansi_rata2_W_m2,energi_radiasi_kWh_m2_per_jam\n"
    csv_rows = []
    first_wib = None
    last_wib = None

    for r in rows:
        ts_ms = r[time_idx]
        dt_utc = datetime.fromtimestamp(ts_ms / 1000.0, timezone.utc)
        dt_wib = dt_utc + timedelta(hours=7)

        raw_j_m2 = float(r[rad_idx]) if r[rad_idx] is not None else 0.0
        if raw_j_m2 < 0:
            raw_j_m2 = 0.0

        # Rumus fisik: 1 W = 1 J/s -> flux (W/m²) = Joule/m² / 3600 detik
        flux_w_m2 = round(raw_j_m2 / 3600.0, 2)
        if flux_w_m2 > 1400.0:
            flux_w_m2 = 1400.0

        kwh = round(flux_w_m2 / 1000.0, 4)
        utc_str = dt_utc.strftime('%Y-%m-%d %H:%M:%S')
        wib_str = dt_wib.strftime('%Y-%m-%d %H:%M:%S')

        if first_wib is None:
            first_wib = wib_str
        last_wib = wib_str

        csv_rows.append(f"{utc_str},{wib_str},{LAT},{LON},{raw_j_m2},{flux_w_m2},{kwh}")

    csv_content = csv_header + "\n".join(csv_rows) + "\n"

    os.makedirs('public', exist_ok=True)
    with open(OUTPUT_LATEST, 'w', encoding='utf-8') as f:
        f.write(csv_content)
    with open(OUTPUT_OCTOBER, 'w', encoding='utf-8') as f:
        f.write(csv_content)

    print(f"[SUCCESS] Berhasil memperbarui {len(csv_rows)} rekaman ERA5-Land!")
    print(f"[INFO] Rentang data: {first_wib} WIB s/d {last_wib} WIB")
    print(f"[INFO] File tersimpan: {OUTPUT_LATEST} & {OUTPUT_OCTOBER}")

if __name__ == '__main__':
    sync_era5()
