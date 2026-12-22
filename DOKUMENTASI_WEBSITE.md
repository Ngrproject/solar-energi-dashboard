# BUKU PANDUAN LENGKAP SISTEM WEBSITE
## SOLAR ENERGY MONITORING SYSTEM — WEB DASHBOARD & CLOUD ANALYTICS
**Stasiun Meteorologi BMKG Cilacap & Universitas Putra Bangsa (UPB)**  
*Dokumen No: DOC-WEB-BMKG-UPB-2026-v1.1 | Edisi Revisi: Desember 2026*

---

## LEMBAR IDENTITAS DOKUMEN & PENGESAHAN

| Parameter Dokumen | Rincian Keterangan |
|:---|:---|
| **Judul Dokumen** | Buku Panduan Lengkap Sistem Website & Integrasi Cloud Database |
| **Nama Aplikasi Web** | Solar Energy Monitoring System Dashboard (`solar energi dash`) |
| **Nomor Dokumen** | `DOC-WEB-BMKG-UPB-2026-v1.1` |
| **Klasifikasi Dokumen** | Dokumentasi Teknis Website, Integrasi Google Sheets, & Panduan Pengguna |
| **Edisi / Versi** | Edisi Revisi 3-Tab (Versi 1.1) |
| **Tanggal Efektif** | 9 Desember 2026 |
| **URL Produksi Live** | `https://solar-energi-dashboard.vercel.app/` |
| **Institusi Kerjasama** | Badan Meteorologi, Klimatologi, dan Geofisika (BMKG) Stasiun Meteorologi Cilacap & Universitas Putra Bangsa (UPB) |
| **Pengembang Sistem** | NGR Media Engineering |
| **Hak Cipta & Distribusi** | © 2026 BMKG Cilacap & Universitas Putra Bangsa. Disusun sebagai referensi resmi pengoperasian, pemeliharaan, dan pengembangan antarmuka web monitoring energi surya. |

---

## KATA PENGANTAR

Puji syukur dipanjatkan ke hadirat Tuhan Yang Maha Esa atas tersusunnya **Buku Panduan Lengkap Sistem Website Solar Energy Monitoring System**. Buku panduan edisi revisi ini dirancang untuk mendokumentasikan secara menyeluruh arsitektur perangkat lunak aplikasi web (`solar energi dash`), mulai dari tumpukan teknologi frontend, alur komunikasi data waktu nyata dengan **Google Sheets**, logika pemrosesan zona waktu dan validasi data, panduan pengoperasian seluruh fitur **3 Tab Utama** antarmuka (*Dashboard*, *Data Energi*, dan *Komparasi AWS*), hingga prosedur instalasi lokal, penerbitan produksi *cloud* di Vercel, serta pemecahan masalah (*troubleshooting*).

