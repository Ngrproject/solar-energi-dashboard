# BUKU PANDUAN LENGKAP SISTEM WEBSITE
## SOLAR ENERGY MONITORING SYSTEM — WEB DASHBOARD & CLOUD ANALYTICS
**Stasiun Meteorologi BMKG Cilacap & Universitas Putra Bangsa (UPB)**  
*Dokumen No: DOC-WEB-BMKG-UPB-2026-v1.0 | Edisi: Desember 2026*

---

## LEMBAR IDENTITAS DOKUMEN & PENGESAHAN

| Parameter Dokumen | Rincian Keterangan |
|:---|:---|
| **Judul Dokumen** | Buku Panduan Lengkap Sistem Website & Integrasi Cloud Database |
| **Nama Aplikasi Web** | Solar Energy Monitoring System Dashboard (`solar energi dash`) |
| **Nomor Dokumen** | `DOC-WEB-BMKG-UPB-2026-v1.0` |
| **Klasifikasi Dokumen** | Dokumentasi Teknis Website, Integrasi Google Sheets, & Panduan Pengguna |
| **Edisi / Versi** | Edisi Lengkap (Versi 1.0) |
| **Tanggal Efektif** | 9 Desember 2026 |
| **URL Produksi Live** | `https://solar-energi-dashboard.vercel.app/` |
| **Institusi Kerjasama** | Badan Meteorologi, Klimatologi, dan Geofisika (BMKG) Stasiun Meteorologi Cilacap & Universitas Putra Bangsa (UPB) |
| **Pengembang Sistem** | NGR Media Engineering |
| **Hak Cipta & Distribusi** | © 2026 BMKG Cilacap & Universitas Putra Bangsa. Disusun sebagai referensi resmi pengoperasian, pemeliharaan, dan pengembangan antarmuka web monitoring energi surya. |

---

## KATA PENGANTAR

Puji syukur dipanjatkan ke hadirat Tuhan Yang Maha Esa atas tersusunnya **Buku Panduan Lengkap Sistem Website Solar Energy Monitoring System**. Buku panduan ini dirancang khusus untuk mendokumentasikan secara menyeluruh arsitektur perangkat lunak aplikasi web (`solar energi dash`), mulai dari tumpukan teknologi frontend, alur komunikasi data waktu nyata dengan **Google Sheets**, logika pemrosesan zona waktu dan validasi data, panduan pengoperasian seluruh fitur 4 tab antarmuka, hingga prosedur instalasi lokal, otomatisasi *cloud* GitHub Actions, serta pemecahan masalah (*troubleshooting*).

Secara khusus, dokumen ini mengulas secara mendalam bagaimana aplikasi web React berbasis *client-side* berkomunikasi secara aman, andal, dan tanpa ketergantungan API Key berbayar dengan Google Sheets sebagai basis data telemetri utama, serta bagaimana mekanisme cadangan (*fallback*) dan validasi silang dengan satelit reanalisis iklim **ECMWF ERA5-Land** serta pyranometer **AWS BMKG** dijalankan.

Diharapkan buku panduan ini dapat membantu teknisi IT, pengamat cuaca (PMG), mahasiswa peneliti, maupun pengembang lanjutan dalam memahami, mengoperasikan, dan mengembangkan sistem website ini secara optimal.

*Cilacap, Desember 2026*  
**Tim Pengembang Sistem & Instrumentasi (NGR Media & UPB × BMKG Cilacap)**

---

## DAFTAR ISI