Secara khusus, dokumen ini mengulas secara mendalam bagaimana aplikasi web React berbasis *client-side* berkomunikasi secara aman, andal, dan tanpa ketergantungan API Key berbayar dengan Google Sheets sebagai basis data telemetri utama, serta bagaimana mekanisme cadangan (*fallback*) dan validasi silang dengan pyranometer **AWS BMKG** dijalankan.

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
- [BAB III: PANDUAN PENGOPERASIAN ANTARMUKA 3-TAB WEBSITE](#bab-iii-panduan-pengoperasian-antarmuka-3-tab-website)
  - [3.1 Header Global, Widget Jam Kembar Real-Time, & Bilah Navigasi Sticky](#31-header-global-widget-jam-kembar-real-time--bilah-navigasi-sticky)
  - [3.2 Tab 1: Panel Diagnostik Kesehatan Perangkat](#32-tab-1-panel-diagnostik-kesehatan-perangkat)
  - [3.3 Tab 1: Empat Kartu Ringkasan Metrik Telemetri](#33-tab-1-empat-kartu-ringkasan-metrik-telemetri)
  - [3.4 Tab 1: Tujuh Grafik Interaktif Apache ECharts & Filter Harian Mandiri](#34-tab-1-tujuh-grafik-interaktif-apache-echarts--filter-harian-mandiri)
  - [3.5 Tab 2: Manajemen Data Energi, Pengurutan, & Ekspor CSV/XLSX](#35-tab-2-manajemen-data-energi-pengurutan--ekspor-csvxlsx)
  - [3.6 Tab 3: Komparasi Sensor Radiasi Pyranometer AWS BMKG](#36-tab-3-komparasi-sensor-radiasi-pyranometer-aws-bmkg)
- [BAB IV: SPESIFIKASI KAMUS DATA & KEANDALAN SISTEM](#bab-iv-spesifikasi-kamus-data--keandalan-sistem)
  - [4.1 Kamus Data 17 Kolom Telemetri Website & Ekspor](#41-kamus-data-17-kolom-telemetri-website--ekspor)
  - [4.2 Fitur Keandalan Aplikasi: Error Boundary & Simulasi 24 Jam](#42-fitur-keandalan-aplikasi-error-boundary--simulasi-24-jam)
- [BAB V: PANDUAN INSTALASI LOKAL & DEPLOYMENT CLOUD](#bab-v-panduan-instalasi-lokal--deployment-cloud)
  - [5.1 Prasyarat & Menjalankan Server Pengembangan Lokal (Vite)](#51-prasyarat--menjalankan-server-pengembangan-lokal-vite)
  - [5.2 Penerbitan Produksi Otomatis ke Hosting Vercel](#52-penerbitan-produksi-otomatis-ke-hosting-vercel)
- [BAB VI: PEMELIHARAAN & PANDUAN PEMECAHAN MASALAH](#bab-vi-pemeliharaan--panduan-pemecahan-masalah)
  - [6.1 Pemecahan Masalah Komunikasi Google Sheets & Telemetri](#61-pemecahan-masalah-komunikasi-google-sheets--telemetri)
  - [6.2 Pemecahan Masalah Modul Komparasi AWS & Ekspor Berkas](#62-pemecahan-masalah-modul-komparasi-aws--ekspor-berkas)
- [BAB VII: PENUTUP & REFERENSI KODE SUMBER](#bab-vii-penutup--referensi-kode-sumber)
  - [7.1 Informasi Tim Pengembang & Institusi](#71-informasi-tim-pengembang--institusi)
  - [7.2 Daftar Tautan Produksi & Modul Kode Sumber](#72-daftar-tautan-produksi--modul-kode-sumber)

---

## DAFTAR GAMBAR & DAFTAR TABEL

### Daftar Gambar
* **Gambar 1.1**: Arsitektur Aliran Data Website *End-to-End*
* **Gambar 2.1**: Diagram Sequence Komunikasi Request–Response Website dengan Google Sheets
* **Gambar 3.1**: Alur Penyelarasan Data Pyranometer AWS BMKG & Google Sheets (`AUTO_AWS`)

### Daftar Tabel
* **Tabel 1.1**: Tumpukan Teknologi Aktif Website (`solar energi dash`)
* **Tabel 1.2**: Peta Struktur Direktori dan Berkas Sumber Proyek Website
* **Tabel 2.1**: Perbandingan Strategi Pemanggilan URL Google Sheets (Mode `AUTO` vs Spesifik)
* **Tabel 3.1**: Matriks Indikator dan Ambang Batas Panel Diagnostik (`DiagnosticPanel.jsx`)
* **Tabel 3.2**: Ringkasan Spesifikasi Tujuh Grafik Interaktif Apache ECharts (Tab 1)
* **Tabel 4.1**: Kamus Data 17 Kolom Telemetri Website, Alias Google Sheets, dan Ekspor CSV/XLSX
* **Tabel 6.1**: Panduan Pemecahan Masalah Komunikasi Google Sheets & Data Telemetri
* **Tabel 6.2**: Panduan Pemecahan Masalah Modul Komparasi AWS & Ekspor Berkas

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
| **AWS** | *Automatic Weather Station* (stasiun cuaca otomatis standar operasional BMKG yang dilengkapi sensor pyranometer) |
| **Pyranometer** | Instrumen sensor radiasi surya permukaan standar meteorologi (satuan fluks `W/m²`) |
| **Pearson `r` & `R²`** | Koefisien korelasi linier (`r`) dan koefisien determinasi (`R²`) untuk mengevaluasi kesesuaian daya panel surya terhadap radiasi pyranometer AWS |

---

# BAB I: PENDAHULUAN & ARSITEKTUR SISTEM WEBSITE

### 1.1 Latar Belakang & Peran Website dalam Ekosistem Sistem
Website **Solar Energy Monitoring System** (`solar energi dash`) berfungsi sebagai pusat pemantauan waktu nyata (*real-time telemetry*), manajemen arsip data historis, dan platform validasi lapangan terhadap sensor radiasi **Pyranometer AWS BMKG** bagi sistem akuisisi data energi surya berbasis mikrokontroler ESP32 di Taman Alat Stasiun Meteorologi BMKG Cilacap.

Berbeda dari dasbor konvensional yang membutuhkan server backend khusus berbiaya tinggi untuk sekadar membaca basis data, website ini dirancang dengan arsitektur **Serverless Client-Side SPA** yang langsung di-host secara statis di Vercel. Seluruh proses penarikan data telemetri dari Google Sheets, konversi zona waktu internasional ke lokal, agregasi energi harian/mingguan/bulanan, pemrosesan grafik interaktif, hingga analisis regresi statistik terhadap data pyranometer AWS dijalankan secara langsung dan cepat di peramban pengguna (laptop, komputer ruang observasi, tablet, maupun smartphone).

---

### 1.2 Tumpukan Teknologi Aktif & Konfigurasi Produksi
Berdasarkan manifes dependensi `package.json`, konfigurasi bundler `vite.config.js`, dan konfigurasi hosting `vercel.json`, tumpukan teknologi aktif yang menggerakkan website ini dirangkum pada **Tabel 1.1**.

*Tabel 1.1: Tumpukan Teknologi Aktif Website (`solar energi dash`)*

| Lapisan Sistem | Teknologi & Versi | Peran & Keterangan Teknis |
|---|---|---|
| **Antarmuka (UI Framework)** | React `^18.2.0` | Mengelola state aplikasi 3-tab, siklus hidup polling 10 detik, memoization (`useMemo`), dan komponen UI modular. |
| **Bundler & Dev Server** | Vite `^5.1.6` | Menyediakan server pengembangan cepat di `http://localhost:3000` (`vite.config.js`) dan kompilasi paket produksi ke direktori `dist/`. |
| **Mesin Grafik** | Apache ECharts `^5.5.0` & `echarts-for-react ^3.0.2` | Merender 7 grafik dashboard utama serta kurva komparasi dan diagram pencar (*scatter plot*) pada modul AWS dengan akselerasi Canvas. |
| **Styling & Ikon** | Tailwind CSS `^3.4.1` & Lucide React `^0.344.0` | Styling berbasis utility class responsif dengan font `Inter` dan `JetBrains Mono` (`index.html`). |
| **Pemrosesan Data Klien** | PapaParse `^5.4.1` & SheetJS `xlsx ^0.18.5` | PapaParse membaca CSV Google Sheets dan CSV AWS; SheetJS membaca berkas `.xlsx`/`.xls` AWS serta mengekspor laporan Excel `.xlsx`. |
| **Cloud Hosting & Routing** | Vercel (`vercel.json`) | Otomatis membangun aplikasi Vite (`npx vite build`) dan menerapkan aturan *SPA rewrite* (`/(.*) -> /index.html`). |

> [!NOTE]
> Berkas kerangka awal berbasis PHP/Laravel (`composer.json`, `routes/web.php`, `config/sheets.php`, `app/Http/Controllers/`, `.env.example`) maupun modul arsip ERA5/GEE (`Era5ComparisonPage.jsx`, `era5Service.js`, `server_gee.py`) masih tersimpan sebagai arsip di direktori proyek, namun **tidak di-import dan tidak dieksekusi** dalam aplikasi web aktif maupun hasil build produksi Vite (`dist/`).

---

### 1.3 Arsitektur Aliran Data Website End-to-End
Website mengintegrasikan dua aliran data aktif: (1) **Google Sheets** untuk telemetri lapangan ESP32 setiap 10 menit, dan (2) **Data Pyranometer AWS BMKG** untuk kalibrasi silang serta validasi lapangan resolusi 10 menit/per jam. Alur data dari hulu hingga antarmuka 3-tab ditunjukkan pada **Gambar 1.1**.

```mermaid
flowchart TD
    ESP["<b>1. Akuisisi Lapangan ESP32</b><br>Sensor PV & Aki (INA226), Lux (BH1750), RTC<br>Kirim HTTP POST tiap 10 menit ke Google Apps Script"]
    GS["<b>2. Cloud Database Google Sheets</b><br>Tab bulanan berformat Log_YYYY_MM<br>Izin baca publik: Anyone with the link can view"]

    ESP ==> GS

    GS -->|"GViz / Export CSV (Polling 10 dtk)"| SOLAR_SVC["<b>3A. solarService.js</b><br>PapaParse, Konversi UTC ke WIB,<br>Validasi Bulan & Cache Multi-Sheet"]
    AWS_FILE["<b>3B. Berkas Pyranometer AWS BMKG</b><br>Auto-Load Sampel .xlsx atau Upload .xlsx/.csv"] --> AWS_SVC["<b>awsService.js</b><br>Penyelarasan 10 Menit Presisi / Per Jam"]

    MOCK["<b>Fallback Mock Generator</b><br>Simulasi 06:00-18:00 WIB<br>(Aktif otomatis jika offline/privat)"]
    SOLAR_SVC -.->|"Jika semua URL gagal"| MOCK

    APP["<b>4. Antarmuka Utama React SPA (src/App.jsx)</b><br>Header Jam Kembar WIB & UTC + Sticky 3-Tab Navigation"]
    SOLAR_SVC --> APP
    MOCK -.-> APP
    AWS_SVC --> APP

    T1["<b>Tab 1: Dashboard</b><br>Diagnostik, 4 Kartu, 7 Grafik ECharts"]
    T2["<b>Tab 2: Data Energi</b><br>Tabel 17 Kolom & Ekspor CSV/XLSX"]
    T3["<b>Tab 3: Komparasi AWS</b><br>Validasi Pyranometer (Pearson r & R²)"]

    APP --> T1
    APP --> T2
    APP --> T3
```
*Gambar 1.1: Arsitektur Aliran Data Website End-to-End*

---

### 1.4 Peta Struktur Direktori & Berkas Sumber Utama
Untuk memudahkan penelusuran dan pemeliharaan kode aktif website, berkas-berkas utama dipetakan pada **Tabel 1.2**.

*Tabel 1.2: Peta Struktur Direktori dan Berkas Sumber Proyek Website*

| Path Berkas / Direktori | Kategori | Fungsi Spesifik |
|---|---|---|
| `src/App.jsx` | Core UI | Shell utama aplikasi, pengelola state global, polling 10 detik, toast notifikasi, dan router **3 tab** (`Dashboard`, `Data Energi`, `Komparasi AWS`). |
| `src/services/solarService.js` | Service Layer | Klien komunikasi Google Sheets, parser CSV, konversi UTC–WIB, kalkulasi diagnostik/energi/sunshine, dan mock generator. |
| `src/services/awsService.js` | Service Layer | Parser berkas Excel/CSV AWS BMKG, agregator 10-menit presisi/per jam, dan statistik komparasi pyranometer. |
| `src/utils/csvExporter.js` | Utility | Eksportir tabel Data Energi ke format **CSV** dan **Excel (.xlsx)** dalam pilihan zona waktu **WIB** atau **UTC**. |
| `src/components/RealTimeClock.jsx` | Header UI | Widget jam digital waktu nyata WIB dan UTC yang diperbarui setiap 1 detik. |
| `src/components/DiagnosticPanel.jsx` | Tab 1 UI | Panel diagnostik 6 kotak kesehatan mikrokontroler + stempel waktu log terakhir. |
| `src/components/SummaryCards.jsx` | Tab 1 UI | Empat kartu metrik ringkasan (Panel Surya, Baterai, Akumulasi Energi, dan Lama Penyinaran). |
| `src/components/*EChart*.jsx` & `DeltaWh10mChart.jsx` | Tab 1 UI | Tujuh komponen grafik interaktif berbasis Apache ECharts. |
| `src/components/DataTable.jsx` | Tab 2 UI | Tabel riwayat 17 kolom, pencarian, filter tanggal, pengurutan, paginasi, dan menu ekspor. |
| `src/components/AwsComparisonPage.jsx` | Tab 3 UI | Antarmuka komparasi AWS pyranometer lengkap dengan sub-komponen chart, scatter plot, dan tabel evaluasi. |
| `src/components/ErrorBoundary.jsx` | Reliability | Penangkap error rendering React untuk menjaga halaman Komparasi AWS tetap stabil jika terjadi kendala parsing berkas. |
| `public/5_6289397078577652653.xlsx` | Public Sample | Berkas sampel data pyranometer AWS Stamet BMKG Cilacap yang dimuat otomatis di Tab 3 (`Komparasi AWS`). |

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
* Fungsi `getAvailableSheetOptions()` pada `solarService.js` menyediakan daftar pilihan dropdown dari **`Log_2026_08`** hingga **`Log_2027_09`**, ditambah opsi teratas **`AUTO`** (*Sheet Otomatis (Bulan Ini)*).

---

### 2.3 Penentuan Target Sheet (Mode AUTO vs Sheet Spesifik) & Endpoint HTTP
Fungsi utama penarik data adalah `fetchSolarLogs(selectedSheet = 'AUTO')`. Perilaku pencarian sheet dan URL dibedakan secara tegas menjadi dua strategi tergantung nilai `selectedSheet`, sebagaimana dirinci pada **Tabel 2.1**.

*Tabel 2.1: Perbandingan Strategi Pemanggilan URL Google Sheets (Mode `AUTO` vs Spesifik)*

| Aspek Mekanisme | Mode `AUTO` (`selectedSheet === 'AUTO'`) | Mode Sheet Spesifik (contoh: `'Log_2026_10'`) |
|---|---|---|
| **Kandidat Sheet (`sheetCandidates`)** | Dihasilkan dinamis berdasarkan tanggal UTC saat ini:<br>1. `Log_${yyyy}_${mm}` (bulan berjalan)<br>2. `Log_2026_11`<br>3. `Log_2026_10`<br>4. `Log_2026_09`<br>5. `dummy_solar_data`<br>6. `Sheet1` | Hanya berisi `[selectedSheet]` (satu tab spesifik yang dipilih pengguna atau diminta oleh Tab Komparasi AWS). |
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
   * Saat `autoRefresh` aktif (`true`), `useEffect` menjalankan `setInterval` setiap **10.000 ms (10 detik)** memanggil `loadData(true, selectedSheet)` secara senyap tanpa memunculkan spinner loading (*silent refresh*).
2. **Deteksi Data Baru & Toast Notifikasi**:
   * `App.jsx` menyimpan stempel waktu baris terakhir sebelumnya di `prevLastTimestamp.current`.
   * Ketika hasil fetch berikutnya memiliki timestamp terbaru yang berbeda dari sebelumnya, state `newDataNotice` diaktifkan selama **4 detik** untuk menampilkan pop-up animasi **"Data Baru Terdeteksi!"** di sudut kanan bawah layar.
3. **Cache Multi-Sheet di Memori (`fetchSolarLogsForSheets`)**:
   * Tab *Komparasi AWS* sering kali perlu menggabungkan data dari beberapa sheet bulanan sekaligus (misalnya ketika berkas pyranometer mencakup rentang lintas bulan).
   * Fungsi `fetchSolarLogsForSheets(sheetNames, forceRefresh)` mengeksekusi `fetchSolarLogs` secara paralel (`Promise.all`), menyimpan hasil sheet non-fallback ke `Map` memori `sheetLogsCache`, men-deduplikasi rekaman berdasarkan timestamp unik, lalu mengurutkannya secara kronologis.
4. **Automatic Fallback Local Mock Generator (`generateMockLogs`)**:
   * Jika seluruh `SPREADSHEET_IDS` gagal dijangkau (misalnya peramban offline atau izin sheet berubah privat), `fetchSolarLogs` otomatis menghasilkan dataset tiruan interval 10 menit khusus jam penyinaran matahari (**06:00–18:00 WIB**, mulai 1 Agustus 2026 hingga waktu saat ini) mengikuti kurva sinusoidal realistis lengkap dengan fluktuasi Lux (puncak ~85.000 lx), Wh harian, suhu, heap, RSSI, dan PWM dump load.
   * Badge koneksi pada header berubah menjadi **`Mock Data Active`** (oranye) sehingga operator mengetahui bahwa data yang tampil adalah simulasi cadangan.

---

# BAB III: PANDUAN PENGOPERASIAN ANTARMUKA 3-TAB WEBSITE

### 3.1 Header Global, Widget Jam Kembar Real-Time, & Bilah Navigasi Sticky
Bagian paling atas antarmuka (`App.jsx`) selalu menampilkan kontrol global operasional:
* **Identitas Aplikasi**: Logo instansi (`src/assets/logo.png`), judul **"Solar Energy Monitoring System"**, dan subjudul *"Real-Time Data Logging & Cloud Analytics"*.
* **Widget Jam Kembar Real-Time (`RealTimeClock.jsx`)**: Jam digital yang berdetik setiap 1 detik secara sinkron dalam **WIB (biru)** dan **UTC (oranye)**.
* **Pemilih Sheet (`Sheet:`)**: Dropdown untuk memilih `Sheet Otomatis (Bulan Ini)` (`AUTO`) atau mengunci tampilan ke bulan arsip tertentu (`Log_2026_08` s.d. `Log_2027_09`).
* **Badge Status Koneksi**:
  - Hijau **`Sheets Live (<ActiveSheet>)`**: Terhubung langsung ke Google Sheets.
  - Oranye **`Mock Data Active`**: Mode simulasi cadangan aktif (arahkan kursor untuk melihat pesan penyebab error).
* **Tombol Manual Refresh**: Ikon putar di ujung kanan untuk memicu penarikan data Google Sheets saat itu juga.
* **Sticky Navigation Tab Bar**: Bilah tab melayang berisi **3 Tab Utama**: **Dashboard**, **Data Energi** (disertai badge jumlah total entri `logs.length`), dan **Komparasi AWS** yang tetap menempel di atas viewport saat halaman digulir. Catatan: mengklik tab `Dashboard` otomatis menyetel pilihan sheet kembali ke `AUTO`.

---

### 3.2 Tab 1: Panel Diagnostik Kesehatan Perangkat
Komponen `DiagnosticPanel.jsx` menerima hasil kalkulasi dari fungsi `calculateDiagnostics(latestRecord)` pada `solarService.js` dan menyajikan stempel waktu log terakhir (`Last Log` dalam WIB & UTC) serta 6 kartu metrik kesehatan mikrokontroler seperti tercantum pada **Tabel 3.1**.

*Tabel 3.1: Matriks Indikator dan Ambang Batas Panel Diagnostik (`DiagnosticPanel.jsx`)*

| Kartu Diagnostik | Sumber Field | Aturan Logika & Ambang Batas |
|---|---|---|
| **Status Device** | `timestamp` & jam WIB saat ini | - **`ONLINE`** (*Aktif Transmisi*, hijau): Jam saat ini `06:00–17:59 WIB`, log terakhir juga pada jam siang, dan selisih waktu log terakhir `<= 30 menit`.<br>- **`STANDBY (SLEEP)`** (*Non-Aktif Malam Hari*, indigo): Jam saat ini `18:00–05:59 WIB` atau log terakhir tercatat pada jam malam (perangkat masuk mode tidur hemat daya saat tidak ada matahari).<br>- **`OFFLINE`** (*Gangguan Transmisi Siang*, merah): Jam siang hari tetapi selisih log terakhir `> 30 menit`. |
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

### 3.6 Tab 3: Komparasi Sensor Radiasi Pyranometer AWS BMKG
Tab ketiga (`AwsComparisonPage.jsx` + `awsService.js`) digunakan untuk validasi lapangan dan kalibrasi silang antara luaran panel surya logger terhadap instrumen sensor radiasi pyranometer baku stasiun cuaca otomatis (**AWS BMKG**).

```mermaid
flowchart TD
    AWS["<b>1. Sumber Data Pyranometer AWS BMKG</b><br>Auto-Load Sampel (/5_6289397078577652653.xlsx)<br>atau Upload Manual (.xlsx, .xls, .csv)"]
    PARSE["<b>2. Parsing & Deteksi Otomatis (awsService.js)</b><br>Deteksi Kolom Tanggal, sr_avg (W/m²), sr_max, Suhu, RH, Angin<br>Ekstrak Metadata Stasiun & Rentang Bulan (Log_YYYY_MM)"]
    SYNC["<b>3. Sinkronisasi Otomatis Google Sheets (AUTO_AWS)</b><br>Panggil fetchSolarLogsForSheets() sesuai bulan pada berkas AWS"]
    ALIGN["<b>4. Penyelarasan Data & Statistik</b><br>Pilih Resolusi: 10 Menit Presisi atau Per Jam (Hourly)<br>Hitung Pearson r, R², Nilai Puncak, & Skala 50 Wp vs 1 m²"]
    VIEW["<b>5. Visualisasi 3 Mode Tab 3</b><br>Kurva Waktu Sumbu Ganda | Diagram Pencar Scatter | Tabel Evaluasi"]

    AWS ==> PARSE
    PARSE ==> SYNC
    SYNC ==> ALIGN
    ALIGN ==> VIEW
```
*Gambar 3.1: Alur Penyelarasan Data Pyranometer AWS BMKG & Google Sheets (`AUTO_AWS`)*

* **Auto-Load Sampel & Multi-Format Upload**: Secara otomatis memuat `/5_6289397078577652653.xlsx` (*Sampel AWS Digi Stamet Cilacap*) saat dibuka, dan mendukung unggah berkas **Excel (`.xlsx`, `.xls`)** maupun **CSV (`.csv`)** dengan pendeteksian otomatis kolom tanggal (`tanggal`/`waktu`/`timestamp`/`datetime`/`time`), radiasi rata-rata (`sr_avg`/`sr`/`solar_radiation`/`radiasi`), suhu, kelembaban, dan metadata stasiun.
* **Sinkronisasi Otomatis Sheet Logger (`AUTO_AWS`)**: Membaca bulan dari berkas AWS yang dimuat dan otomatis memanggil `fetchSolarLogsForSheets()` ke Google Sheets agar data sensor logger yang dicocokkan selalu berasal dari bulan yang sama (atau memilih sheet secara manual).
* **Resolusi Ganda**: Mendukung pencocokan **10 Menit Presisi** (slot 10 menit identik antara logger dan AWS) maupun **Per Jam (Hourly)**.
* **Tampilan & Kontrol**: Menyediakan kartu statistik korelasi Pearson `r` & `R²`, 3 mode tampilan (*Kurva Komparasi*, *Diagram Pencar Scatter*, *Tabel Evaluasi*), filter Harian/Mingguan/Bulanan, pilihan zona waktu WIB/UTC, opsi siang/24 jam, serta penskalaan luas panel (`50 Wp` fisik `0.25 m²` vs ekivalen `1 m²` / `×4`).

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
* **Isolasi Error Komponen (`ErrorBoundary.jsx`)**: Membungkus Tab `Komparasi AWS` di `App.jsx` agar kesalahan parsing berkas yang diunggah pengguna tidak merusak keseluruhan aplikasi; menampilkan pesan error dan tombol pemulihan instan **"Muat Ulang Halaman"**.
* **Pembaruan Latar Belakang 10 Detik**: Auto-polling aktif secara konsisten setiap 10 detik untuk menjaga seluruh metrik dan grafik tetap mutakhir.
* **Resiliensi Offline (`generateMockLogs`)**: Website selalu dapat dibuka dan dievaluasi antarmukanya meskipun koneksi Google Sheets tidak tersedia.

---

# BAB V: PANDUAN INSTALASI LOKAL & DEPLOYMENT CLOUD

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

### 5.2 Penerbitan Produksi Otomatis ke Hosting Vercel
Repositori GitHub terhubung ke platform **Vercel** menggunakan konfigurasi `vercel.json`:
* **Framework**: `vite`
* **Build Command**: `npx vite build`
* **Output Directory**: `dist`
* **SPA Rewrites**: Semua permintaan rute diarahkan ke `/index.html`.

Setiap kali terjadi `git push` ke branch `main`, Vercel secara otomatis membangun ulang dan menerbitkan versi terbaru ke URL produksi `https://solar-energi-dashboard.vercel.app/` dalam hitungan detik.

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

### 6.2 Pemecahan Masalah Modul Komparasi AWS & Ekspor Berkas
Panduan pemecahan masalah untuk modul komparasi AWS dan ekspor data tercantum pada **Tabel 6.2**.

*Tabel 6.2: Panduan Pemecahan Masalah Modul Komparasi AWS & Ekspor Berkas*

| Gejala Masalah | Penyebab Teknis di Sistem | Langkah Perbaikan |
|---|---|---|
| **Unggah berkas AWS BMKG gagal diproses (`awsService.js`)** | Berkas `.xlsx`/`.xls`/`.csv` tidak memuat kolom penanda waktu atau kolom radiasi pyranometer (`sr_avg`/`solar_radiation`/`radiasi`). | Pastikan baris pertama berkas berisi header kolom waktu (`Tanggal`/`Waktu`/`Timestamp`) dan radiasi (`sr_avg`/`Solar_Radiation`). |
| **Data sensor logger tidak muncul saat membandingkan bulan tertentu di Tab AWS** | Pilihan sheet otomatis (`AUTO_AWS`) tidak menemukan tab `Log_YYYY_MM` pada Google Sheets untuk bulan di berkas AWS. | 1. Pastikan sheet bulan bersangkutan sudah ada dan publik di Google Sheets.<br>2. Atau pilih sumber data sensor secara manual pada kontrol konfigurasi di halaman Tab 3 (`Komparasi AWS`). |
| **Grafik komparasi AWS menampilkan `0` titik cocok** | Rentang tanggal di berkas AWS tidak beririsan dengan data logger Google Sheets, atau filter *Siang Saja* / tanggal tidak sesuai. | Periksa tanggal yang dipilih pada filter harian/mingguan/bulanan dan sesuaikan dengan tanggal yang tersedia pada berkas AWS maupun Google Sheets. |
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
* **Komponen Utama & Layanan Aktif**:
  - [`src/App.jsx`](file:///d:/kulyeah/BMKG/solar%20energi%20dash/src/App.jsx)
  - [`src/services/solarService.js`](file:///d:/kulyeah/BMKG/solar%20energi%20dash/src/services/solarService.js)
  - [`src/services/awsService.js`](file:///d:/kulyeah/BMKG/solar%20energi%20dash/src/services/awsService.js)
  - [`src/utils/csvExporter.js`](file:///d:/kulyeah/BMKG/solar%20energi%20dash/src/utils/csvExporter.js)
  - [`src/components/AwsComparisonPage.jsx`](file:///d:/kulyeah/BMKG/solar%20energi%20dash/src/components/AwsComparisonPage.jsx)
  - [`src/components/DataTable.jsx`](file:///d:/kulyeah/BMKG/solar%20energi%20dash/src/components/DataTable.jsx)
  - [`src/components/DiagnosticPanel.jsx`](file:///d:/kulyeah/BMKG/solar%20energi%20dash/src/components/DiagnosticPanel.jsx)
  - [`src/components/SummaryCards.jsx`](file:///d:/kulyeah/BMKG/solar%20energi%20dash/src/components/SummaryCards.jsx)