- [LEMBAR IDENTITAS DOKUMEN & PENGESAHAN](#lembar-identitas-dokumen--pengesahan)
- [KATA PENGANTAR](#kata-pengantar)
- [DAFTAR ISI](#daftar-isi)
- [DAFTAR GAMBAR & DAFTAR TABEL](#daftar-gambar--daftar-tabel)
- [DAFTAR SINGKATAN & ISTILAH TEKNIS](#daftar-singkatan--istilah-teknis)
- [BAB I: PENDAHULUAN & ARSITEKTUR SISTEM WEBSITE](#bab-i-pendahuluan--arsitektur-sistem-website)
  - [1.1 Latar Belakang & Peran Website dalam Ekosistem Sistem](#11-latar-belakang--peran-website-dalam-ekosistem-sistem)
  - [1.2 Tumpukan Teknologi Aktif & Konfigurasi Produksi](#12-tumpukan-teknologi-aktif--konfigurasi-produksi)
  - [1.3 Arsitektur Aliran Data Website End-to-End](#13-arsitektur-aliran-data-website-end-to-end)
  - [1.4 Peta Struktur Direktori & Berkas Sumber Utama](#14-peta-struktur-direktori--berkas-sumber-utama)
- [BAB II: MEKANISME KOMUNIKASI DENGAN GOOGLE SHEETS](#bab-ii-mekanisme-komunikasi-dengan-google-sheets)
  - [2.1 Konsep Koneksi Client-Side Tanpa API Key](#21-konsep-koneksi-client-side-tanpa-api-key)
  - [2.2 Identitas Spreadsheet, Syarat Izin Akses, & Struktur Tab Bulanan](#22-identitas-spreadsheet-syarat-izin-akses--struktur-tab-bulanan)
  - [2.3 Penentuan Target Sheet (Mode AUTO vs Sheet Spesifik) & Endpoint HTTP](#23-penentuan-target-sheet-mode-auto-vs-sheet-spesifik--endpoint-http)
  - [2.4 Diagram Alur Komunikasi Request–Response Google Sheets](#24-diagram-alur-komunikasi-requestresponse-google-sheets)
  - [2.5 Validasi Keamanan & Integritas Respons (Deteksi Privat & Anti-False-Fallback)](#25-validasi-keamanan--integritas-respons-deteksi-privat--anti-false-fallback)
  - [2.6 Parsing CSV, Pemetaan Alias Kolom, & Penanganan Sel Kosong](#26-parsing-csv-pemetaan-alias-kolom--penanganan-sel-kosong)
  - [2.7 Standardisasi Zona Waktu Ganda (UTC Database ke WIB UTC+7)](#27-standardisasi-zona-waktu-ganda-utc-database-ke-wib-utc7)
  - [2.8 Caching Multi-Sheet, Auto-Polling 10 Detik, Toast Notifikasi, & Fallback Mock](#28-caching-multi-sheet-auto-polling-10-detik-toast-notifikasi--fallback-mock)
- [BAB III: PANDUAN PENGOPERASIAN ANTARMUKA 4-TAB WEBSITE](#bab-iii-panduan-pengoperasian-antarmuka-4-tab-website)
  - [3.1 Header Global, Widget Jam Kembar Real-Time, & Bilah Navigasi Sticky](#31-header-global-widget-jam-kembar-real-time--bilah-navigasi-sticky)
  - [3.2 Tab 1: Panel Diagnostik Kesehatan Perangkat](#32-tab-1-panel-diagnostik-kesehatan-perangkat)
  - [3.3 Tab 1: Empat Kartu Ringkasan Metrik Telemetri](#33-tab-1-empat-kartu-ringkasan-metrik-telemetri)
  - [3.4 Tab 1: Tujuh Grafik Interaktif Apache ECharts & Filter Harian Mandiri](#34-tab-1-tujuh-grafik-interaktif-apache-echarts--filter-harian-mandiri)
  - [3.5 Tab 2: Manajemen Data Energi, Pengurutan, & Ekspor CSV/XLSX](#35-tab-2-manajemen-data-energi-pengurutan--ekspor-csvxlsx)
  - [3.6 Tab 3: Komparasi Satelit ERA5-Land ECMWF & Integrasi Google Earth Engine](#36-tab-3-komparasi-satelit-era5-land-ecmwf--integrasi-google-earth-engine)
  - [3.7 Tab 4: Komparasi Sensor Radiasi Pyranometer AWS BMKG](#37-tab-4-komparasi-sensor-radiasi-pyranometer-aws-bmkg)
- [BAB IV: SPESIFIKASI KAMUS DATA & KEANDALAN SISTEM](#bab-iv-spesifikasi-kamus-data--keandalan-sistem)
  - [4.1 Kamus Data 17 Kolom Telemetri Website & Ekspor](#41-kamus-data-17-kolom-telemetri-website--ekspor)
  - [4.2 Fitur Keandalan Aplikasi: Error Boundary & Simulasi 24 Jam](#42-fitur-keandalan-aplikasi-error-boundary--simulasi-24-jam)
- [BAB V: PANDUAN INSTALASI LOKAL, KONFIGURASI CLOUD, & DEPLOYMENT](#bab-v-panduan-instalasi-lokal-konfigurasi-cloud--deployment)
  - [5.1 Prasyarat & Menjalankan Server Pengembangan Lokal (Vite)](#51-prasyarat--menjalankan-server-pengembangan-lokal-vite)
  - [5.2 Konfigurasi Server Jembatan Google Earth Engine Lokal (Opsional)](#52-konfigurasi-server-jembatan-google-earth-engine-lokal-opsional)
  - [5.3 Setup Otomatisasi Cloud GitHub Actions & Repository Secret](#53-setup-otomatisasi-cloud-github-actions--repository-secret)
  - [5.4 Penerbitan Produksi Otomatis ke Hosting Vercel](#54-penerbitan-produksi-ke-hosting-vercel)
- [BAB VI: PEMELIHARAAN & PANDUAN PEMECAHAN MASALAH](#bab-vi-pemeliharaan--panduan-pemecahan-masalah)
  - [6.1 Pemecahan Masalah Komunikasi Google Sheets & Telemetri](#61-pemecahan-masalah-komunikasi-google-sheets--telemetri)
  - [6.2 Pemecahan Masalah Modul ERA5-Land, AWS, & Ekspor Berkas](#62-pemecahan-masalah-modul-era5-land-aws--ekspor-berkas)
- [BAB VII: PENUTUP & REFERENSI KODE SUMBER](#bab-vii-penutup--referensi-kode-sumber)
  - [7.1 Informasi Tim Pengembang & Institusi](#71-informasi-tim-pengembang--institusi)
  - [7.2 Daftar Tautan Produksi & Modul Kode Sumber](#72-daftar-tautan-produksi--modul-kode-sumber)

---

## DAFTAR GAMBAR & DAFTAR TABEL

### Daftar Gambar
* **Gambar 1.1**: Arsitektur Aliran Data Website *End-to-End*
* **Gambar 2.1**: Diagram Sequence Komunikasi Request–Response Website dengan Google Sheets
* **Gambar 3.1**: Alur Otomatisasi Cloud GitHub Actions & Sinkronisasi Satelit ERA5-Land

### Daftar Tabel
* **Tabel 1.1**: Tumpukan Teknologi Aktif Website (`solar energi dash`)
* **Tabel 1.2**: Peta Struktur Direktori dan Berkas Sumber Proyek Website
* **Tabel 2.1**: Perbandingan Strategi Pemanggilan URL Google Sheets (Mode `AUTO` vs Spesifik)
* **Tabel 3.1**: Matriks Indikator dan Ambang Batas Panel Diagnostik (`DiagnosticPanel.jsx`)
* **Tabel 3.2**: Ringkasan Spesifikasi Tujuh Grafik Interaktif Apache ECharts (Tab 1)
* **Tabel 4.1**: Kamus Data 17 Kolom Telemetri Website, Alias Google Sheets, dan Ekspor CSV/XLSX
* **Tabel 6.1**: Panduan Pemecahan Masalah Komunikasi Google Sheets & Data Telemetri
* **Tabel 6.2**: Panduan Pemecahan Masalah Modul Komparasi ERA5-Land, AWS, & Ekspor Berkas

---

## DAFTAR SINGKATAN & ISTILAH TEKNIS

| Singkatan / Istilah | Kepanjangan / Definisi Baku |
|:---|:---|
| **SPA** | *Single Page Application* (aplikasi web satu halaman yang merender pergantian tab secara dinamis di sisi klien tanpa reload peramban) |
| **GViz (`gviz/tq`)** | *Google Visualization Query API* (endpoint kueri publik Google Sheets untuk mengambil isi sheet sebagai CSV terstruktur) |
| **CSV** | *Comma-Separated Values* (format pertukaran data tabular berbasis teks yang dipisahkan tanda koma) |
| **XLSX** | Format berkas lembar kerja Microsoft Excel modern berbasis XML yang diproses oleh pustaka SheetJS |
| **WIB** | Waktu Indonesia Barat (`Asia/Jakarta`, UTC+7) sebagai acuan waktu operasional lokal Stasiun Meteorologi BMKG Cilacap |
| **UTC** | *Coordinated Universal Time* (standar waktu internasional baku acuan meteorologi dunia / WMO dan stempel waktu mentah ESP32) |
| **Polling** | Mekanisme penarikan data berkala di latar belakang setiap interval tertentu (10 detik pada website ini) |
| **Fallback Mock** | Mode cadangan otomatis yang menghasilkan data simulasi realistis agar antarmuka tetap berfungsi saat koneksi cloud terputus |
| **ERA5-Land** | Dataset reanalisis iklim daratan global resolusi tinggi (9 km) dari ECMWF yang diakses melalui Google Earth Engine |
| **SSRD** | *Surface Solar Radiation Downwards* (parameter akumulasi radiasi gelombang pendek matahari permukaan dalam satuan J/m² per jam) |
| **GEE** | *Google Earth Engine* (platform komputasi awan geospasial untuk mengekstrak deret waktu citra satelit) |
| **AWS** | *Automatic Weather Station* (stasiun cuaca otomatis standar operasional BMKG yang dilengkapi sensor pyranometer) |
| **CI/CD** | *Continuous Integration / Continuous Deployment* (otomatisasi alur kerja cloud via GitHub Actions dan Vercel) |
| **Pearson `r` & `R²`** | Koefisien korelasi linier (`r`) dan koefisien determinasi (`R²`) untuk mengevaluasi kesesuaian daya panel surya terhadap radiasi acuan |

---

# BAB I: PENDAHULUAN & ARSITEKTUR SISTEM WEBSITE

### 1.1 Latar Belakang & Peran Website dalam Ekosistem Sistem
Website **Solar Energy Monitoring System** (`solar energi dash`) berfungsi sebagai pusat pemantauan waktu nyata (*real-time telemetry*), manajemen arsip data historis, dan platform analisis komparasi ilmiah bagi sistem akuisisi data energi surya berbasis mikrokontroler ESP32 di Taman Alat Stasiun Meteorologi BMKG Cilacap.

Berbeda dari dasbor konvensional yang membutuhkan server backend khusus berbiaya tinggi untuk sekadar membaca basis data, website ini dirancang dengan arsitektur **Serverless Client-Side SPA** yang langsung di-host secara statis di Vercel. Seluruh proses penarikan data telemetri dari Google Sheets, konversi zona waktu internasional ke lokal, agregasi energi harian/mingguan/bulanan, pemrosesan grafik interaktif, hingga analisis regresi statistik terhadap data satelit dan pyranometer AWS dijalankan secara langsung dan cepat di peramban pengguna (laptop, komputer ruang observasi, tablet, maupun smartphone).

---

### 1.2 Tumpukan Teknologi Aktif & Konfigurasi Produksi
Berdasarkan manifes dependensi `package.json`, konfigurasi bundler `vite.config.js`, dan konfigurasi hosting `vercel.json`, tumpukan teknologi aktif yang menggerakkan website ini dirangkum pada **Tabel 1.1**.

*Tabel 1.1: Tumpukan Teknologi Aktif Website (`solar energi dash`)*

| Lapisan Sistem | Teknologi & Versi | Peran & Keterangan Teknis |
|---|---|---|
| **Antarmuka (UI Framework)** | React `^18.2.0` | Mengelola state aplikasi 4-tab, siklus hidup polling, memoization (`useMemo`), dan komponen UI modular. |
| **Bundler & Dev Server** | Vite `^5.1.6` | Menyediakan server pengembangan cepat di `http://localhost:3000` (`vite.config.js`) dan kompilasi paket produksi ke direktori `dist/`. |
| **Mesin Grafik** | Apache ECharts `^5.5.0` & `echarts-for-react ^3.0.2` | Merender 7 grafik dashboard utama serta kurva komparasi dan diagram pencar (*scatter plot*) pada modul ERA5 & AWS dengan akselerasi Canvas. |
| **Styling & Ikon** | Tailwind CSS `^3.4.1` & Lucide React `^0.344.0` | Styling berbasis utility class responsif dengan font `Inter` dan `JetBrains Mono` (`index.html`). |
| **Pemrosesan Data Klien** | PapaParse `^5.4.1` & SheetJS `xlsx ^0.18.5` | PapaParse membaca CSV Google Sheets dan ERA5-Land; SheetJS membaca berkas `.xlsx`/`.xls` AWS serta mengekspor laporan Excel `.xlsx`. |
| **Layanan Bridge Satelit** | Python + Flask + `earthengine-api` (`server_gee.py`) | Layanan REST API lokal opsional (port `5055`) untuk penarikan langsung citra `ECMWF/ERA5_LAND/HOURLY` dari GEE dan sinkronisasi latar belakang tiap 15 menit. |
| **Otomasi Cloud Data Satelit** | GitHub Actions (`.github/workflows/sync_era5.yml`) | Menjalankan `scripts/sync_era5_cloud.py` setiap hari pukul **03.00 WIB** (20.00 UTC) guna memperbarui cache publik `public/era5_cilacap_latest.csv`. |
| **Cloud Hosting & Routing** | Vercel (`vercel.json`) | Otomatis membangun aplikasi Vite (`npx vite build`) dan menerapkan aturan *SPA rewrite* (`/(.*) -> /index.html`). |

> [!NOTE]
> Di dalam direktori root proyek masih terdapat beberapa berkas kerangka awal berbasis PHP/Laravel (`composer.json`, `routes/web.php`, `config/sheets.php`, `app/Http/Controllers/`, `resources/views/`, dan `.env.example`). Berkas-berkas tersebut merupakan sisa struktur awal sebelum migrasi penuh ke React Vite SPA dan **tidak dieksekusi** baik saat pengembangan lokal (`npm run dev`) maupun pada deployment produksi Vercel.

---

### 1.3 Arsitektur Aliran Data Website End-to-End
Website mengintegrasikan tiga sumber data utama: (1) **Google Sheets** untuk telemetri lapangan ESP32 setiap 10 menit, (2) **Google Earth Engine / Cache GitHub Actions** untuk radiasi satelit ERA5-Land per jam, dan (3) **Data Pyranometer AWS BMKG** untuk validasi lapangan resolusi tinggi. Alur data dari hulu hingga tampilan peramban ditunjukkan pada **Gambar 1.1**.

```mermaid
flowchart TD
    ESP["<b>1. Akuisisi Lapangan ESP32</b><br>Sensor PV & Aki (INA226), Lux (BH1750), RTC<br>Kirim HTTP POST tiap 10 menit ke Google Apps Script"]
    GS["<b>2. Cloud Database Google Sheets</b><br>Tab bulanan berformat Log_YYYY_MM<br>Izin baca publik: Anyone with the link can view"]
    
    ESP ==> GS

    GS -->|"GViz / Export CSV (Polling 10 dtk)"| SOLAR_SVC["<b>3A. solarService.js</b><br>PapaParse, Konversi UTC ke WIB,<br>Validasi Bulan & Cache Multi-Sheet"]
    GEE_CLOUD["<b>3B. Pipeline Satelit ERA5-Land</b><br>GitHub Actions 03:00 WIB -> era5_cilacap_latest.csv<br>atau Bridge Lokal server_gee.py (Port 5055)"] --> ERA5_SVC["<b>era5Service.js</b><br>Konversi SSRD & Time-Shift T-1"]
    AWS_FILE["<b>3C. Berkas Pyranometer AWS BMKG</b><br>Auto-Load Sampel .xlsx atau Upload .xlsx/.csv"] --> AWS_SVC["<b>awsService.js</b><br>Penyelarasan 10 Menit / Per Jam"]

    MOCK["<b>Fallback Mock Generator</b><br>Simulasi 06:00-18:00 WIB<br>(Aktif otomatis jika offline/privat)"]
    SOLAR_SVC -.->|"Jika semua URL gagal"| MOCK

    APP["<b>4. Antarmuka Utama React SPA (src/App.jsx)</b><br>Header Jam Kembar WIB & UTC + Sticky 4-Tab Navigation"]
    SOLAR_SVC --> APP
    MOCK -.-> APP
    ERA5_SVC --> APP
    AWS_SVC --> APP

    T1["<b>Tab 1: Dashboard</b><br>Diagnostik, 4 Kartu, 7 Grafik"]
    T2["<b>Tab 2: Data Energi</b><br>Tabel 17 Kolom & Ekspor CSV/XLSX"]
    T3["<b>Tab 3: Komparasi ERA5</b><br>Pearson r, R², Regresi, Scatter"]
    T4["<b>Tab 4: Komparasi AWS</b><br>Validasi Pyranometer Lapangan"]

    APP --> T1
    APP --> T2
    APP --> T3
    APP --> T4
```
*Gambar 1.1: Arsitektur Aliran Data Website End-to-End*

---

### 1.4 Peta Struktur Direktori & Berkas Sumber Utama
Untuk memudahkan penelusuran dan pemeliharaan kode, seluruh berkas penting dalam direktori proyek dipetakan pada **Tabel 1.2**.

*Tabel 1.2: Peta Struktur Direktori dan Berkas Sumber Proyek Website*

| Path Berkas / Direktori | Kategori | Fungsi Spesifik |
|---|---|---|
| `src/App.jsx` | Core UI | Shell utama aplikasi, pengelola state global, polling 10 detik, toast notifikasi, dan router 4 tab. |
| `src/services/solarService.js` | Service Layer | Klien komunikasi Google Sheets, parser CSV, konversi UTC–WIB, kalkulasi diagnostik/energi/sunshine, dan mock generator. |
| `src/services/era5Service.js` | Service Layer | Parser CSV ERA5, penyelarasan per jam & `timeShiftHour`, statistik regresi/Pearson, dan klien HTTP `server_gee.py`. |
| `src/services/awsService.js` | Service Layer | Parser berkas Excel/CSV AWS BMKG, agregator 10-menit/hourly, dan statistik komparasi pyranometer. |
| `src/utils/csvExporter.js` | Utility | Eksportir tabel Data Energi (CSV & XLSX dalam WIB/UTC) dan hasil komparasi ERA5 (CSV & XLSX). |
| `src/components/RealTimeClock.jsx` | Header UI | Widget jam digital waktu nyata WIB dan UTC yang diperbarui setiap 1 detik. |
| `src/components/DiagnosticPanel.jsx` | Tab 1 UI | Panel diagnostik 6 kotak kesehatan mikrokontroler + stempel waktu log terakhir. |
| `src/components/SummaryCards.jsx` | Tab 1 UI | Empat kartu metrik ringkasan (Panel Surya, Baterai, Akumulasi Energi, dan Lama Penyinaran). |
| `src/components/*EChart*.jsx` & `DeltaWh10mChart.jsx` | Tab 1 UI | Tujuh komponen grafik interaktif berbasis Apache ECharts. |
| `src/components/DataTable.jsx` | Tab 2 UI | Tabel riwayat 17 kolom, pencarian, filter tanggal, pengurutan, paginasi, dan menu ekspor. |
| `src/components/Era5ComparisonPage.jsx` | Tab 3 UI | Antarmuka lengkap komparasi ERA5-Land, GEE sync, dan sub-komponen chart/scatter/tabel. |
| `src/components/AwsComparisonPage.jsx` | Tab 4 UI | Antarmuka komparasi AWS pyranometer dan sub-komponen chart/scatter/tabel. |
| `src/components/ErrorBoundary.jsx` | Reliability | Penangkap error rendering React untuk menjaga Tab ERA5 dan AWS tidak menyebabkan layar putih. |
| `public/era5_cilacap_latest.csv` | Public Cache | Berkas CSV satelit ERA5-Land terbaru agar seluruh perangkat langsung mendapat data tanpa server lokal. |
| `public/5_6289397078577652653.xlsx` | Public Sample | Berkas sampel data pyranometer AWS Stamet BMKG Cilacap yang dimuat otomatis di Tab 4. |
| `scripts/sync_era5_cloud.py` & `.github/workflows/sync_era5.yml` | Cloud Automation | Skrip Python & jadwal cron GitHub Actions harian (03.00 WIB) untuk pembaruan otomatis CSV ERA5. |
| `server_gee.py` | Local Bridge | Server Flask lokal opsional (port `5055`) untuk penarikan data ERA5 secara *live* dari Google Earth Engine. |

---

# BAB II: MEKANISME KOMUNIKASI DENGAN GOOGLE SHEETS

### 2.1 Konsep Koneksi Client-Side Tanpa API Key
Pada umumnya, membaca data dari Google Sheets menggunakan *Google Sheets REST API v4* secara langsung dari aplikasi frontend menimbulkan dua tantangan operasional: (1) kewajiban menyematkan *API Key* atau kredensial *Service Account* di sisi klien (yang berisiko bocor di kode JavaScript publik), dan (2) batasan kuota permintaan API yang ketat.

Untuk mengatasi hal tersebut, modul `src/services/solarService.js` menerapkan teknik **Public Google Visualization Query (`gviz/tq`) & CSV Export Polling**:
* Aplikasi browser mengirimkan permintaan HTTP `GET` standar langsung ke server `docs.google.com`.
* Server Google Sheets mengekspor isi tab lembar kerja terpilih menjadi aliran teks CSV murni (*plain CSV stream*).
* Data CSV yang diterima langsung diurai di memori peramban menggunakan pustaka **PapaParse**, divalidasi, dibersihkan, dan dikonversi menjadi array objek telemetri siap pakai.

Pendekatan ini menjadikan website **100% mandiri tanpa server perantara**, bebas dari risiko kebocoran kredensial rahasia, serta mampu melayani pembaruan data otomatis tiap 10 detik tanpa membebani kuota Google Cloud API.

---

### 2.2 Identitas Spreadsheet, Syarat Izin Akses, & Struktur Tab Bulanan
Di dalam `src/services/solarService.js`, website menyimpan daftar ID Google Spreadsheet target pada konstanta `SPREADSHEET_IDS`:
1. **Spreadsheet Utama**: `1tNRnoSC2yC3ejFei0OsqDqz2w4rHcmbnRGLwnv9aRXc`
2. **Spreadsheet Cadangan (Backup)**: `1ki4BkbqIpI9ZczU3cTeRwgMfEW_ZF_L95ZrZe-W3bfg`

**Syarat Mutlak Izin Berbagi (*Sharing Permission*):**
* Dokumen Google Spreadsheet harus diatur hak aksesnya menjadi **"Anyone with the link can view"** (*Siapa saja yang memiliki tautan dapat melihat*).
* Apabila izin diubah menjadi *Restricted* (Privat), server Google akan mengembalikan halaman HTML layar login Google, sehingga website tidak dapat membaca isi sel data dan akan beralih ke mode cadangan (*Mock Data*).

**Struktur Tab Bulanan (`Log_YYYY_MM`):**
* Perangkat ESP32 (melalui Google Apps Script Webhook) menyimpan rekaman ke lembar kerja (*worksheet/tab*) yang dikelompokkan per bulan kalender dengan format nama baku **`Log_YYYY_MM`** (misalnya `Log_2026_09`, `Log_2026_10`, `Log_2026_11`).
* Fungsi `getAvailableSheetOptions()` pada `solarService.js` secara statis menyediakan daftar pilihan dropdown dari **`Log_2026_08`** hingga **`Log_2027_09`**, ditambah opsi teratas **`AUTO`** (*Sheet Otomatis (Bulan Ini)*).

---

### 2.3 Penentuan Target Sheet (Mode AUTO vs Sheet Spesifik) & Endpoint HTTP
Fungsi utama penarik data adalah `fetchSolarLogs(selectedSheet = 'AUTO')`. Perilaku pencarian sheet dan URL dibedakan secara tegas menjadi dua strategi tergantung nilai `selectedSheet`, sebagaimana dirinci pada **Tabel 2.1**.

*Tabel 2.1: Perbandingan Strategi Pemanggilan URL Google Sheets (Mode `AUTO` vs Spesifik)*

| Aspek Mekanisme | Mode `AUTO` (`selectedSheet === 'AUTO'`) | Mode Sheet Spesifik (contoh: `'Log_2026_10'`) |
|---|---|---|
| **Kandidat Sheet (`sheetCandidates`)** | Dihasilkan dinamis berdasarkan tanggal UTC saat ini:<br>1. `Log_${yyyy}_${mm}` (bulan berjalan)<br>2. `Log_2026_11`<br>3. `Log_2026_10`<br>4. `Log_2026_09`<br>5. `dummy_solar_data`<br>6. `Sheet1` | Hanya berisi `[selectedSheet]` (satu tab spesifik yang dipilih pengguna atau diminta oleh modul komparasi). |
| **Daftar Endpoint URL yang Dicoba** | 1. `/gviz/tq?tqx=out:csv&sheet=<nama>`<br>2. `/export?format=csv&sheet=<nama>`<br>3. `/gviz/tq?tqx=out:csv` *(fallback tab pertama)*<br>4. `/export?format=csv` *(fallback tab pertama)* | 1. `/gviz/tq?tqx=out:csv&sheet=<nama>`<br>2. `/gviz/tq?tqx=out:csv&tq=select%20*&sheet=<nama>` |
| **Kebijakan Fallback Tab Pertama** | Diizinkan sebagai upaya terakhir agar pengguna tetap mendapat data live terbaru jika tab bulan berjalan belum terisi. | **Dilarang keras**. URL tanpa `&sheet=` sengaja tidak dicoba karena Google Sheets akan diam-diam mengirim tab pertama (*default*) saat nama tab tidak ada. |
| **Pengaturan Cache HTTP** | `fetch(url, { cache: 'no-cache' })` untuk memaksa pembaruan segar. | `fetch(url, { cache: 'no-cache' })` untuk memaksa pembaruan segar. |

---

### 2.4 Diagram Alur Komunikasi Request–Response Google Sheets
Alur lengkap eksekusi `fetchSolarLogs()` dari pemicuan di `App.jsx` hingga pengembalian dataset bersih diilustrasikan pada **Gambar 2.1**.

```mermaid
sequenceDiagram
    participant UI as src/App.jsx
    participant Svc as solarService.js
    participant GS as docs.google.com/spreadsheets

    UI->>Svc: fetchSolarLogs(selectedSheet)
    Svc->>Svc: Hitung currentLogSheet (Log_YYYY_MM berbasis UTC)
    loop Iterasi SPREADSHEET_IDS -> sheetCandidates -> urls
        Svc->>GS: HTTP GET url (cache: 'no-cache')
        GS-->>Svc: HTTP Response
        alt !response.ok atau diawali <!DOCTYPE / <html
            Svc->>Svc: Catat error privat -> lanjut URL/ID berikutnya
        else Respons berupa teks CSV
            Svc->>Svc: Papa.parse(csvText, header: true)
            Svc->>Svc: parseAndCleanRows() -> Konversi UTC ke WIB
            alt Sheet berpola Log_YYYY_MM tetapi bulan tidak cocok
                Svc->>Svc: Tolak respons (anti-false-fallback) -> lanjut
            else Data valid ditemukan
                Svc-->>UI: Kembalikan { logs, activeSheetName, isFallback: false }
            end
        end
    end
    opt Seluruh SPREADSHEET_IDS dan URL gagal
        Svc->>Svc: Panggil generateMockLogs()
        Svc-->>UI: Kembalikan { logs: mockLogs, isFallback: true }
    end
```
*Gambar 2.1: Diagram Sequence Komunikasi Request–Response Website dengan Google Sheets*

---

### 2.5 Validasi Keamanan & Integritas Respons (Deteksi Privat & Anti-False-Fallback)
Dalam praktiknya, endpoint publik Google Sheets memiliki perilaku khusus yang harus ditangani secara cermat agar dashboard tidak pernah menampilkan data korup atau salah bulan:

1. **Deteksi Redirect HTML / Spreadsheet Privat (`solarService.js` baris 192–195)**:
   Jika spreadsheet bersifat privat atau sesi akses dibatasi, server Google tetap dapat membalas dengan status HTTP `200 OK`, namun isi body-nya berupa halaman HTML layar login (`<!DOCTYPE html>...` atau mengandung `<html`). Kode langsung memeriksa `!csvText || csvText.trim().startsWith('<!DOCTYPE') || csvText.includes('<html')`. Jika kondisi ini terpenuhi, respons dibuang dan pesan error `"Spreadsheet is private. Please set sharing to 'Anyone with the link can view'."` disimpan.
2. **Validasi Ketat Bulan (`expectedYearMonth`, baris 207–214)**:
   Perilaku bawaan endpoint `gviz/tq` pada Google Sheets sering kali diam-diam mengembalikan isi *sheet* pertama (tab paling kiri) apabila nama tab yang diminta pada parameter `&sheet=Log_YYYY_MM` belum dibuat oleh mikrokontroler. Untuk mencegah data bulan Agustus/September tampil seolah-olah sebagai bulan Oktober/November:
   * Kode mengekstrak pola tahun dan bulan dari nama sheet dengan regex `/^Log_(\d{4})_(\d{2})$/i` menjadi `expectedYearMonth` (misal `"2026-10"`).
   * Kode memverifikasi apakah minimal satu entri pada hasil parsing memiliki `wibDateStr` atau `timestamp` yang mengandung string `YYYY-MM` tersebut (`logs.some(l => ...includes(expectedYearMonth))`).
   * Jika tidak cocok, respons ditolak dan pencocokan berlanjut ke kandidat atau spreadsheet berikutnya.

---

### 2.6 Parsing CSV, Pemetaan Alias Kolom, & Penanganan Sel Kosong
Setelah teks CSV tervalidasi, `Papa.parse` mengubahnya menjadi baris objek dengan opsi `header: true`, `skipEmptyLines: true`, dan `dynamicTyping: true`. Selanjutnya fungsi `parseAndCleanRows(rawRows)` membersihkan setiap baris:

1. **Normalisasi Nama Kolom & Multi-Alias**:
   Setiap kunci header di-trim dan diubah ke huruf kecil (`k.trim().toLowerCase()`), lalu dipetakan secara fleksibel sehingga website kompatibel dengan format kolom firmware ESP32 maupun penamaan sheet versi terdahulu:
   * **Waktu**: `timestamp` atau `time stamp` (baris tanpa timestamp valid atau bernilai `'null'`/`'undefined'` langsung dilewati).
   * **Daya & Energi PV**: `v_pv`, `i_pv`, `p_pv` (dihitung otomatis `v_pv * i_pv` bila `p_pv` kosong), serta `wh_daily` atau `wh_pv_daily`.
   * **Baterai & Normalisasi**: `v_bat`, `i_bat`, `p_bat` (dihitung otomatis `v_bat * i_bat` bila kosong), serta `pv_normalized` / `pv normalized` / `pv_norm` / `scc_eff`.
   * **Dump Load PWM**: `dump_load_pwm` / `load_status` / `dummy_load` / `dummy_load_pwm`, kemudian dinormalisasi via `parseLoadStatus()` menjadi string standar `"PWM X%"` atau `"OFF"` serta nilai numerik `dump_load_pwm` (0–100).
   * **Intensitas Cahaya (Lux)**: `lux` / `lux_val` / `cahaya` / `lux_sensor` (atau kolom apapun yang mengandung kata `'lux'` / `'cahaya'`).
   * **Lama Penyinaran**: `sunshine_jam` / `sunshine_hours_daily` / `sunshine_duration` / `sunshine_hours` / `lama_penyinaran` / `sunshine` (atau kolom yang mengandung `'sunshine'` / `'penyinaran'`).
   * **Diagnostik Sistem**: `uptime_sec`, `esp_temp` / `temp` / `temperature`, `free_heap` / `heap`, `wifi_rssi`, dan `sd_status` (default `'OK'`).
2. **Penanganan Sel Kosong (*Carry-Forward Fallback*)**:
   * Apabila kolom `esp_temp` atau `free_heap` di Google Sheets bernilai kosong (`""` atau `NaN` atau `<= 0`), sistem mengisi celah tersebut menggunakan nilai valid terakhir yang terekam pada baris sebelumnya (`lastValidEspTemp`, nilai awal `35.0°C`; dan `lastValidHeap`, nilai awal `300000` byte) agar grafik dan panel diagnostik tidak mengalami penurunan nilai palsu ke angka nol.
   * Apabila `wifi_rssi` kosong, sistem menetapkan nilai fallback `-65` dBm.

---

### 2.7 Standardisasi Zona Waktu Ganda (UTC Database ke WIB UTC+7)
Seluruh rekaman di Google Sheets dan kartu MicroSD ESP32 diindeks dalam standar waktu internasional **UTC** sesuai kaidah pengamatan meteorologi BMKG/WMO. Modul `solarService.js` menangani konversi waktu dengan presisi sebagai berikut:

1. **Parsing Ketat UTC (`parseUtcTimestamp`)**:
   * Menerima berbagai format penulisan waktu di Google Sheets seperti `"2026-09-09 1:30"`, `"2026-09-09 01:30:18"`, `"2026-09-09T01:30:18Z"`, maupun `"2026/09/09 01:30:00"`.
   * String tanpa penanda zona waktu dipecah komponen tahun, bulan, tanggal, jam, menit, dan detiknya lalu dikonstruksi menggunakan **`Date.UTC(year, month - 1, day, hour, minute, second)`** sehingga tidak pernah tertukar dengan zona waktu lokal perangkat pengguna.
2. **Format Ganda WIB & UTC (`Intl.DateTimeFormat`)**:
   * Objek `Date` UTC diformat menggunakan `Intl.DateTimeFormat('sv-SE', ...)` menjadi string `YYYY-MM-DD HH:mm:ss` untuk dua zona waktu:
     - `timestamp`: Zona **`Asia/Jakarta`** (**WIB / UTC+7**) untuk tampilan grafik dan tabel utama pengguna Indonesia.
     - `timestampUtc`: Zona **`UTC`** untuk referensi waktu baku meteorologi internasional dan opsi ekspor UTC.
   * Turunan cepat juga dibentuk pada setiap objek log: `wibDateStr` (`YYYY-MM-DD`), `wibTimeStr` (`HH:mm`), dan `wibShortDateStr` (`DD/MM HH:mm`).

---

### 2.8 Caching Multi-Sheet, Auto-Polling 10 Detik, Toast Notifikasi, & Fallback Mock
Untuk menjaga kelancaran interaksi sekaligus menjamin keaktualan data, website menerapkan empat mekanisme orkestrasi berikut:

1. **Auto-Polling Latar Belakang 10 Detik (`src/App.jsx`)**:
   * Saat `autoRefresh` aktif (`true`), `useEffect` menjalankan `setInterval` setiap **10.000 ms (10 detik)** memanggil `loadData(true, selectedSheet)` tanpa memunculkan spinner loading (*silent refresh*).
   * **Pengecualian Cerdas Tab ERA5**: Saat pengguna membuka Tab 3 (**`activeTab === 'era5'`**), timer polling otomatis dijeda sementara agar pembaruan state tidak me-reset posisi *zoom* atau filter lini masa analisis satelit.
2. **Deteksi Data Baru & Toast Notifikasi**:
   * `App.jsx` menyimpan stempel waktu baris terakhir sebelumnya di `prevLastTimestamp.current`.
   * Ketika hasil fetch berikutnya memiliki timestamp terbaru yang berbeda dari sebelumnya, state `newDataNotice` diaktifkan selama **4 detik** untuk menampilkan pop-up animasi **"Data Baru Terdeteksi!"** di sudut kanan bawah layar.
3. **Cache Multi-Sheet di Memori (`fetchSolarLogsForSheets`)**:
   * Tab *Komparasi ERA5* dan *Komparasi AWS* sering kali perlu menggabungkan data dari beberapa sheet bulanan sekaligus (misalnya ketika berkas referensi mencakup Oktober dan November).
   * Fungsi `fetchSolarLogsForSheets(sheetNames, forceRefresh)` mengeksekusi `fetchSolarLogs` secara paralel (`Promise.all`), menyimpan hasil sheet non-fallback ke `Map` memori `sheetLogsCache`, men-deduplikasi rekaman berdasarkan timestamp unik, lalu mengurutkannya secara kronologis.
4. **Automatic Fallback Local Mock Generator (`generateMockLogs`)**:
   * Jika seluruh `SPREADSHEET_IDS` gagal dijangkau (misalnya peramban offline atau izin sheet berubah privat), `fetchSolarLogs` otomatis menghasilkan dataset tiruan interval 10 menit khusus jam penyinaran matahari (**06:00–18:00 WIB**, mulai 1 Agustus 2026 hingga waktu saat ini) mengikuti kurva sinusoidal realistis lengkap dengan fluktuasi Lux (puncak ~85.000 lx), Wh harian, suhu, heap, RSSI, dan PWM dump load.
   * Badge koneksi pada header berubah menjadi **`Mock Data Active`** (oranye) sehingga operator mengetahui bahwa data yang tampil adalah simulasi cadangan.

---

# BAB III: PANDUAN PENGOPERASIAN ANTARMUKA 4-TAB WEBSITE

### 3.1 Header Global, Widget Jam Kembar Real-Time, & Bilah Navigasi Sticky
Bagian paling atas antarmuka (`App.jsx`) selalu menampilkan kontrol global operasional:
* **Identitas Aplikasi**: Logo instansi (`src/assets/logo.png`), judul **"Solar Energy Monitoring System"**, dan subjudul *"Real-Time Data Logging & Cloud Analytics"*.
* **Widget Jam Kembar Real-Time (`RealTimeClock.jsx`)**: Jam digital yang berdetik setiap 1 detik secara sinkron dalam **WIB (biru)** dan **UTC (oranye)**.
* **Pemilih Sheet (`Sheet:`)**: Dropdown untuk memilih `Sheet Otomatis (Bulan Ini)` (`AUTO`) atau mengunci tampilan ke bulan arsip tertentu (`Log_2026_08` s.d. `Log_2027_09`).
* **Badge Status Koneksi**:
  - Hijau **`Sheets Live (<ActiveSheet>)`**: Terhubung langsung ke Google Sheets.
  - Oranye **`Mock Data Active`**: Mode simulasi cadangan aktif (arahkan kursor untuk melihat pesan penyebab error).
* **Tombol Manual Refresh**: Ikon putar di ujung kanan untuk memicu penarikan data Google Sheets saat itu juga.
* **Sticky Navigation Tab Bar**: Bilah tab melayang (`Dashboard`, `Data Energi` beserta badge jumlah total entri `logs.length`, `Komparasi ERA5`, dan `Komparasi AWS`) yang tetap menempel di atas viewport saat halaman digulir. Catatan: mengklik tab `Dashboard` otomatis menyetel pilihan sheet kembali ke `AUTO`.

---

### 3.2 Tab 1: Panel Diagnostik Kesehatan Perangkat
Komponen `DiagnosticPanel.jsx` menerima hasil kalkulasi dari fungsi `calculateDiagnostics(latestRecord)` pada `solarService.js` dan menyajikan stempel waktu log terakhir (`Last Log` dalam WIB & UTC) serta 6 kartu metrik kesehatan mikrokontroler seperti tercantum pada **Tabel 3.1**.

*Tabel 3.1: Matriks Indikator dan Ambang Batas Panel Diagnostik (`DiagnosticPanel.jsx`)*

| Kartu Diagnostik | Sumber Field | Aturan Logika & Ambang Batas |
|---|---|---|
| **Status Device** | `timestamp` & jam WIB saat ini | - **`ONLINE`** (*Aktif Transmisi*, hijau): Jam saat ini `06:00–17:59 WIB`, log terakhir juga pada jam siang, dan selisih waktu log terakhir `<= 30 menit`.<br>- **`STANDBY (SLEEP)`** (*Non-Aktif Malam Hari*, indigo): Jam saat ini `18:00–05:59 WIB` atau log terakhir tercatat pada jam malam (perangkat memang masuk mode tidur hemat daya saat tidak ada matahari).<br>- **`OFFLINE`** (*Gangguan Transmisi Siang*, merah): Jam siang hari tetapi selisih log terakhir `> 30 menit`. |
| **Uptime** | `uptime_sec` | Dikonversi fungsi `formatUptime()` ke format `X Hari, Y Jam, Z Mnt`. |
| **Suhu Device** | `esp_temp` (°C) | - `NORMAL`: `<= 40 °C`<br>- `WARM`: `> 40 °C` s.d. `50 °C`<br>- `HIGH`: `> 50 °C` |
| **Free Memory** | `free_heap` | Sisa RAM dinamis mikrokontroler dikonversi ke kilobyte (`(free_heap / 1024).toFixed(1)` KB). |
| **Wi-Fi** | `wifi_rssi` (dBm) | - `Excellent`: `>= -60 dBm`<br>- `Good`: `-61` s.d. `-75 dBm`<br>- `Fair`: `-76` s.d. `-85 dBm`<br>- `Weak`: `< -85 dBm` |
| **SD Card** | `sd_status` | Status penulisan memori lokal pada kartu MicroSD ESP32 (`OK` / `MOUNTED` / `FAIL`). |

---

### 3.3 Tab 1: Empat Kartu Ringkasan Metrik Telemetri
Komponen `SummaryCards.jsx` menyusun **4 kartu ringkasan** dalam grid responsif 4 kolom. Apabila pengguna memilih tanggal lampau pada filter harian grafik, Kartu 1 dan Kartu 2 otomatis menampilkan nilai puncak (*peak*) pada hari historis tersebut dengan badge `Peak: YYYY-MM-DD`:

1. **Kartu 1 — Panel Surya (PV)**:
   - Menampilkan Daya Utama `P_PV` (**Watt**), Tegangan `V_PV` (**V**), Arus `I_PV` (**A**), dan Intensitas Cahaya (`lux_val`).
   - Saat mode *live*, badge kanan atas otomatis mengategorikan intensitas cahaya:
     * *Sangat Cerah*: `>= 70.000 lx`
     * *Cerah*: `30.000 – 69.999 lx`
     * *Sedang*: `10.000 – 29.999 lx`
     * *Redup*: `1.000 – 9.999 lx`
     * *Gelap / Malam*: `< 1.000 lx`
2. **Kartu 2 — Baterai (BAT)**:
   - Menampilkan Daya `P_BAT` (**Watt**), status arah arus (`CHARGING` saat `p_bat >= 0` atau `DISCHARGING`), Tegangan `V_BAT` (**V**), Arus `I_BAT` (**A**), dan persentase **Normalisasi PV** (`pv_normalized` %).
3. **Kartu 3 — Akumulasi Energi (`Energi Harian` / `Mingguan` / `Bulanan`)**:
   - Dilengkapi tombol switcher **Hari**, **Minggu**, dan **Bulan**.
   - Fungsi `formatEnergy()` mengonversi satuan **Wh** secara otomatis menjadi **kWh** apabila nilai mencapai `>= 1.000 Wh`.
   - Bagian bawah kartu menampilkan perubahan energi 10 menit terakhir (**`Δ Wh (10 Mnt)`** via `calculate10MinWhStats`) serta **Dump Load Status** (`DUMP: PWM X%` atau `DUMP: OFF`).
4. **Kartu 4 — Lama Penyinaran (`Lama Penyinaran`)**:
   - Menampilkan durasi penyinaran matahari efektif (**Jam**) dengan tombol switcher **Hari**, **Minggu**, dan **Bulan**.
   - Kategori badge durasi: *Sangat Baik* (`>= 8.0 Jam`), *Optimal* (`>= 5.0 Jam`), *Sedang / Berawan* (`>= 2.0 Jam`), atau *Rendah / Hujan* (`< 2.0 Jam`).
   - Bagian bawah menampilkan total **Hari Ini (Reset 00:00)** dan status efektivitas (*Efektif High* `>= 6 Jam`, *Efektif Sedang* `>= 3 Jam`, *Terbatas* `< 3 Jam`).

---

### 3.4 Tab 1: Tujuh Grafik Interaktif Apache ECharts & Filter Harian Mandiri
Setiap kartu grafik pada Tab 1 dilengkapi pemilih periode (**Harian / Mingguan / Bulanan**) dan pemilih tanggal (`<input type="date">`) pada Mode Harian yang tersinkronisasi untuk menginspeksi rekaman detail per 10 menit pada tanggal mana pun. Rincian ketujuh grafik tercantum pada **Tabel 3.2**.

*Tabel 3.2: Ringkasan Spesifikasi Tujuh Grafik Interaktif Apache ECharts (Tab 1)*

| No | Komponen | Judul & Jenis Grafik | Parameter & Fitur Interaktif Utama |
|:--:|:---|:---|:---|
| 1 | `PowerEChart.jsx` | Kurva Daya Solar vs Baterai (*Area Line Chart*) | Membandingkan `Daya PV (P_PV)` vs `Daya Baterai (P_BAT)` dalam satuan **Watt** dengan gradasi area biru & hijau serta crosshair tooltip. |
| 2 | `VoltageEChart.jsx` | Kurva Tegangan, Arus & Dummy Load (*Multi-Mode Chart*) | Dilengkapi 4 tombol switcher: **Tegangan (V)** (`V_PV` vs `V_BAT`), **Arus (A)** (`I_PV` vs `I_BAT`), **Load** (Dual Y-Axis Tegangan + Dummy Load PWM %), dan **Semua** (Triple Y-Axis menggabungkan V, A, dan Load %). |
| 3 | `SunshineEChart.jsx` | Lama Penyinaran Matahari (*Bar Chart*) | Akumulasi jam penyinaran efektif harian (Reset 00:00), mingguan, dan bulanan. Tanggal yang sedang aktif disorot warna biru cerah. |
| 4 | `DeltaWh10mChart.jsx` | Laju Produksi Energi 10-Menit (*Bar Chart*) | Menghitung selisih `ΔWh` antar log 10 menit untuk mendeteksi puncak produksi dan penurunan sesaat akibat tutupan awan. |
| 5 | `LuxComparisonChart.jsx` | Komparasi Cahaya Lux (*Dual Y-Axis Chart*) | Membandingkan intensitas cahaya **Lux** (sumbu kanan) terhadap pilihan 7 parameter di sumbu kiri: `P_PV`, `P_BAT`, `V_PV`, `V_BAT`, `sunshine_hours_daily`, `pv_normalized`, atau `dump_load_pwm`. |
| 6 | `PanelEstimationChart.jsx` | Estimasi & Proyeksi Kapasitas Panel (*Comparison Chart*) | Membandingkan performa terukur panel riil **50 Wp (0.25 m², skala 1x)** terhadap estimasi luas standar **1 m² ekivalen 200 Wp (skala 4x)** dengan sakelar **Daya (Watt)** vs **Akumulasi Energi (Wh)**. |
| 7 | `DailyWhEChart.jsx` | Akumulasi Energi Periodik (*Bar Chart*) | Total produksi energi harian (Reset 00:00), mingguan, atau bulanan dengan konversi otomatis `Wh` ke `kWh` bila nilai puncak `>= 1.000 Wh`. |

---

### 3.5 Tab 2: Manajemen Data Energi, Pengurutan, & Ekspor CSV/XLSX
Komponen `DataTable.jsx` menampilkan basis data historis lengkap dalam tabel terstruktur **17 kolom**:
* **Kontrol Pencarian & Filter**:
  - *Live Search*: Memfilter baris seketika berdasarkan kata kunci timestamp, tegangan/daya, Lux, normalisasi PV, lama penyinaran, RSSI, status Dummy Load, maupun status SD Card.
  - *Date Range Filter*: Input tanggal **Dari** dan **Sampai** untuk menyaring rentang data tampilan dan ekspor.
  - *Pengurutan Fleksibel (Sorting)*: Dropdown **Urutkan** + tombol arah **ASC / DESC**, serta mendukung klik langsung pada judul kolom tabel.
  - *Reset*: Mengembalikan seluruh filter, pengurutan, dan paginasi ke kondisi bawaan.
* **Paginasi**: Pilihan tampilkan **15**, **50**, atau **100** entri per halaman lengkap dengan navigasi halaman mundur/maju.
* **Ekspor Data Multi-Format (`src/utils/csvExporter.js`)**:
  Tombol **Export Data** membuka dropdown berisi 4 opsi unduhan dengan susunan 17 kolom yang seragam:
  1. `CSV (WIB / UTC+7)` — Format teks `.csv` dengan stempel waktu lokal WIB.
  2. `CSV (UTC / GMT+0)` — Format teks `.csv` dengan stempel waktu baku internasional UTC (identik standar logger ESP32).
  3. `Excel XLSX (WIB / UTC+7)` — Berkas spreadsheet `.xlsx` terformat dengan lebar kolom otomatis (WIB).
  4. `Excel XLSX (UTC / GMT+0)` — Berkas spreadsheet `.xlsx` terformat (UTC).

---

### 3.6 Tab 3: Komparasi Satelit ERA5-Land ECMWF & Integrasi Google Earth Engine
Tab ketiga (`Era5ComparisonPage.jsx` + `era5Service.js`) memvalidasi luaran panel surya lapangan terhadap data radiasi permukaan dataset **`ECMWF/ERA5_LAND/HOURLY`** (variabel `surface_solar_radiation_downwards_hourly`, koordinat Stamet BMKG Cilacap `-7.7187090, 109.0146142`).

* **Konversi Fisika Satuan Satelit**:
  Dataset ERA5-Land menyimpan integral energi radiasi per jam dalam satuan `J/m²`. Sistem mengonversinya menjadi fluks daya radiasi rata-rata per jam (`W/m²`) dan energi (`kWh/m²`):
  ```text
  Flux Radiasi (W/m²)   = Radiasi Akumulasi (J/m²) / 3600 detik   [dibatasi maks fisik 1400 W/m²]
  Energi Radiasi (kWh/m²) = Flux Radiasi (W/m²) / 1000
  ```
* **Mekanisme Sumber Data & Otomasi Cloud Tanpa Server Lokal**:
  1. **Otomasi Cloud GitHub Actions + Cache Publik (`public/era5_cilacap_latest.csv`)**: Website langsung memuat data ERA5 terbaru dari cache publik saat dibuka di perangkat apa pun (HP/tablet/laptop) tanpa mengharuskan laptop kantor menyala. Alur otomasi cloud ditunjukkan pada **Gambar 3.1**.
  2. **Bridge GEE Lokal Opsional (`server_gee.py`)**: Saat dijalankan lokal di port `5055`, website terhubung ke endpoint `/api/status`, `/api/era5`, `/api/era5/sync`, dan `/api/era5/status` serta menampilkan tombol sinkronisasi *live* langsung dari GEE.
  3. **Upload Manual CSV**: Mendukung unggah berkas CSV ekspor langsung dari Google Earth Engine Code Editor maupun CSV sensor pembanding kustom.

```mermaid
flowchart TD
    GEE["<b>1. Google Earth Engine</b><br>Dataset ECMWF/ERA5_LAND/HOURLY<br>Variabel SSRD (J/m² per jam)"]
    GHA["<b>2. Otomasi GitHub Actions (.github/workflows/sync_era5.yml)</b><br>Jadwal Cron Harian 03:00 WIB (20:00 UTC) / Trigger Manual<br>Jalankan scripts/sync_era5_cloud.py via Secret GEE_SERVICE_ACCOUNT_KEY"]
    CSV["<b>3. Pembaruan Cache CSV & Push Git</b><br>Timpa public/era5_cilacap_latest.csv<br>Auto-Commit & Push ke Branch main"]
    VERCEL["<b>4. Auto-Deploy Hosting Vercel</b><br>Bangun ulang dan terbitkan ke CDN global secara otomatis"]
    UI["<b>5. Tab 3 Dashboard (Semua Perangkat)</b><br>Grafik Komparasi, Korelasi r & R², Scatter Plot, & Time-Shift T-1"]

    GEE ==> GHA
    GHA ==> CSV
    CSV ==> VERCEL
    VERCEL ==> UI
```
*Gambar 3.1: Alur Otomatisasi Cloud GitHub Actions & Sinkronisasi Satelit ERA5-Land*

* **Koreksi Penyelarasan Waktu Fisik (`timeShiftHour = -1`)**:
  ECMWF ERA5-Land melabeli data akumulasi jam-jaman pada **akhir interval (`T_end`)**, sedangkan logger darat mengelompokkan pada **awal jam interval (`T_start`)**. Website menyediakan toggle antara **Awal Interval (Rekomendasi - Geser 1 Jam Kiri / `-1`)** yang menyelaraskan interval fisik `[T-1, T]` (terbukti menaikkan korelasi Pearson `r` hingga `0.96–0.97` pada data uji Cilacap) dan **Akhir Interval (Asli GEE / `0`)**.
* **Analitik & Ekspor**: Menyediakan 3 sub-tab (*Kurva Waktu Komparasi* dengan opsi Skala Mandiri / Normalisasi % / Satu Sumbu, *Diagram Pencar Scatter* dengan regresi `y = mx + c`, dan *Tabel Evaluasi* lengkap dengan tombol **Export CSV** & **Export Excel XLSX**), kontrol periode (Harian, Mingguan, Bulanan, Semua), penskalaan panel (`50 Wp` vs `1 m²`), dan filter siang (`06:00–18:00 WIB`).

---

### 3.7 Tab 4: Komparasi Sensor Radiasi Pyranometer AWS BMKG
Tab keempat (`AwsComparisonPage.jsx` + `awsService.js`) digunakan untuk validasi lapangan dan kalibrasi silang terhadap pyranometer stasiun cuaca otomatis (**AWS BMKG**):
* **Auto-Load Sampel & Multi-Format Upload**: Secara otomatis memuat `/5_6289397078577652653.xlsx` (*Sampel AWS Digi Stamet Cilacap*) saat dibuka, dan mendukung unggah berkas **Excel (`.xlsx`, `.xls`)** maupun **CSV (`.csv`)** dengan pendeteksian otomatis kolom tanggal (`tanggal`/`waktu`/`timestamp`/`datetime`/`time`), radiasi rata-rata (`sr_avg`/`sr`/`solar_radiation`/`radiasi`), suhu, kelembaban, dan metadata stasiun.
* **Sinkronisasi Otomatis Sheet Logger (`AUTO_AWS`)**: Membaca bulan dari berkas AWS yang dimuat dan otomatis memanggil `fetchSolarLogsForSheets()` ke Google Sheets agar data sensor logger yang dicocokkan selalu berasal dari bulan yang sama.
* **Resolusi Ganda**: Mendukung pencocokan **10 Menit Presisi** (slot 10 menit identik antara logger dan AWS) maupun **Per Jam (Hourly)**.
* **Tampilan & Kontrol**: Menyediakan kartu statistik korelasi Pearson `r` & `R²`, 3 mode tampilan (*Kurva Komparasi*, *Diagram Pencar Scatter*, *Tabel Evaluasi*), filter Harian/Mingguan/Bulanan, pilihan zona waktu WIB/UTC, opsi siang/24 jam, serta penskalaan luas panel (`50 Wp` vs `1 m² / x4`).

---

# BAB IV: SPESIFIKASI KAMUS DATA & KEANDALAN SISTEM

### 4.1 Kamus Data 17 Kolom Telemetri Website & Ekspor
Setelah melalui normalisasi pada `solarService.js`, seluruh rekaman ditampilkan pada tabel `DataTable.jsx` dan diekspor via `csvExporter.js` dalam format baku **17 kolom** seperti tercantum pada **Tabel 4.1**.

*Tabel 4.1: Kamus Data 17 Kolom Telemetri Website, Alias Google Sheets, dan Ekspor CSV/XLSX*

| No | Header Tabel / Ekspor | Field Internal JS | Alias Kolom Google Sheets yang Diterima | Satuan & Keterangan |
|:--:|:---|:---|:---|:---|
| 1 | `TIMESTAMP` | `timestamp` / `timestampUtc` | `TIMESTAMP`, `timestamp`, `time stamp` | Waktu pencatatan (`YYYY-MM-DD HH:MM:SS`, di-parse sebagai UTC lalu disajikan WIB atau UTC). |
| 2 | `V_PV` | `v_pv` | `V_PV`, `v_pv` | Tegangan panel surya 50 Wp (`Volt`). |
| 3 | `I_PV` | `i_pv` | `I_PV`, `i_pv` | Arus keluaran panel surya (`Ampere`). |
| 4 | `P_PV` | `p_pv` | `P_PV`, `p_pv` (atau dihitung `v_pv * i_pv`) | Daya aktual panel surya (`Watt`). |
| 5 | `WH_DAILY` | `wh_pv_daily` | `WH_DAILY`, `wh_daily`, `wh_pv_daily` | Akumulasi energi harian panel surya (`Wh`, tampil otomatis `kWh` jika >= 1000). |
| 6 | `LUX` | `lux_val` | `LUX`, `lux`, `lux_val`, `cahaya`, `lux_sensor` | Kuat pencahayaan lingkungan dari sensor BH1750 (`lx`). |
| 7 | `SUNSHINE_JAM` | `sunshine_hours_daily` | `SUNSHINE_JAM`, `sunshine_hours_daily`, `sunshine_duration`, `lama_penyinaran` | Akumulasi lama penyinaran matahari efektif harian (`Jam`). |
| 8 | `V_BAT` | `v_bat` | `V_BAT`, `v_bat` | Tegangan terminal baterai aki 12V (`Volt`). |
| 9 | `I_BAT` | `i_bat` | `I_BAT`, `i_bat` | Arus pengisian/pengosongan baterai (`Ampere`). |
| 10 | `P_BAT` | `p_bat` | `P_BAT`, `p_bat` (atau dihitung `v_bat * i_bat`) | Daya transfer baterai (`Watt`). |
| 11 | `PV_NORMALIZED` | `pv_normalized` | `PV_NORMALIZED`, `pv_normalized`, `pv_norm`, `scc_eff` | Persentase daya terhadap kapasitas nominal 50 Wp (`%`). |
| 12 | `DUMP_LOAD_PWM` | `dump_load_pwm` | `DUMP_LOAD_PWM`, `dump_load_pwm`, `load_status`, `dummy_load` | Siklus kerja PWM proteksi beban ballast (`0–100%` atau status `OFF`). |
| 13 | `UPTIME_SEC` | `uptime_sec` | `UPTIME_SEC`, `uptime_sec` | Total waktu nyala ESP32 sejak booting terakhir (`detik`). |
| 14 | `ESP_TEMP` | `esp_temp` | `ESP_TEMP`, `esp_temp`, `temp`, `temperature` | Suhu silikon ESP32 (`°C`, *carry-forward* bila sel kosong). |
| 15 | `FREE_HEAP` | `free_heap` | `FREE_HEAP`, `free_heap`, `heap` | Sisa RAM dinamis ESP32 (`Byte`, *carry-forward* bila sel kosong). |
| 16 | `WIFI_RSSI` | `wifi_rssi` | `WIFI_RSSI`, `wifi_rssi` (default `-65` bila kosong) | Kekuatan sinyal Wi-Fi ESP32 (`dBm`). |
| 17 | `SD_STATUS` | `sd_status` | `SD_STATUS`, `sd_status` (default `OK`) | Status penyimpanan kartu MicroSD (`OK` / `MOUNTED` / `FAIL`). |

---

### 4.2 Fitur Keandalan Aplikasi: Error Boundary & Simulasi 24 Jam
* **Isolasi Error Komponen (`ErrorBoundary.jsx`)**: Membungkus Tab `Komparasi ERA5` dan Tab `Komparasi AWS` di `App.jsx` agar kesalahan parsing berkas yang diunggah pengguna tidak merusak keseluruhan aplikasi; menampilkan pesan error dan tombol pemulihan instan **"Muat Ulang Halaman"**.
* **Pemisahan Polling Latar Belakang**: Polling 10 detik berjalan hanya ketika dibutuhkan, tidak mengganggu interaksi grafik analitik pada Tab ERA5.
* **Resiliensi Offline (`generateMockLogs`)**: Website selalu dapat dibuka dan dievaluasi antarmukanya meskipun koneksi Google Sheets tidak tersedia.

---

# BAB V: PANDUAN INSTALASI LOKAL, KONFIGURASI CLOUD, & DEPLOYMENT

### 5.1 Prasyarat & Menjalankan Server Pengembangan Lokal (Vite)
Pastikan **Node.js (v18+)** dan **npm** telah terpasang di komputer:
```bash
# 1. Masuk ke direktori proyek website
cd "d:\kulyeah\BMKG\solar energi dash"

# 2. Instal seluruh paket dependensi frontend
npm install

# 3. Jalankan server pengembangan lokal (otomatis membuka http://localhost:3000)
npm run dev

# 4. Uji kompilasi paket produksi ke direktori dist/
npm run build
```

---

### 5.2 Konfigurasi Server Jembatan Google Earth Engine Lokal (Opsional)
Apabila operator ingin menarik data satelit ERA5-Land secara *live* langsung dari GEE API melalui komputer lokal:
1. Pastikan **Python 3.10+** terpasang bersama paket `flask`, `flask-cors`, dan `earthengine-api`.
2. Letakkan berkas kredensial *Service Account* Google Cloud bernama **`gee-key.json`** di root direktori proyek (`gee-key.json` sudah diabaikan oleh `.gitignore` agar tidak terunggah ke GitHub).
3. Jalankan server jembatan pada port `5055`:
```bash
npm run gee-server
# atau secara langsung:
python server_gee.py
```
4. Endpoint API yang tersedia secara otomatis di `http://localhost:5055` (dapat diubah via environment variable `VITE_GEE_API_URL`): `/api/status`, `/api/era5`, `/api/era5/sync`, dan `/api/era5/status`.

---

### 5.3 Setup Otomatisasi Cloud GitHub Actions & Repository Secret
Agar file cache satelit `public/era5_cilacap_latest.csv` terbarui otomatis di cloud setiap hari pukul **03.00 WIB** tanpa komputer menyala:
1. Buka repositori GitHub proyek (`Ngrproject/solar-energi-dashboard`).
2. Masuk ke menu **Settings** &rarr; **Secrets and variables** &rarr; **Actions**.
3. Klik **New repository secret**, isi **Name** dengan `GEE_SERVICE_ACCOUNT_KEY`, lalu salin seluruh isi JSON dari file `gee-key.json` ke kolom **Secret**.
4. Alur kerja `.github/workflows/sync_era5.yml` akan otomatis berjalan sesuai jadwal cron `'0 20 * * *'` (20.00 UTC / 03.00 WIB) atau dapat dijalankan seketika via tab **Actions** &rarr; **Run workflow** (`workflow_dispatch`).

---

### 5.4 Penerbitan Produksi Otomatis ke Hosting Vercel
Repositori GitHub terhubung ke platform **Vercel** menggunakan konfigurasi `vercel.json`:
* **Build Command**: `npx vite build`
* **Output Directory**: `dist`
* **SPA Rewrites**: Semua permintaan rute diarahkan ke `/index.html`.

Setiap kali terjadi `git push` ke branch `main` (termasuk commit otomatis dari GitHub Actions saat memperbarui `public/era5_cilacap_latest.csv`), Vercel secara otomatis membangun ulang dan menerbitkan versi terbaru ke URL produksi `https://solar-energi-dashboard.vercel.app/` dalam hitungan detik.

---

# BAB VI: PEMELIHARAAN & PANDUAN PEMECAHAN MASALAH

### 6.1 Pemecahan Masalah Komunikasi Google Sheets & Telemetri
Panduan diagnosis kendala yang berkaitan dengan pembacaan Google Sheets dan tampilan dashboard utama dirangkum pada **Tabel 6.1**.

*Tabel 6.1: Panduan Pemecahan Masalah Komunikasi Google Sheets & Data Telemetri*

| Gejala Masalah | Penyebab Teknis di Sistem | Langkah Perbaikan |
|---|---|---|
| **Header menampilkan badge oranye `Mock Data Active`** | Seluruh URL `SPREADSHEET_IDS` gagal dijangkau, jaringan terputus, atau spreadsheet masih privat (mengembalikan HTML login). | 1. Pastikan koneksi internet aktif.<br>2. Buka Google Spreadsheet target lalu atur **Share &rarr; General access &rarr; Anyone with the link (Viewer)**.<br>3. Tekan tombol Refresh di header dashboard. |
| **Memilih sheet bulan tertentu (misal `Log_2026_11`) tetapi data tetap kosong / fallback** | Tab `Log_YYYY_MM` belum terbentuk di Google Sheets, atau respons ditolak validasi `expectedYearMonth` karena sheet kosong. | 1. Periksa Google Spreadsheet apakah nama tab persis mengikuti format `Log_YYYY_MM`.<br>2. Pastikan baris pertama tab berisi header kolom (misal `TIMESTAMP`, `V_PV`, dst.) dan minimal ada 1 baris data bulan bersangkutan. |
| **Status Device tampil `STANDBY (SLEEP)` saat malam hari** | Perilaku normal dari `calculateDiagnostics()` pada jam `18:00–05:59 WIB` karena alat lapang memang berhenti transmisi saat malam. | Tidak memerlukan tindakan perbaikan; status akan otomatis kembali menjadi `ONLINE` saat matahari terbit dan logger mengirim data antara pukul `06:00–17:59 WIB`. |
| **Status Device tampil `OFFLINE` di siang hari** | Selisih antara waktu sekarang dan log terakhir melebihi 30 menit. | 1. Periksa apakah perangkat ESP32 di Taman Alat terhubung ke Wi-Fi.<br>2. Periksa log terbaru langsung di tab bulan berjalan Google Sheets.<br>3. Klik tombol Refresh manual. |
| **Nilai suhu `esp_temp` atau `free_heap` terlihat konstan pada beberapa baris** | Sel terkait pada Google Sheets bernilai kosong `""`, sehingga `parseAndCleanRows()` menerapkan nilai valid terakhir (*carry-forward*). | Periksa skrip Google Apps Script Webhook atau payload JSON dari ESP32 untuk memastikan seluruh kolom terkirim lengkap. |

---

### 6.2 Pemecahan Masalah Modul ERA5-Land, AWS, & Ekspor Berkas
Panduan pemecahan masalah untuk modul analitik dan ekspor tercantum pada **Tabel 6.2**.

*Tabel 6.2: Panduan Pemecahan Masalah Modul Komparasi ERA5-Land, AWS, & Ekspor Berkas*

| Gejala Masalah | Penyebab Teknis di Sistem | Langkah Perbaikan |
|---|---|---|
| **Data satelit ERA5 belum memuat tanggal terbaru di semua device** | Secret `GEE_SERVICE_ACCOUNT_KEY` belum dipasang di GitHub Actions atau belum waktunya jadwal cron 03.00 WIB. | 1. Pastikan secret `GEE_SERVICE_ACCOUNT_KEY` sudah diisi di Settings GitHub.<br>2. Jalankan workflow `Sinkronisasi Otomatis ERA5-Land (GEE)` secara manual dari menu GitHub Actions.<br>3. Atau unggah berkas CSV ekspor GEE melalui tab Upload Manual. |
| **Kurva ERA5 tampak bergeser 1 jam terhadap puncak daya PV** | Konvensi stempel waktu ECMWF menggunakan akhir interval (`T_end`) sedangkan sensor darat menggunakan awal interval (`T_start`). | Pastikan pengaturan pergeseran waktu berada pada opsi **Awal Interval (Rekomendasi - Geser 1 Jam Kiri)** (`timeShiftHour = -1`). |
| **Server GEE lokal gagal dihubungi (`Server GEE lokal offline`)** | `server_gee.py` belum dijalankan di port `5055` atau file `gee-key.json` belum ada. | Jalankan `npm run gee-server` secara lokal jika ingin mode *Live GEE*; jika tidak, website tetap berjalan normal menggunakan cache CSV cloud `public/era5_cilacap_latest.csv`. |
| **Unggah berkas AWS BMKG gagal diproses (`awsService.js`)** | Berkas `.xlsx`/`.csv` tidak memuat kolom penanda waktu atau kolom radiasi pyranometer (`sr_avg`/`solar_radiation`/`radiasi`). | Pastikan baris pertama berkas berisi header kolom waktu (`Tanggal`/`Waktu`/`Timestamp`) dan radiasi (`sr_avg`/`Solar_Radiation`). |
| **Tombol Export Data tidak menghasilkan berkas atau isi kosong** | Rentang tanggal filter (*Dari* s.d. *Sampai*) tidak mencakup entri aktif apa pun. | Tekan tombol **Reset** pada halaman Tab 2 (`Data Energi`) sebelum mengklik **Export Data**. |

---

# BAB VII: PENUTUP & REFERENSI KODE SUMBER

### 7.1 Informasi Tim Pengembang & Institusi
* **Institusi Operasional**: Stasiun Meteorologi BMKG Cilacap & Universitas Putra Bangsa (UPB)
* **Pengembang Perangkat Lunak Website**: NGR Media Engineering
* **Lokasi Penerapan**: Taman Alat Cuaca Stasiun Meteorologi BMKG Cilacap, Jawa Tengah

---

### 7.2 Daftar Tautan Produksi & Modul Kode Sumber
* **Website Produksi Live**: [https://solar-energi-dashboard.vercel.app/](https://solar-energi-dashboard.vercel.app/)
* **Repositori GitHub**: `https://github.com/Ngrproject/solar-energi-dashboard`
* **Komponen Utama & Layanan**:
  - [`src/App.jsx`](file:///d:/kulyeah/BMKG/solar%20energi%20dash/src/App.jsx)
  - [`src/services/solarService.js`](file:///d:/kulyeah/BMKG/solar%20energi%20dash/src/services/solarService.js)
  - [`src/services/era5Service.js`](file:///d:/kulyeah/BMKG/solar%20energi%20dash/src/services/era5Service.js)
  - [`src/services/awsService.js`](file:///d:/kulyeah/BMKG/solar%20energi%20dash/src/services/awsService.js)
  - [`src/utils/csvExporter.js`](file:///d:/kulyeah/BMKG/solar%20energi%20dash/src/utils/csvExporter.js)
  - [`scripts/sync_era5_cloud.py`](file:///d:/kulyeah/BMKG/solar%20energi%20dash/scripts/sync_era5_cloud.py)
  - [`.github/workflows/sync_era5.yml`](file:///d:/kulyeah/BMKG/solar%20energi%20dash/.github/workflows/sync_era5.yml)
  - [`server_gee.py`](file:///d:/kulyeah/BMKG/solar%20energi%20dash/server_gee.py)
