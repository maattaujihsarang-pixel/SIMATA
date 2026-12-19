# SIMATA — Log Perubahan & Kode Rilis Terpusat

Dokumen ini menjadi catatan resmi seluruh perubahan kode dan deployment **SIMATA (MA At-Taujih Sarang)** untuk menggantikan penomoran lama (`BUG xx`). Setiap perubahan yang di-implementasikan dan di-deploy ke VPS diberi **Kode Unik** agar penelusuran regresi, audit perubahan, dan rollback selalu akurat.

---

## Konvensi Penandaan Kode Unik

- **Format Kode**: `SMT-<MODUL>-<URUT>`
  - `SMT-PRINT-xxx` : Pengaturan Cetak, Kop Surat, QR TTE, dan Ekspor Excel (`.xlsx`)
  - `SMT-NILAI-xxx` : Menu Nilai Siswa (Input Nilai, Rekap Kelas & Grafik, Rapor Siswa)
  - `SMT-PRESTASI-xxx` : Menu Prestasi Siswa (Pencatatan, Sertifikat, Papan Peringkat, & Integrasi Rapor)
  - `SMT-JADWAL-xxx` : Jadwal Pelajaran & Responder
  - `SMT-FINANCE-xxx` : Modul Keuangan Madrasah (Dashboard Keuangan, Pengaturan, Kategori Biaya, Tagihan/Invoice, Pembayaran, & Mapping Wali)
  - `SMT-PKG-xxx` : Menu PKG (Penilaian Kinerja Guru Madrasah Kepdirjen Pendis No. 1843/2021) Khusus Admin
  - `SMT-CORE-xxx` : Infrastruktur, Auth, Dashboard Umum, dan Keamanan
- **Tag Cache Aset (`dashboard.html`)**: `?v=smt<NNN>` mengikuti nomor rilis aktif.
- **Aturan Pencatatan**: Hanya perubahan yang benar-benar terverifikasi di Git & produksi yang dicatat di sini.

---

## SOP Standar Implementasi, Testing, & Deploy SIMATA

Alur kerja baku dari awal sampai live produksi untuk setiap perubahan/fitur baru (agar konsisten di setiap tab percakapan baru):

1. **Desain & Persetujuan (Khusus Redesign / Fitur UI Baru)**
   - Jika diminta merancang tampilan baru atau opsi desain, buat gambaran/opsi visual terlebih dahulu dan **tunggu persetujuan user** sebelum mengubah kode.
   - Setelah disetujui, implementasi harus mengikuti referensi pilihan secara presisi.
2. **Aturan Standar Kode & UI SIMATA**
   - **Mobile (`≤ 768px`)**: Seluruh tombol cetak disembunyikan di `public/css/style.css`; tampilan desktop (`> 768px`), layout cetak, dan ekspor `.xlsx` harus tetap utuh.
   - **Istilah**: Dilarang memakai singkatan `Ksg` di mana pun — gunakan `Belum` / `Belum Diisi`.
   - **Cascade & Layout**: `public/css/grades.css` tetap dimuat **setelah** `/css/dashboard.css` di `public/dashboard.html`; pertahankan `@container grd-input-grid (width < 640px)` di `grades.css`.
   - **Kode Unik & Cache**: Tentukan kode `SMT-<MODUL>-<URUT>` berikutnya dan naikkan tag `?v=smt<NNN>` pada aset CSS/JS di `public/dashboard.html`.
   - **Shell Windows PowerShell 5.1**: Jangan gunakan `&&` atau `||`; rangkai perintah dengan `; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE };`.
3. **Test & Verifikasi Lokal (Wajib Lulus Sebelum Commit)**
   - Cek sintaks JS file yang diubah (`node --check public/js/<file>.js`).
   - Cek semua blok inline `<script>` di `public/dashboard.html` dengan `vm.Script`.
   - Jalankan test suite terkait (`node backend/tests/test_bug74_grades_asts_rdm.js`, `node backend/tests/test_print_settings.js`, `node backend/tests/test_frontend_migration.js`, serta test modul terkait). Semua harus exit `0`.
4. **Catat Changelog & Push GitHub**
   - Tambahkan entri rilis baru di bagian atas `## Riwayat Perubahan Terverifikasi` pada `SIMATA_CHANGELOG.md` (tanggal, kode `SMT-...`, tag `?v=smt...`, ringkasan, dan file terkait).
   - Commit dengan pesan berlabel `[SMT-<MODUL>-<URUT>]` lalu push ke `origin/master` (`https://github.com/maattaujihsarang-pixel/SIMATA.git`).
5. **Deploy Aman ke VPS Produksi (`160.19.166.138`)**
   - Target server: `root@160.19.166.138`, folder `/var/www/simata/`, PM2 process `simata-api`.
   - Saat memanggil `ssh` dari PowerShell, **bungkus script bash remote dengan tanda kutip tunggal `'...'`** agar variabel bash tidak hilang dieskpansi PowerShell.
   - Unduh tarball exact commit GitHub ke `/tmp/simata_deploy`, salin **hanya file yang berubah** ke `/var/www/simata/` (jangan pernah menimpa/menghapus `.env`, `backups`, atau `uploads` di server), hapus `/tmp/simata_deploy`, lalu jalankan `pm2 restart all`.
6. **Verifikasi Live HTTPS (`https://simata-attaujih.my.id`)**
   - Cek via `curl.exe -4 -sS --max-time 60`:
     - `/dashboard` (HTTP `200` dan tag `?v=smt<NNN>` terbaru sudah terpasang di HTML)
     - Aset CSS/JS dengan `?v=smt<NNN>` (HTTP `200`)
     - `/api/v1/health` (`{"status":"healthy"}`)
   - Pastikan PM2 `simata-api` berstatus `online`, lalu laporkan hanya hasil verifikasi yang benar-benar diamati.

---

## Status Fitur & Backlog Tertunda (Belum Selesai)

- **Feature Menu Finance (`SMT-FINANCE-xxx`) — Belum Selesai**
  - **Fondasi Eksisting (Feature 005, commit `9546aac` & `9f00c43`)**: Migrasi `backend/migrations/005_finance_foundation.sql` s.d. `007_finance_payments.sql`, endpoint API `/api/v1/finance/*` (`dashboard`, `settings`, `parents`, `fee-categories`, `invoices`, `payments`), stylesheet `public/css/finance.css`, serta entry point `#menu-finance` / `openFinanceApp` di `public/dashboard.html`.
  - **Status**: Belum tuntas / menunggu kelanjutan pengerjaan (penyempurnaan fungsionalitas, tampilan desktop & mobile standar SIMATA, serta integrasi cetak/ekspor bila diperlukan).

- **Catatan Konteks & Aturan Aktif SIMATA**
  - Redesign Mobile **Menu Nilai Siswa** (Input Nilai, Rekap, Rapor) sudah selesai penuh dan live di produksi (`SMT-NILAI-002` s.d. `SMT-NILAI-008`, commit `b5a7a7f`, tag `?v=smt008`).
  - Semua tombol cetak disembunyikan di viewport mobile (`≤ 768px`) di `public/css/style.css`; tampilan desktop tetap utuh.
  - Tidak menggunakan singkatan `Ksg` (gunakan `Belum` / `Belum Diisi`).
  - Setiap perubahan kode & deploy VPS berikutnya wajib memakai kode unik `SMT-<MODUL>-<URUT>` + tag `?v=smt<NNN>` dan dicatat di `SIMATA_CHANGELOG.md`.

---

## Riwayat Perubahan Terverifikasi (Terbaru di Atas)

### `SMT-DASHBOARD-007` — Kalibrasi Skala Default 100% Dashboard Utama Setara Tampilan Zoom 90%
- **Tanggal**: 2026-12-19
- **Tag Cache Aset**: `?v=smt043` (`dashboard-home.css`)
- **Ringkasan**:
  - Menyesuaikan proporsi visual desktop Dashboard Utama (`min-width: 769px`) agar pada zoom browser default **100%** menampilkan kepadatan, skala huruf, ukuran SVG Donut/Grafik, padding card, dan framing *above-the-fold* setara tampilan **90%** menggunakan CSS proporsional murni (tanpa `zoom:` atau `transform: scale()` sehingga teks tetap tajam, posisi fixed/FAB/modal aman, dan aksesibilitas zoom browser terjaga).
  - Menyesuaikan tinggi/padding topbar khusus halaman Dashboard (`body.is-home-view .dashboard-layout .topbar`), `#dashboardContent.content`, kartu Welcome Hero (`min-height: 158px; padding: 28px 32px;`), serta override desktop proporsional untuk seluruh kartu Bento, Donut (`102px`), Grafik Tren (`150px`), Akses Cepat, Live KBM, Progres Nilai, Prestasi, Agenda, dan Aktivitas Terbaru tanpa mengubah tampilan mobile (`≤ 768px`) maupun menu lain.
- **File Terkait**: `public/dashboard.html`, `public/css/dashboard-home.css`, `backend/tests/test_smt_dashboard_001.js`, `SIMATA_CHANGELOG.md`.

---

### `SMT-DASHBOARD-006` — Isi Ruang Kosong pada Card Kehadiran Hari Ini & Kalender Efektif
- **Tanggal**: 2026-12-19
- **Tag Cache Aset**: `?v=smt042` (`dashboard-home.css`, `dashboard-home.js`)
- **Ringkasan**:
  - **Kehadiran Hari Ini (`#dashV3TodayCard`)**: memindahkan progress bar **Guru Hadir Hari Ini** ke panel bawah terpisah (`.dash-v3-today-bars`) bersama metrik baru **Siswa Tercatat Hari Ini** (`#dashV3StudentCovText` & `#dashV3StudentCovFill`) menggunakan data riil `totalRec / total_students` sehingga ruang kosong vertikal di bawah Donut terisi proporsional.
  - **Kalender Efektif (`#dashV3CalendarSummaryCard`)**: menambahkan strip **Rasio Efektif Bulan Ini** (`.dash-v3-cal-ratio` dengan `#dashV3CalRatioText` & `#dashV3CalRatioFill`) tepat di antara pill `Libur`/`Agenda` dan kotak `Agenda Aktif` menggunakan data riil `month_effective_days` & `month_holiday_days`.
  - **Akses Cepat SIMATA (`.dash-v3-qa-tile`)**: merapatkan padding dan jarak internal (`padding: 11px 10px; gap: 7px;`) agar tinggi Baris 3 semakin kompak dan seimbang.
- **File Terkait**: `public/dashboard.html`, `public/css/dashboard-home.css`, `public/js/dashboard-home.js`, `backend/tests/test_smt_dashboard_001.js`, `SIMATA_CHANGELOG.md`.

---

### `SMT-DASHBOARD-005` — Tukar Posisi Card Kalender Efektif dengan Grafik Tren Kehadiran (Grid 5:7 Lurus)
- **Tanggal**: 2026-12-19
- **Tag Cache Aset**: `?v=smt041` (`dashboard-home.css`)
- **Ringkasan**:
  - Menukar posisi `#dashV3CalendarSummaryCard` (*Desember 2026 / Hari Efektif*) dengan `#dashV3TrendCard` (*Grafik Tren Kehadiran & Capaian per Kelas*) sehingga **Baris 2** menampilkan **Kehadiran Hari Ini (`5`) + Grafik Tren (`7`)**, dan **Baris 3** menampilkan **Kalender Efektif (`5`) + Akses Cepat SIMATA (`7`)** dengan garis kolom vertikal lurus.
  - Menyesuaikan `gap: 16px` pada `.dash-v3-today-body` dan `padding: 13px 10px` pada `.dash-v3-qa-tile` agar seimbang dan tidak sempit di viewport desktop.
- **File Terkait**: `public/dashboard.html`, `public/css/dashboard-home.css`, `backend/tests/test_smt_dashboard_001.js`, `SIMATA_CHANGELOG.md`.

---

### `SMT-DASHBOARD-004` — Perapian Card Kalender, Agenda Terdekat, & Keseimbangan Grid Dashboard
- **Tanggal**: 2026-12-19
- **Tag Cache Aset**: `?v=smt040` (`dashboard-home.css`, `dashboard-home.js`, `calendar-module.js`)
- **Ringkasan**:
  - **Ringkas & Rapikan `#dashV3CalendarSummaryCard` (`dashboard.html`, `dashboard-home.js`, `dashboard-home.css`)**: menyederhanakan label menjadi `<BULAN> <TAHUN>`, `X Libur`, `Y Agenda`, memisahkan judul agenda dan rentang tanggal ringkas (`14 – 23 Des`, tanpa mengulang tahun), serta memakai badge kategori 1 kata (mis. `Pondok`).
  - **Rapikan `#dashCalendarCard` (`dashboard.html`, `calendar-module.js`, `dashboard-home.css`)**: merapikan header 1 baris tanpa teks menumpuk (`Agenda Terdekat` + pill singkat `Kegiatan 1×` / `Hari Libur` / `KBM Aktif`), mengubah kartu item menjadi baris horizontal rapi dengan pill tanggal & keterangan mode presensi yang akurat (`Mode Kegiatan 1×`).
  - **Tata Ulang Keseimbangan Grid & Safe Padding FAB (`dashboard.html`, `dashboard-home.css`, `dashboard-home.js`)**: memindahkan baris **Jadwal KBM & Jam Aktif** (`7`) + **Progres Input Nilai & Rapor** (`5`) ke Baris 4 tepat di atas baris **Sorotan Prestasi** & **Agenda Terdekat** (Baris 5) dan **Aktivitas & Perubahan Terbaru** (Baris 6), menambahkan ringkasan 2 kotak mini (`#dashV3GradesSummaryStrip`: *Mapel Terisi* & *Kelas Aktif*) pada kartu Progres Nilai agar tinggi kartu seimbang tanpa ruang kosong besar, serta menambahkan `padding-bottom: 88px` di desktop agar tidak tertutup tombol Chatbot mengambang.
- **File Terkait**: `public/dashboard.html`, `public/css/dashboard-home.css`, `public/js/dashboard-home.js`, `public/js/calendar-module.js`, `backend/tests/test_smt_dashboard_001.js`, `backend/tests/test_smt_kalender_001.js`, `backend/tests/test_smt_presensi_003_grouped_pagination.js`, `backend/tests/test_smt_presensi_005_monthly_summary_archives.js`, `SIMATA_CHANGELOG.md`.

---

### `SMT-DASHBOARD-003` — Penambahan Widget Jadwal KBM & Jam Aktif, Progres Input Nilai, & Aktivitas Terbaru
- **Tanggal**: 2026-12-19
- **Tag Cache Aset**: `?v=smt039` (`dashboard-home.css`, `dashboard-home.js`)
- **Ringkasan**:
  - **Backend Real-Time (`dashboard.service.js`)**: Menambahkan 3 blok analitik baru pada `GET /api/v1/dashboard` (`analytics.live_kbm`, `analytics.grades_progress`, dan `analytics.recent_activities`), tanpa menyertakan *Radar Kehadiran* maupun *Ringkasan PKG Guru* sesuai arahan pengguna.
  - **Frontend Bento Dashboard (`dashboard.html`, `dashboard-home.css`, `dashboard-home.js`)**:
    - **Jadwal KBM & Jam Aktif Hari Ini** (`#dashV3LiveKbmCard`, 7 kolom desktop): status jam pelajaran berjalan / istirahat / kegiatan 1× / libur / rekap harian per kelas (`Sedang Mengajar ✓` / `Belum Presensi`) beserta pintasan `Buka Jadwal →`.
    - **Progres Input Nilai & Rapor** (`#dashV3GradesProgressCard`, 5 kolom desktop): otomatis mendeteksi periode aktif (`ASTS/ASAS`), menampilkan persentase keseluruhan dan progress bar mapel per kelas (`Kelas 10/11/12`) beserta pintasan `Buka Menu Nilai →`.
    - **Aktivitas & Perubahan Terbaru** (`#dashV3ActivityFeedCard`, lebar penuh): feed 5 aktivitas terakhir gabungan presensi guru, presensi siswa, kalender akademik, dan audit revisi nilai dengan stempel waktu WIB.
- **File Terkait**: `backend/src/services/dashboard.service.js`, `public/dashboard.html`, `public/css/dashboard-home.css`, `public/js/dashboard-home.js`, `backend/tests/test_smt_dashboard_001.js`, `SIMATA_CHANGELOG.md`.

---

### `SMT-DASHBOARD-002` — Penghapusan Banner Duplikat Pusat Keuangan di Dashboard & Perapian Pill Prestasi
- **Tanggal**: 2026-12-19
- **Tag Cache Aset**: `?v=smt038` (`dashboard-home.css`)
- **Ringkasan**:
  - Menghapus kartu banner hijau besar `#financeQuickAccessBanner` (*Sub-Aplikasi Keuangan — Pusat Keuangan Madrasah*) dari Dashboard Utama karena pintasan **Pusat Keuangan** sudah tersedia di kartu **Akses Cepat SIMATA** dan sidebar.
  - Merapikan pill peringkat (`.ach-rank-pill`) pada kartu **Sorotan Prestasi Siswa** di Dashboard agar tetap satu baris (`white-space: nowrap`).
- **File Terkait**: `public/dashboard.html`, `public/css/dashboard-home.css`, `backend/tests/test_smt_dashboard_001.js`, `SIMATA_CHANGELOG.md`.

---

### `SMT-DASHBOARD-001` — Redesign Dashboard Utama Opsi C Variasi 1 (Full-Width Hero, Diagram Analitik, & Akses Cepat Pastel)
- **Tanggal**: 2026-12-18
- **Tag Cache Aset**: `?v=smt037` (`dashboard-home.css`, `dashboard-home.js`; `dashboard.css?v=bug67pb` tetap dipertahankan)
- **Ringkasan**:
  - **Backend Analitik Real-Time (`dashboard.controller.js`, `dashboard.service.js`)**:
    - Menambahkan objek `analytics` pada `GET /api/v1/dashboard` berisi `today_summary` (rekap unik harian per siswa & persentase hadir guru), `class_breakdown` (capaian kehadiran per rombel), `trend_7d` (tren kehadiran 7 hari efektif terakhir untuk Siswa dan Guru), serta ringkasan `calendar` (Hari Efektif Bulan Ini, Non-KBM, Mode Presensi hari ini, dan agenda aktif/terdekat), dengan tetap menjaga kompatibilitas penuh seluruh field lama.
  - **Layout Desktop Opsi C Variasi 1 & Card Selamat Datang Lebih Tinggi (`dashboard.html`, `dashboard-home.css`, `dashboard-home.js`)**:
    - **Baris 1 (100% Full-Width)**: Card **Selamat Datang** memanjang horizontal penuh dengan tinggi dan ruang vertikal lebih lega (`min-height: 184px; padding: 36px 38px`), menampilkan Tahun Ajaran, tanggal Masehi + **Hijriah**, 3 pill angka inti (`Siswa Aktif`, `Guru Aktif`, `Rombel`), serta tombol CTA **`Buka Responder QR →`**.
    - **Baris 2 (50% : 50%)**: Kartu **Kehadiran Hari Ini** (SVG Donut multi-segmen + rincian Hadir/Izin/Sakit/Alpa + bar Guru Hadir) sejajar dengan kartu **Kalender Akademik & Hari Efektif** bernuansa mint.
    - **Baris 3 (7 : 5)**: **Grafik Tren Kehadiran 7 Hari** (toggle **Siswa | Guru**, kurva SVG halus dengan label puncak) + **Capaian per Kelas** di kiri, berdampingan dengan **Akses Cepat SIMATA 2×3** bernuansa pastel di kanan (otomatis adaptif peran **Admin** vs **Guru**).
    - **Baris 4 (50% : 50%)**: Kartu `#dashAchievementsCard` dan `#dashCalendarCard` tertata simetris berdampingan dengan daftar horizontal rapi, sedangkan layout **Mobile (`≤ 768px`)** tetap menjaga susunan atas khas SIMATA beserta tambahan kartu analitik pada `order: 5`.
- **File Terkait**: `backend/src/controllers/dashboard.controller.js`, `backend/src/services/dashboard.service.js`, `public/css/dashboard-home.css`, `public/js/dashboard-home.js`, `public/dashboard.html`, `backend/tests/test_smt_dashboard_001.js`, `SIMATA_CHANGELOG.md`.

---

### `SMT-KALENDER-010` — Redesign Tampilan Mobile Kalender Akademik (Opsi A: Clean Emerald & Compact Calendar)
- **Tanggal**: 2026-12-18
- **Tag Cache Aset**: `?v=smt036` (`calendar.css`, `calendar-module.js`)
- **Ringkasan**:
  - **Penghapusan Header Ganda & Toolbar Tunggal (`dashboard.html`, `calendar.css`, `calendar-module.js`)**:
    - Menghapus bar duplikat `.cal-mob-topbar` di bawah topbar global mobile SIMATA, menyinkronkan sub-label topbar `#topbarCategoryLabel` menjadi `TA <tahun_ajaran>` di viewport mobile (`<= 768px`), serta menyatukan tab segmented emerald (`Kalender | Daftar | Hari Efektif`) dengan tombol `+ Agenda` dalam satu baris `.cal-mob-toolbar`.
    - Menambahkan bilah konteks `.cal-mob-year-bar` (`#calMobListSearchInput` & `#calMobYearSelect`) pada tab `Daftar` dan `Hari Efektif` tanpa membebani tampilan awal tab `Kalender`.
  - **Grid Kalender Mobile Lebih Informatif (`calendar.css`, `calendar-module.js`)**:
    - Menambahkan tombol cepat **`Hari Ini`** (`.cal-mob-today-pill`), subtitle rentang bulan Hijriah otomatis (mis. `Jumadil Akhir – Rajab 1448 H`), sorotan kolom Jumat berwarna merah muda lembut, serta indikator **strip garis warna horizontal** (`.cal-mob-bars` / `.cal-mob-bar`) per kategori di bawah angka tanggal.
  - **Kartu Agenda Opsi A, Safe Padding Bottom Nav, & Action Bottom Sheet (`dashboard.html`, `calendar.css`, `calendar-module.js`)**:
    - Merombak kartu agenda mobile (`.cal-mob-agenda-card`) dengan garis aksen kiri 4px, pill rentang tanggal satu baris (`.cal-mob-date-pill`), badge kategori, metadata ringkas waktu/mode presensi (`Mode Kegiatan 1×` / `Libur Penuh`), dan tombol **`⋯`** yang membuka bottom sheet `#calMobActionSheet` (*Edit Agenda / Hapus Agenda*) agar kartu tidak ramai.
    - Menambahkan ruang bawah aman (`padding-bottom: 108px`) pada `.cal-mob-shell` sehingga kartu terbawah tidak lagi terpotong tombol `Scan QR` bottom navigation, sementara seluruh tampilan Desktop (`> 768px`), Cetak, & Ekspor Excel tetap utuh.
- **File Terkait**: `public/dashboard.html`, `public/css/calendar.css`, `public/js/calendar-module.js`, `backend/tests/test_smt_kalender_001.js`, `backend/tests/test_smt_presensi_003_grouped_pagination.js`, `backend/tests/test_smt_presensi_005_monthly_summary_archives.js`, `SIMATA_CHANGELOG.md`.

---

### `SMT-NILAI-011` — Penghapusan Skema Akun Orang Tua & Publikasi Wali di Menu Nilai (Khusus Guru & Admin)
- **Tanggal**: 2026-12-18
- **Tag Cache Aset**: `?v=smt035` (`grades.css`, `grades-module.js`, `simata-client.js`)
- **Ringkasan**:
  - **Restriksi Backend Menu Nilai Hanya `ADMIN` & `GURU` (`grades.routes.js`, `grades.controller.js`, `grades.service.js`, `notifications.service.js`)**:
    - Mengubah `GET /api/v1/grades/overview` dan `GET /api/v1/grades/student/:studentId/khs` menjadi `requireGuruOrAdmin` (akun `ORANG_TUA` ditolak `403`).
    - Menghapus endpoint `PUT /api/v1/grades/publish`, helper `getParentStudentIds` / `updatePeriodPublication`, logika `isParent` / `parent_unpublished_notice`, serta penanda `Pasca-Publikasi` pada notifikasi 2 arah Guru ↔ Admin.
  - **Pembersihan UI Menu Nilai Desktop & Mobile (`dashboard.html`, `grades-module.js`, `grades.css`, `simata-client.js`)**:
    - Menghapus badge `Untuk Guru & Wali Murid` menjadi **`Untuk Guru & Admin`**, menghapus tombol/toggle **Bagikan ke Wali** (`#grdTogglePublishBtn`, `#grdMobTogglePublishItem`), tombol **Lihat Tampilan Wali** (`#grdToggleParentPreviewBtn`), pill **Dibagikan / Belum Dibagikan**, serta kartu KPI `Pasca-Publikasi` di modal Riwayat Perubahan Nilai (mengatur `.grd-audit-kpi-grid` menjadi 3 kolom proporsional).
    - Memastikan `#menu-grades` dan `#sheetMenuGrades` hanya tampil untuk peran `ADMIN` dan `GURU`, serta tetap mempertahankan fitur **Catatan Wali Kelas**, riwayat audit nilai permanen, dan cetak rapor A4/F4.
- **File Terkait**: `backend/src/routes/grades.routes.js`, `backend/src/controllers/grades.controller.js`, `backend/src/services/grades.service.js`, `backend/src/services/notifications.service.js`, `public/js/simata-client.js`, `public/js/grades-module.js`, `public/css/grades.css`, `public/dashboard.html`, `backend/tests/test_bug74_grades_asts_rdm.js`, `backend/tests/test_smt_nilai_009_audit.js`, `backend/tests/test_smt_pkg_001.js`, `backend/tests/test_smt_kalender_001.js`, `backend/tests/test_smt_presensi_003_grouped_pagination.js`, `backend/tests/test_smt_presensi_005_monthly_summary_archives.js`, `SIMATA_CHANGELOG.md`.

---

### `SMT-PKG-001` — Menu Baru PKG (Penilaian Kinerja Guru Madrasah Juknis 1843/2021) Khusus Admin
- **Tanggal**: 2026-12-18
- **Tag Cache Aset**: `?v=smt034` (`style.css`, `pkg.css`, `simata-client.js`, `pkg-module.js`)
- **Ringkasan**:
  - **Katalog Resmi 10 Instrumen PKG (`backend/src/data/pkg-instruments.data.js`)**:
    - Mengekstrak 100% verbatim seluruh 3 jalur Guru Utama (`GURU_MAPEL` 14 komp/66 ind, `GURU_BK` 17 komp/68 ind, `GURU_TIK` 12 komp/65 ind) dan 7 jalur Tugas Tambahan (`WAKA_AKADEMIK`, `WAKA_KESISWAAN`, `WAKA_SARPRAS`, `WAKA_HUMAS`, `WAKA_ASRAMA` masing-masing 5 komp/32 ind; `KEPALA_PERPUSTAKAAN` 4 komp/11 ind; `KEPALA_LABORATORIUM` 6 komp/33 ind) beserta tabel Golongan `III.a–IV.e` dan predikat Juknis Kepdirjen Pendis No. 1843 Tahun 2021.
  - **Skema Database & API Admin-Only (`021_pkg_module.sql`, `pkg.service.js`, `pkg.controller.js`, `pkg.routes.js`)**:
    - Menambahkan tabel `pkg_settings` dan `pkg_assessments` dengan unique constraint `(academic_year_id, teacher_id, assessment_kind)` serta endpoint `/api/v1/pkg/*` yang dilindungi `authMiddleware` + `requireAdmin` (akun non-admin mendapat `403`).
    - Implementasi mesin hitung otomatis: nilai kompetensi `1–4`, konversi `0–100`, 5 predikat + persentase NPK, rumus AK tahunan (`((AKK - AKPKB - AKP) * min(1, JM/JWM) * NPK) / 4`), bobot gabungan `50% Utama + 50% Tugas Tambahan`, dukungan mode **Non-ASN / GTY**, serta penarikan referensi kehadiran dari `teacher_attendance`.
  - **UI Desktop & Mobile Standar SIMATA (`dashboard.html`, `pkg.css`, `pkg-module.js`, `simata-client.js`, `style.css`)**:
    - Menempatkan `#menu-pkg` (`PKG (Kinerja Guru)`) di grup sidebar **`LAPORAN & SISTEM`** antara Laporan dan Pengaturan (Opsi 1), plus `#sheetMenuPkg` di Mobile Bottom Sheet, keduanya hanya tampil untuk akun `ADMIN`.
    - Portal Utama dengan 4 KPI cards, Portal Cepat 3 jalur guru + 7 tugas tambahan, tabel daftar penilaian per tahun ajaran, modal Identitas & SK Penilai (dengan sinkronisasi Pengaturan Cetak SIMATA), serta Workspace 5 Tahap (*Identitas, Instrumen Guru, Tugas Tambahan, Rekap & AK, Laporan & Cetak*) dengan panel kalkulator skor & AK real-time.
    - Mendukung Export Excel (`.xlsx`) dan Cetak Paket 6 Dokumen Resmi (Sampul, Identitas, Instrumen, Rekap, AK, & Laporan Persetujuan dengan QR TTE Kepala Madrasah) pada Desktop, serta antarmuka supervisi kelas 1-tap `0/1/2` di Mobile (`≤ 768px`) dengan seluruh tombol cetak/ekspor tersembunyi.
- **File Terkait**: `backend/migrations/021_pkg_module.sql`, `backend/src/data/pkg-instruments.data.js`, `backend/src/services/pkg.service.js`, `backend/src/controllers/pkg.controller.js`, `backend/src/routes/pkg.routes.js`, `backend/src/routes/index.js`, `public/js/simata-client.js`, `public/js/pkg-module.js`, `public/css/pkg.css`, `public/css/style.css`, `public/dashboard.html`, `backend/tests/test_smt_pkg_001.js`, `backend/tests/test_smt_kalender_001.js`, `backend/tests/test_smt_presensi_003_grouped_pagination.js`, `backend/tests/test_smt_presensi_005_monthly_summary_archives.js`, `SIMATA_CHANGELOG.md`.

---

### `SMT-KALENDER-009` — Perapian Tampilan & Penyederhanaan Bahasa Modal Tambah Agenda Kalender
- **Tanggal**: 2026-12-18
- **Tag Cache Aset**: `?v=smt033` (`calendar.css`, `simata-client.js`, `calendar-module.js`)
- **Ringkasan**:
  - Memisahkan formulir modal `#calEventFormModal` menjadi 3 bagian ringkas (**Info Agenda**, **Pengaturan Absensi**, **Detail Tambahan**) dengan label, opsi dropdown, dan placeholder yang singkat & mudah dipahami.
  - Mengubah dua kotak centang (`Sertakan Hari Jumat` & `Auto-Alpa Guru (1×)`) menjadi kartu opsi `.cal-opt-check-card` berjarak rapi dengan wrapper `#calFormDailyAutoAlpaGroup` terpisah agar `display: flex` tidak terputus saat mode `Kegiatan 1× Sehari` diaktifkan.
- **File Terkait**: `public/dashboard.html`, `public/css/calendar.css`, `backend/tests/test_smt_kalender_001.js`, `backend/tests/test_smt_presensi_003_grouped_pagination.js`, `backend/tests/test_smt_presensi_005_monthly_summary_archives.js`, `SIMATA_CHANGELOG.md`.

---

### `SMT-PRESENSI-006` — Kembalikan Default Filter Tahun Ajaran ke `(Semua Tahun)` saat Membuka Presensi
- **Tanggal**: 2026-12-18
- **Tag Cache Aset**: `?v=smt032` (`calendar.css`, `simata-client.js`, `calendar-module.js`)
- **Ringkasan**:
  - Menghapus pengisian otomatis filter Tahun Ajaran ke `2026/2027 (Aktif)` di `renderAttendanceAcademicYearDropdowns()` / `loadAttendanceArchiveYearsMetadata()` pada `public/dashboard.html`, sehingga saat membuka **Presensi Siswa** atau **Presensi Guru** tidak ada filter aktif (`FILTER AKTIF`) sebelum dipilih sendiri oleh pengguna.
- **File Terkait**: `public/dashboard.html`, `backend/tests/test_smt_presensi_005_monthly_summary_archives.js`, `backend/tests/test_smt_presensi_003_grouped_pagination.js`, `backend/tests/test_smt_kalender_001.js`, `SIMATA_CHANGELOG.md`.

---

### `SMT-PRESENSI-005` — Tahap 2 Penyederhanaan Presensi Jangka Panjang: Ringkasan Bulanan Otomatis & Arsip Tahun Ajaran (Zero Data Loss)
- **Tanggal**: 2026-12-18
- **Tag Cache Aset**: `?v=smt031` (`calendar.css`, `simata-client.js`, `calendar-module.js`)
- **Ringkasan**:
  - **Skema Database & Indeks Kinerja (`020_attendance_summary_archives.sql`)**:
    - Menambahkan tabel `student_attendance_monthly_summary`, `teacher_attendance_monthly_summary`, dan `attendance_year_archives`, serta 4 indeks komposit `(academic_year_id, attendance_date/summary_month DESC)` untuk menjaga performa kueri presensi lintas tahun ajaran.
  - **Layanan Ringkasan Bulanan Otomatis, Arsip Tahun Ajaran & Scheduler (`attendance-archive.service.js`, `attendance-archive.controller.js`, `attendance-archive.routes.js`, `server.js`)**:
    - `rebuildMonthlySummary()` mengagregasi status harian & total JP siswa/guru per bulan ke tabel ringkasan dan mengunci otomatis bulan yang telah lewat (`is_locked = TRUE`), dijalankan otomatis tiap 6 jam oleh scheduler server serta bisa dipicu manual dari UI Admin.
    - `setYearArchiveState()` mengarsipkan atau membuka kunci tahun ajaran tanpa menghapus 1 record pun (*Zero Data Loss*), sementara `assertYearNotArchived()` melindungi `student-attendance.service.js` & `teacher-attendance.service.js` agar presensi tahun berstatus arsip bersifat *read-only* (`409 ATTENDANCE_YEAR_ARCHIVED`).
  - **UI Admin Pengaturan `Arsip & Ringkasan` + Filter Tahun Ajaran (`dashboard.html`, `calendar.css`, `simata-client.js`)**:
    - Menambahkan tab Admin **`Arsip & Ringkasan`** di menu Pengaturan (`#settingsTab_arsip_presensi` & `#settingsPanel_arsip_presensi`) lengkap dengan 4 kartu KPI statistik/ukuran DB PostgreSQL, tabel ringkasan bulanan + modal pratinjau detail & export Excel (tombol Excel disembunyikan pada mobile `≤ 768px`), serta kontrol **Arsipkan Tahun / Buka Kunci Arsip**.
    - Dropdown filter Tahun Ajaran di menu Presensi Siswa & Presensi Guru kini menandai `(Aktif)` / `(Arsip)`, otomatis memilih tahun aktif saat dibuka, dan menampilkan banner mode arsip (`#studentArchiveYearBanner`, `#teacherArchiveYearBanner`) ketika memilih tahun arsip.
- **File Terkait**: `backend/migrations/020_attendance_summary_archives.sql`, `backend/src/services/attendance-archive.service.js`, `backend/src/controllers/attendance-archive.controller.js`, `backend/src/routes/attendance-archive.routes.js`, `backend/src/routes/index.js`, `backend/src/server.js`, `backend/src/services/student-attendance.service.js`, `backend/src/services/teacher-attendance.service.js`, `public/js/simata-client.js`, `public/css/calendar.css`, `public/dashboard.html`, `backend/tests/test_smt_presensi_005_monthly_summary_archives.js`, `backend/tests/test_smt_presensi_003_grouped_pagination.js`, `backend/tests/test_smt_kalender_001.js`, `SIMATA_CHANGELOG.md`.

---

### `SMT-PRESENSI-004` — Revisi Highlight `Kegiatan (1×)`, Ringkasan Kolom Jam/Status, & Rincian Slot PB/Upacara Non-KBM
- **Tanggal**: 2026-12-18
- **Tag Cache Aset**: `?v=smt030` (`calendar.css`, `simata-client.js`, `calendar-module.js`)
- **Ringkasan**:
  - **Perbaikan Highlight Ungu `Kegiatan (1×)` (`dashboard.html`, `calendar.css`)**:
    - Menggunakan kelas resmi `.att-daily-mode-badge` pada baris ringkas harian dan di dalam rincian jam untuk `period = 0`, serta menambahkan `.att-row-daily-mode td.att-mobile-col-name` di viewport mobile (`≤ 768px`) agar garis aksen ungu tetap tampil saat kolom pertama tersembunyi.
  - **Penyederhanaan Kolom `Jam ke-` & `Status` pada Mode `Ringkas Harian`**:
    - Kolom `Jam ke-` untuk baris KBM multi-jam kini menampilkan label ringkas **`Harian (KBM)`** (menggantikan rincian `9 Jam (2–10)`).
    - Kolom `Status` ketika seluruh jam bernilai seragam kini memakai badge standar SIMATA (**`Hadir`**, **`Sakit`**, **`Izin`**, **`Alpa`** tanpa awalan `✓` dan tanpa imbuhan `(9 Jam)`); baris 1 periode langsung menampilkan tombol **Edit** & **Detail**, sedangkan baris multi-jam menampilkan tombol **`Rincian ▾`**.
  - **Rincian Otomatis Slot Non-KBM (PB / Upacara Bendera) di Jam ke-1 & Jam ke-2 (`buildGroupedPeriodTimeline`)**:
    - Pada menu Presensi Siswa mode `Ringkas Harian`, panel **`Rincian`** (Desktop `.att-group-sublist` dan Mobile `.att-mobile-period-list`) otomatis memadukan jadwal **Pembelajaran Bahasa (PB)** dan **Upacara Bendera** Non-KBM dari `simataNonKbmHelper.getNonKbmInfo` secara berurutan mulai Jam ke-1 (`Otomatis Terpenuhi • Non-KBM`).
- **File Terkait**: `public/dashboard.html`, `public/css/calendar.css`, `backend/tests/test_smt_presensi_003_grouped_pagination.js`, `backend/tests/test_smt_kalender_001.js`, `SIMATA_CHANGELOG.md`.

---

### `SMT-PRESENSI-003` — Penyederhanaan Daftar Presensi Tahap 1 (Ringkas Harian, Preset Rentang Tanggal, Server Pagination, & Mobile Breakdown)
- **Tanggal**: 2026-12-17
- **Tag Cache Aset**: `?v=smt029` (`calendar.css`, `simata-client.js`, `calendar-module.js`)
- **Ringkasan**:
  - **Backend Pagination & Grouped Daily View (`student-attendance.*`, `teacher-attendance.*`)**:
    - Menambahkan `findPaginated` (mode `grouped` default: 1 baris/orang/hari dengan agregasi `JSON_AGG` rincian jam, hitung `hadir_count`/`izin_count`/`sakit_count`/`alpa_count`, `is_daily_mode`, `canonical_status`; serta mode `detail` terpaginasi), whitelist `ORDER BY`, filter `date_from`/`date_to`/`search`, `LEFT JOIN LATERAL` untuk `file_url` bukti foto guru, serta dukungan filter status `Izin` + `Tugas Luar`.
    - Tetap mempertahankan kompatibilitas 100% untuk pemanggilan lama tanpa parameter `page`/`limit` & tanpa `mode=grouped` (tetap mengembalikan array mentah).
  - **Scope Bar Preset Tanggal & Toggle Mode (`dashboard.html`, `calendar.css`, `simata-client.js`)**:
    - Menambahkan Scope Bar `#studentAttScopeBar` & `#teacherAttScopeBar` di menu Presensi Siswa dan Presensi Guru: 4 preset rentang tanggal (`Hari Ini` | `7 Hari` [default] | `Bulan Ini` | `Semua`) + segmented toggle `Ringkas Harian` (default) vs `Detail Per Jam`.
    - Pencarian ter-debounce (350 ms) dan pengurutan kolom dieksekusi server-side lintas halaman, sementara tombol Export CSV/Excel menarik seluruh data sesuai filter aktif dari server dengan loading toast SIMATA.
  - **Tampilan Desktop & Mobile (`≤ 768px`)**:
    - Desktop: Baris `Ringkas Harian` menampilkan pil status ringkas dan tombol `Rincian (N) ▾` yang membuka daftar detail per jam beserta tombol **Edit** & **Detail** per jam.
    - Mobile (`≤ 768px`): Scope bar beradaptasi menjadi grid 4+2 yang rapi, menyembunyikan sub-row desktop `.att-group-detail-row`, dan menampilkan kartu rincian per jam `.att-mobile-period-list` lengkap dengan tombol mini **Edit** & **Detail** saat baris ditekan.
- **File Terkait**: `backend/src/repositories/student-attendance.repository.js`, `backend/src/services/student-attendance.service.js`, `backend/src/controllers/student-attendance.controller.js`, `backend/src/repositories/teacher-attendance.repository.js`, `backend/src/services/teacher-attendance.service.js`, `backend/src/controllers/teacher-attendance.controller.js`, `public/js/simata-client.js`, `public/css/calendar.css`, `public/dashboard.html`, `backend/tests/test_smt_presensi_003_grouped_pagination.js`, `backend/tests/test_smt_kalender_001.js`, `SIMATA_CHANGELOG.md`.

---

### `SMT-KALENDER-008` — Skema Pencegahan Duplikasi 4 Lapisan & Pembersihan Data Tercampur `16 Des 2026`
- **Tanggal**: 2026-12-17
- **Tag Cache Aset**: `?v=smt028` (`calendar.css`, `calendar-module.js`, `simata-client.js`)
- **Ringkasan**:
  - **Lapisan 1 — Validasi Kebijakan Kalender & Anti-Campur Mode di Backend (`student-attendance.service.js`, `teacher-attendance.service.js`)**:
    - Melarang pencampuran `period = 0` (`Kegiatan 1×`) dengan `period = 1..10` (`KBM`) per siswa atau per guru pada tanggal yang sama (`409 MIXED_ATTENDANCE_MODE_CONFLICT`).
    - Memvalidasi wajib `calendarService.getDayPolicy(date)` pada semua jalur simpan/edit (single, batch, QR, Responder guru, dan update): memblokir presensi pada hari Libur (`CALENDAR_HOLIDAY_BLOCKED`), memblokir Jam 1–10 di hari `DAILY_ONCE` (`CALENDAR_DAILY_ONCE_MODE_REQUIRED`), memblokir `period = 0` di hari `KBM_NORMAL` (`CALENDAR_KBM_NORMAL_MODE_REQUIRED`), serta memblokir presensi siswa pada agenda `TEACHERS_ONLY` (`CALENDAR_TEACHERS_ONLY_DAY`).
  - **Lapisan 2 — Anti-Duplikasi Agenda, Idempotensi Override & Peringatan Data Eksisting (`calendar.service.js`, `calendar-module.js`, `dashboard.html`)**:
    - Menolak pembuatan/ubah agenda dengan judul ganda pada tanggal beririsan (`CALENDAR_DUPLICATE_EVENT`) serta bentrok mode `DAILY_ONCE` vs `DAILY_ONCE` / `HOLIDAY` (`CALENDAR_MODE_CONFLICT`).
    - Menjadikan `quickDailyOverride` idempoten (memperbarui agenda `DAILY_ONCE` hari yang sama atau mengembalikan agenda rentang aktif, tanpa menggandakan baris kalender).
    - Menambahkan konfirmasi `#calExistingAttConfirmModal` (`CALENDAR_EXISTING_ATTENDANCE_WARNING`) apabila Admin mengaktifkan mode `DAILY_ONCE` / `HOLIDAY` pada tanggal yang sudah memiliki presensi KBM eksisting.
  - **Lapisan 3 — Mode Koreksi QR Kelas & Guard Auto-Alpa (`dashboard.html`, `calendar.css`, `teacher-attendance.service.js`)**:
    - Scan ulang QR Kelas yang sudah memiliki data `period = 0` kini menampilkan penanda `.resp-daily-correction-note` berisi jam scan terakhir (WIB) dan mengubah tombol simpan menjadi **`Perbarui Presensi Kelas`** (tetap *upsert* tanpa baris ganda).
    - `runAutoAlpaForDate` cabang KBM Normal kini melewati guru yang sudah mencatat presensi `period = 0` di tanggal tersebut.
  - **Lapisan 4 — Isolasi Hitungan JP Laporan & Pembersihan Data `2026-12-16` (`reports.service.js` + PostgreSQL VPS)**:
    - Query laporan `buildClassifiedStudentDaysCte` memprioritaskan `period >= 1` bila terjadi pencampuran historis agar jumlah JP tidak terhitung ganda, dan `TEACHER_DAILY` memisahkan `kbm_total` vs `daily_activity_total`.
    - Data tercampur `2026-12-16` pada database produksi dibackup lalu dibersihkan dari 423 baris KBM (`period >= 1`), menyisakan 47 baris bersih `Kegiatan (1×)` (`period = 0`, 44 Hadir, 3 Alpa) sesuai agenda aktif `Ngaji Kitab Bersama`.
- **File Terkait**: `backend/src/services/student-attendance.service.js`, `backend/src/services/teacher-attendance.service.js`, `backend/src/services/calendar.service.js`, `backend/src/services/reports.service.js`, `public/dashboard.html`, `public/js/calendar-module.js`, `public/css/calendar.css`, `backend/tests/test_smt_kalender_001.js`, `SIMATA_CHANGELOG.md`.

---

### `SMT-KALENDER-007` — Pembersihan UI Toolbar Filter Cepat, Perapian Grid Form Guru Responder, & Penghapusan Card Pantauan Lintas Kelas
- **Tanggal**: 2026-12-17
- **Tag Cache Aset**: `?v=smt027` (`calendar.css`, `calendar-module.js`, `simata-client.js`)
- **Ringkasan**:
  - **Penghapusan Tombol Filter Cepat di Toolbar Tabel Presensi**: menghapus tombol pill `Kegiatan (1×): <N> data` (`#studentDailyQuickFilterBtn` & `#teacherDailyQuickFilterBtn`) di samping dropdown **Tampilkan** pada menu Presensi Siswa & Presensi Guru beserta CSS/JS terkait; prioritas urutan baris `Kegiatan (1×)` di bagian atas tanggal, filter dropdown `Jam ke-`, dan modal `period = 0` tetap aktif.
  - **Perapian Grid & Label Form Presensi Guru Responder (Mode Kegiatan 1×)**: merapikan label `Kelas / Ruang (Opsional)` dan `Kegiatan / Tugas (Otomatis)` agar sejajar presisi tanpa bertumpuk dua baris (`.responder-form-grid` `align-items: end`, `.responder-field-label-opt` kompak), serta melebarkan kolom **Catatan** (`#rg_noteFieldGroup`) menjadi penuh 2 kolom (`responder-col-span-2`) saat Mode Kegiatan 1× aktif.
  - **Penghapusan Card Pantauan Lintas Kelas**: menghapus `#respDailyProgressCard` beserta tombol pill kelas di panel **Scan QR Kelas (Mode Kegiatan 1×)** agar operator tetap menggunakan alur pemindaian **Scanner QR** secara langsung.
- **File Terkait**: `public/dashboard.html`, `public/css/calendar.css`, `backend/tests/test_smt_kalender_001.js`, `SIMATA_CHANGELOG.md`.

---

### `SMT-KALENDER-006` — Prioritas Baris `Kegiatan (1×)` di Tabel Presensi, Tombol Filter Cepat 1-Klik & Perbaikan Modal `period = 0`
- **Tanggal**: 2026-12-16
- **Tag Cache Aset**: `?v=smt026` (`calendar.css`, `calendar-module.js`, `simata-client.js`)
- **Ringkasan**:
  - **Prioritas Urutan Tabel Presensi (`sortStudentAttendanceRecords` & `sortTeacherAttendanceRecords`)**: pada tanggal yang sama (`Tanggal ↓` / `Tanggal ↑`), baris `period = 0` (`Kegiatan (1×)`) kini diprioritaskan di posisi teratas tanggalnya (diikuti urutan nama siswa/guru secara alfabetis), sehingga tidak lagi terlempar ke halaman paling belakang di belakang Jam ke-1 s.d. 10.
  - **Tombol Filter Cepat 1-Klik (`#studentDailyQuickFilterBtn` & `#teacherDailyQuickFilterBtn`)**: pill ungu interaktif di toolbar tabel Presensi Siswa & Presensi Guru yang otomatis muncul menampilkan jumlah entri `Kegiatan (1×)` pada daftar termuat dan memfilter khusus `period = 0` dalam 1 klik (atau melepas filter dengan 1 klik lagi).
  - **Perbaikan Modal & Chip Filter `period = 0`**:
    - Memperbaiki bug falsy `a.period ? ...` / `a.period || ''` pada `openAttendanceModal` dan `openTeacherAttendanceModal` sehingga baris `Kegiatan (1×)` (`0`) terbaca dengan benar saat dibuka untuk Edit/Detail.
    - Menambahkan opsi `Kegiatan (1×)` (`value="0"`) di modal Tambah/Edit Presensi Siswa (`#sa_period_container`) dan Guru (`#ta_period` & `#ta_period_container`) beserta logika eksklusivitas agar `0` tidak tercampur dengan Jam ke-1 s.d. 10 (termasuk tombol `Pilih Semua` & `toggleAllTaModalPeriods`).
    - Mengizinkan `class_id` kosong (`Kegiatan Umum`) pada simpan/edit `period = 0` di modal Presensi Guru (`saveTeacherAttendanceFromModal` & `simata-client.js` `updateTeacherAttendance`) dan mencegah bentrok palsu antarguru yang sama-sama tanpa kelas.
    - Memperlebar kolom `Jam ke-` menjadi `122px`, menambahkan penanda `Kegiatan (1×)` di ringkasan tabel mobile, dan memperbaiki teks chip filter aktif menjadi `Mode: Kegiatan (1×)` (bukan `Jam: Ke-0`).
- **File Terkait**: `public/dashboard.html`, `public/css/calendar.css`, `public/js/simata-client.js`, `backend/tests/test_smt_kalender_001.js`, `SIMATA_CHANGELOG.md`.

---

### `SMT-KALENDER-005` — Mode Presensi Harian 1× (Non-KBM), Fokus QR Kelas, Aturan Hari Jumat & Highlight Menu Rekap
- **Tanggal**: 2026-12-16
- **Tag Cache Aset**: `?v=smt025` (`calendar.css`, `calendar-module.js`, `simata-client.js`)
- **Migrasi DB**: `backend/migrations/019_calendar_daily_attendance_mode.sql`
- **Ringkasan**:
  - **Kalender Akademik (3 Mode Kehadiran + Peserta + Aturan Jumat)**:
    - Meningkatkan agenda kalender menjadi **3 Mode Kehadiran**: `KBM_NORMAL` (Per Jam 1–10), `DAILY_ONCE` (Masuk Non-KBM / Presensi Harian 1×), dan `HOLIDAY` (Libur Penuh), ditambah pilihan **Peserta Wajib Hadir** (`ALL`, `TEACHERS_ONLY`, `STUDENTS_ONLY`).
    - **Aturan Hari Jumat Otomatis**: Agenda rentang multi-hari secara default otomatis melewati kolom Jumat (libur rutin) pada grid kalender, HEB, dan resolver hari aktif, kecuali opsi **"Termasuk Hari Jumat"** dicentang.
    - Menambahkan **Saklar Auto-Alpa Harian (1×)** per agenda kegiatan: pada mode `DAILY_ONCE`, Auto-Alpa per jam 1–10 otomatis mati; bila saklar aktif, guru yang belum presensi hingga batas waktu hanya menerima maksimal **1× Alpa Harian** (`period = 0`, tanpa kelas).
  - **Sesi Responder Mode Kegiatan 1× (Fokus QR Kelas & Guru Opsional Foto)**:
    - Presensi siswa pada hari kegiatan `DAILY_ONCE` **berfokus pada QR Kelas** (scan QR Siswa individual diblokir ramah dengan toast); modal Presensi Batch kelas (`#batchClassAttendanceModal`) otomatis menyembunyikan jam pelajaran 1–10, menampilkan banner kegiatan 1×, memuat data tersimpan (`period = 0` upsert tanpa duplikat), dan menyediakan tombol 1-klik **`Telat`** (`Terlambat (HH:MM WIB)`).
    - Menambahkan panel **Pantauan Lintas Kelas & Daftar Belum Presensi** (`#respDailyProgressCard` via `GET /api/v1/attendance/students/daily-progress`) lengkap dengan pill progres per kelas untuk isi/koreksi 1-klik.
    - Presensi guru pada hari kegiatan `DAILY_ONCE` menyembunyikan Mapel & Jam 1–10, menjadikan Kelas/Ruang bersifat opsional (*Kegiatan Umum*), **foto kamera bersifat opsional**, serta mendeteksi keterlambatan otomatis dari `Jam Mulai` agenda (+15 menit).
    - Menambahkan **Override Darurat Admin** (`#respQuickDailyOverrideModal` → `POST /api/v1/calendar/quick-daily-override`) langsung di Sesi Responder.
  - **Highlight Khusus di Menu Rekap & Tabel Presensi (Melindungi Skema Jam 1–10)**:
    - Label `period = 0` tampil sebagai badge ungu **`Kegiatan (1×)`** + tint baris `.att-row-daily-mode` pada tabel log Presensi Siswa & Guru, dilengkapi opsi filter `Kegiatan (1×)`.
    - **Buku Absensi Siswa**: Tanggal kegiatan `DAILY_ONCE` diberi **highlight kolom ungu** + legenda khusus (tetap sah dihitung `H/S/I/A`, bukan merah libur meski menimpa Jumat).
    - **Rekap Siswa Harian Per Kelas**: Menampilkan tabel status harian `1×` khusus dengan banner ungu saat tanggal berisi `period = 0`.
    - **Rekap Bulanan Guru**: Memisahkan hitungan `period = 0` ke kolom ungu **`Kegiatan (1×)`** agar hitungan **Hadir/Izin/Sakit/Alpa (JP) Jam 1–10 tetap 100% murni**.
- **File Terkait**:
  - `backend/migrations/019_calendar_daily_attendance_mode.sql`
  - `backend/src/services/calendar.service.js`, `backend/src/controllers/calendar.controller.js`, `backend/src/routes/calendar.routes.js`
  - `backend/src/repositories/student-attendance.repository.js`, `backend/src/services/student-attendance.service.js`, `backend/src/controllers/student-attendance.controller.js`, `backend/src/routes/student-attendance.routes.js`
  - `backend/src/repositories/teacher-attendance.repository.js`, `backend/src/services/teacher-attendance.service.js`, `backend/src/controllers/teacher-attendance.controller.js`
  - `backend/src/services/reports.service.js`, `backend/src/services/notifications.service.js`
  - `public/js/simata-client.js`, `public/js/calendar-module.js`, `public/css/calendar.css`, `public/dashboard.html`
  - `backend/tests/test_smt_kalender_001.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-NILAI-012` — Kembalikan Kontrol Dialog Cetak Chrome & Kompresi 1 Halaman Leger Sekelas
- **Tanggal**: 2026-12-16
- **Tag Cache Aset**: `?v=smt024` (`grades.css`, `print-helper.js`, `grades-module.js`)
- **Ringkasan**:
  - Menghapus penguncian `@page { size: ... }` dari `getPageCss()` ([print-helper.js](file:///d:/PROJECT/SIMATA/public/js/print-helper.js)) dan `triggerPrintSheet()` ([grades-module.js](file:///d:/PROJECT/SIMATA/public/js/grades-module.js)) serta menghapus modal `#grdLegerPrintPaperModal` di [dashboard.html](file:///d:/PROJECT/SIMATA/public/dashboard.html) agar kontrol bawaan dialog cetak Chrome (**Tata letak / Orientasi**, **Ukuran kertas**, **Skala**, dan **Margin**) kembali tampil utuh dan fleksibel.
  - Merapatkan tipografi & padding cetakan `.grd-print-leger` (`font-size: 6.8pt`, padding `1.8px 2px`, baris meta sejajar, tinggi ruang tanda tangan `38px`) di [grades.css](file:///d:/PROJECT/SIMATA/public/css/grades.css) agar seluruh 23+ mata pelajaran beserta tanda tangan Wali Kelas & Kepala Madrasah muat rapi dalam 1 halaman Lanskap.
- **File Terkait**:
  - `public/js/print-helper.js`
  - `public/js/grades-module.js`
  - `public/css/grades.css`
  - `public/dashboard.html`
  - `backend/tests/test_smt_nilai_009_audit.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-NILAI-011` — Pilihan Ukuran Kertas F4 / Folio (`330 × 215 mm`) pada Cetak Leger Sekelas
- **Tanggal**: 2026-12-16
- **Tag Cache Aset**: `?v=smt023` (`grades.css`, `print-helper.js`, `grades-module.js`)
- **Commit**: `cc606d3`
- **Ringkasan**:
  - Menambahkan modal pemilihan ukuran kertas `#grdLegerPrintPaperModal` sebelum dialog cetak browser saat mencetak Daftar Nilai / Leger sekelas (`#grdTopPrintLegerBtn` / `#grdPrintLegerMatrixBtn`) di [dashboard.html](file:///d:/PROJECT/SIMATA/public/dashboard.html) dan [grades-module.js](file:///d:/PROJECT/SIMATA/public/js/grades-module.js), dengan pilihan default **F4 / Folio Lanskap (`330 × 215 mm`)** dan opsi **A4 Lanskap (`297 × 210 mm`)**.
  - Memperbarui `getPageCss()` di [print-helper.js](file:///d:/PROJECT/SIMATA/public/js/print-helper.js) untuk mendukung parameter `paperSizeOverride` (`F4` -> `330mm 215mm` landscape / `215mm 330mm` portrait) dan menambahkan styling kepadatan khusus `.grd-print-leger.is-f4-paper` di [grades.css](file:///d:/PROJECT/SIMATA/public/css/grades.css) agar 23+ mapel beserta tanda tangan Wali Kelas & Kepala Madrasah muat utuh dalam 1 halaman.
- **File Terkait**:
  - `public/js/print-helper.js`
  - `public/js/grades-module.js`
  - `public/css/grades.css`
  - `public/dashboard.html`
  - `backend/tests/test_smt_nilai_009_audit.js`
  - `backend/tests/test_smt_kalender_001.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-PRESTASI-008` — Perapihan Card Unggah Sertifikat / Piagam Prestasi
- **Tanggal**: 2026-12-16
- **Tag Cache Aset**: `?v=smt022` (`achievements.css`, `achievements-module.js`)
- **Commit**: `3383cb8`
- **Ringkasan**:
  - Merapikan card **Unggah Sertifikat / Piagam** di modal form Prestasi (`#achFormModal`) dengan mengganti input file native berbingkai ganda menjadi dropzone/card standar SIMATA: ikon unggah di kiri, nama berkas & ukuran/petunjuk di tengah (`#achFormCertFileName`, `#achFormCertInfo`), serta tombol `Pilih Berkas` / `Ganti Berkas` (`#achFormPickCertBtn`) dan `Hapus Berkas` di kanan ([dashboard.html](file:///d:/PROJECT/SIMATA/public/dashboard.html), [achievements.css](file:///d:/PROJECT/SIMATA/public/css/achievements.css), [achievements-module.js](file:///d:/PROJECT/SIMATA/public/js/achievements-module.js)).
- **File Terkait**:
  - `public/dashboard.html`
  - `public/css/achievements.css`
  - `public/js/achievements-module.js`
  - `backend/tests/test_smt_prestasi_001.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-KALENDER-004` — Opsi Kategori "Lainnya" & Input Kategori Kustom pada Kalender Akademik
- **Tanggal**: 2026-12-16
- **Tag Cache Aset**: `?v=smt021` (`calendar.css`, `calendar-module.js`)
- **Commit**: `a685398`
- **Migrasi Database**: `backend/migrations/018_academic_calendar_custom_category.sql` (`custom_category VARCHAR(60)` & constraint `LAINNYA`)
- **Ringkasan**:
  - Menambahkan opsi `Lainnya (Isi Sendiri)` (`LAINNYA`) di dropdown kategori `#calFormCategorySelect` disertai input dinamis `#calFormCustomCategoryInput` (wajib diisi ketika `LAINNYA` dipilih) di [dashboard.html](file:///d:/PROJECT/SIMATA/public/dashboard.html) dan [calendar-module.js](file:///d:/PROJECT/SIMATA/public/js/calendar-module.js).
  - Memperbarui [calendar.service.js](file:///d:/PROJECT/SIMATA/backend/src/services/calendar.service.js) untuk memvalidasi, menyimpan, dan menampilkan `custom_category` sebagai `category_label` pada kalender bulanan, detail tanggal, tabel daftar agenda, widget dashboard, dan tampilan mobile, sekaligus menambah filter kategori `Lainnya`.
- **File Terkait**:
  - `backend/migrations/018_academic_calendar_custom_category.sql`
  - `backend/src/services/calendar.service.js`
  - `public/dashboard.html`
  - `public/css/calendar.css`
  - `public/js/calendar-module.js`
  - `backend/tests/test_smt_kalender_001.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-KALENDER-003` — Pill Kategori & Status KBM 1 Baris Rapi di Tabel Daftar Agenda
- **Tanggal**: 2026-12-14
- **Tag Cache Aset**: `?v=smt020` (`calendar.css`, `calendar-module.js`)
- **Commit**: `839e466`
- **Ringkasan**:
  - Menambahkan `white-space: nowrap`, `line-height: 1.25`, `.cal-kbm-badge`, serta `.cal-col-nowrap` pada kolom `Tanggal`, `Kategori`, `Status KBM`, dan `Aksi` tabel *Daftar Agenda* di [calendar.css](file:///d:/PROJECT/SIMATA/public/css/calendar.css) dan [calendar-module.js](file:///d:/PROJECT/SIMATA/public/js/calendar-module.js) sehingga pill/highlight tidak lagi bertumpuk 2 baris.
- **File Terkait**:
  - `public/css/calendar.css`
  - `public/js/calendar-module.js`
  - `public/dashboard.html`
  - `backend/tests/test_smt_kalender_001.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-KALENDER-002` — Polish UI Kalender Akademik, Modal Hapus & Toast SIMATA, Hapus Template Libur, & Reset Default
- **Tanggal**: 2026-12-14
- **Tag Cache Aset**: `?v=smt019` (`calendar.css`, `calendar-module.js`)
- **Commit**: `9d97776`
- **Ringkasan**:
  - Menghapus tombol `Template Libur` (`#calTemplateBtn`) dan membersihkan teks ikon ganda `+ +` pada tombol `Tambah Agenda` di [dashboard.html](file:///d:/PROJECT/SIMATA/public/dashboard.html).
  - Mengganti dialog native `window.confirm` / `window.alert` dengan modal konfirmasi hapus khas SIMATA (`#calDeleteConfirmModal`) serta toast loading/hasil khas SIMATA (`showToast('loading'|'success'|'error', ...)`) di [calendar-module.js](file:///d:/PROJECT/SIMATA/public/js/calendar-module.js).
  - Merapikan 4 kartu KPI atas agar seragam dan tidak melebar saat judul hitung mundur panjang (`text-overflow: ellipsis` + `min-width: 0`), serta menyetarakan tinggi kartu kalender kiri dan panel kanan (`align-items: stretch; height: 100%`, 4 baris ringkas *Agenda Terdekat*) di [calendar.css](file:///d:/PROJECT/SIMATA/public/css/calendar.css).
  - Mengembalikan data awal tabel `academic_calendar_events` di VPS ke kondisi default kosong.
- **File Terkait**:
  - `public/dashboard.html`
  - `public/css/calendar.css`
  - `public/js/calendar-module.js`
  - `backend/tests/test_smt_kalender_001.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-KALENDER-001` — Menu Kalender Akademik, Hijriah, Kalkulator HEB, & Integrasi Lintas Menu
- **Tanggal**: 2026-12-14
- **Tag Cache Aset**: `?v=smt018` (`style.css`, `calendar.css`, `calendar-module.js`, `simata-client.js`, `grades-module.js`)
- **Commit**: `7a4810e`
- **Migrasi Database**: `backend/migrations/017_academic_calendar.sql` (`academic_calendar_events`)
- **Ringkasan**:
  - **Backend Kalender Akademik (`calendar.service.js`, `calendar.controller.js`, `calendar.routes.js`, `routes/index.js`)**: CRUD agenda akademik (Admin-only write, Guru read-only semua agenda, `ORANG_TUA` hanya melihat `audience='ALL'`), kalkulator **Hari Efektif Belajar (HEB)** bulanan & peta 1 tahun ajaran (otomatis menghitung hari Jumat dan tanggal `disables_kbm=TRUE` tanpa double-counting), overlay opsional prestasi siswa, dan tombol **`Template Libur`** 1-klik yang idempoten.
  - **UI Desktop & Mobile (`calendar.css`, `calendar-module.js`, `dashboard.html`)**: Mengikuti 100% mockup disetujui — sidebar `#menu-calendar` & mobile sheet `#sheetMenuCalendar`, 3 mode desktop (`Kalender Bulanan`, `Daftar Agenda`, `Peta 1 Tahun`), 4 kartu KPI, grid bulanan dengan toggle **Tanggal Hijriah**, kolom Jumat bertinta merah lembut, panel detail tanggal kanan + filter 6 kategori + agenda terdekat, form modal standar SIMATA (`#calEventFormModal` + `showModalProcessing`), Ekspor Excel (`.xlsx`), serta Cetak Kalender A4 Landscape dengan Kop MA At-Taujih + QR TTE (disembunyikan otomatis pada mobile `≤ 768px`).
  - **Integrasi Lintas Menu Penuh**:
    - **Auto-Alpa Presensi Guru (`teacher-attendance.service.js`)**: Tanggal dengan `disables_kbm = TRUE` otomatis dimasukkan ke `cfg.holidayDates`.
    - **Pusat Notifikasi (`notifications.service.js`)**: Hari `disables_kbm = TRUE` menjeda pengingat presensi palsu + mengirim pengingat otomatis H-3 s.d. Hari H (`menu-calendar`).
    - **Dashboard Utama (`#dashCalendarCard`)**: Widget *Agenda Akademik Terdekat* dengan `order: 7` di mobile `≤ 768px`.
    - **Buku Absensi Siswa (`dashboard.html`)**: Tanggal libur dari Kalender Akademik ikut ditandai merah di pratinjau & cetakan matriks bulanan kelas.
    - **Menu Nilai (`grades-module.js`), Jadwal Pelajaran, & Responder**: Banner jadwal ujian/rapor & status hari libur/non-KBM otomatis.
- **Verifikasi Lokal**: Lulus 100% `node --check`, `vm.Script` inline script check, `test_smt_kalender_001.js`, `test_smt_presensi_002_student_monthly_matrix.js`, `test_smt_presensi_001_teacher_monthly.js`, `test_smt_nilai_009_audit.js`, `test_smt_prestasi_001.js`, `test_bug74_grades_asts_rdm.js`, & `test_frontend_migration.js`.
- **File Terkait**:
  - `backend/migrations/017_academic_calendar.sql`
  - `backend/src/services/calendar.service.js`
  - `backend/src/controllers/calendar.controller.js`
  - `backend/src/routes/calendar.routes.js`
  - `backend/src/routes/index.js`
  - `backend/src/services/teacher-attendance.service.js`
  - `backend/src/services/notifications.service.js`
  - `public/css/calendar.css`
  - `public/css/style.css`
  - `public/js/calendar-module.js`
  - `public/js/simata-client.js`
  - `public/js/grades-module.js`
  - `public/dashboard.html`
  - `backend/tests/test_smt_kalender_001.js`
  - `backend/tests/test_smt_nilai_009_audit.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-PRESENSI-002` — Redesign Rekap Presensi Bulanan Siswa Per Kelas menjadi Matriks Buku Absensi Siswa
- **Tanggal**: 2026-12-14
- **Tag Cache Aset**: `?v=smt017` *(perubahan inline di `dashboard.html`)*
- **Commit**: `93ec6b4`
- **Ringkasan**:
  - Merombak tampilan **Rekapitulasi Presensi Bulanan Siswa Per Kelas** (`SISWA_BULANAN_KELAS` di `public/dashboard.html`) dari tabel ringkasan per tanggal menjadi **Matriks Buku Absensi Siswa** sesuai template Excel Kepala MA At-Taujih: header 2 baris tergabung (`NO.`, `NAMA`, `TANGGAL` `1..31`, dan `Jumlah` `H | S | I | A`), baris per nama siswa urut A–Z dengan kolom sticky `NO.` & `NAMA`, penanda warna merah untuk Hari Jumat (libur), 4 kartu ringkasan KPI, baris `TOTAL BULANAN`, dan tombol **`Unduh Excel (.xlsx)`** (`exportStudentMonthlyClassExcel`).
  - Menambahkan helper `resolveStudentDailyMatrixStatus()` sesuai aturan status harian SIMATA dan memperbarui `buildStandardReportPrintHtml()` agar mendukung orientasi **A4 Landscape** (`281mm`) sehingga cetakan **BUKU ABSENSI SISWA** (Kop MA At-Taujih + QR TTE Kepala Madrasah) muat utuh 1 halaman.
- **File Terkait**:
  - `public/dashboard.html`
  - `backend/tests/test_smt_presensi_002_student_monthly_matrix.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-PRESTASI-007` — Perbaikan Urutan & Layout Mobile Card Sorotan Prestasi Dashboard
- **Tanggal**: 2026-12-14
- **Tag Cache Aset**: `?v=smt017`
- **Commit**: `d5537d3`
- **Ringkasan**:
  - Menambahkan aturan `order: 6; width: 100%;` pada `#dashboardContent > #dashAchievementsCard` inside `@media (max-width: 768px)` di [achievements.css](file:///d:/PROJECT/SIMATA/public/css/achievements.css) sehingga kartu *Sorotan Prestasi Siswa* tidak lagi melompat ke atas *Welcome Hero Banner* di tampilan mobile (`<= 768px`), melainkan tampil rapi di bawah blok *Akses Cepat / Pusat Keuangan*.
  - Merapikan padding & alignment header `.dash-ach-head` pada viewport sempit (`360px`) serta menaikkan tag cache `/css/achievements.css?v=smt017` di `public/dashboard.html`.
- **File Terkait**:
  - `public/css/achievements.css`
  - `public/dashboard.html`
  - `backend/tests/test_smt_prestasi_001.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-PRESENSI-001` — Perbaikan Rekap & Cetak Presensi Guru Bulanan (Semua Guru & Per Kelas)
- **Tanggal**: 2026-12-14
- **Tag Cache Aset**: `?v=smt016` *(perubahan inline di `dashboard.html`)*
- **Commit**: `c09b12e`
- **Ringkasan**:
  - Mengaktifkan tombol periode **Bulanan** pada kategori **Presensi Guru** di menu *Rekap & Cetak Presensi* (`#journalContent` di `public/dashboard.html`) yang sebelumnya dikunci paksa ke `HARIAN` dan dinonaktifkan (`disabled`) di `setReportingCategory('GURU')`.
  - Menambahkan logika routing bulanan di `applyReportingFilter()`, helper agregasi `buildTeacherMonthlySummaryRows()`, loader `loadReportTeacherMonthlyAll()` & `loadReportTeacherMonthlyPerClass()`, serta renderer tabel `renderPreviewTeacherMonthly()` (selalu tampil rapi dengan KPI bulanan + kolom `Hari Aktif / Hadir / Izin / Sakit / Alpa / Total JP / % Hadir` dan baris total bulanan, tidak pernah blank).
  - Menambahkan mode cetak `GURU_BULANAN_SEMUA` dan `GURU_BULANAN_KELAS` di `printCurrentReportingDocument()` dengan Kop Surat MA At-Taujih & QR TTE otomatis melalui `SimataPrint`.
- **File Terkait**:
  - `public/dashboard.html`
  - `backend/tests/test_smt_presensi_001_teacher_monthly.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-NILAI-010` — Pindah Riwayat Perubahan Nilai ke Tombol Emblem Header + Modal Audit Lebar
- **Tanggal**: 2026-12-13
- **Tag Cache Aset**: `?v=smt016`
- **Commit**: `5e99ea7`
- **Ringkasan**:
  - Mengembalikan baris navigasi Menu Nilai Siswa agar bersih kembali menjadi **3 tab inti** (`Input Nilai`, `Rekap Kelas & Grafik`, `Rapor Siswa`) baik di Desktop maupun Mobile.
  - Memindahkan akses **Riwayat Perubahan Nilai** ke tombol emblem ikon ringkas `#grdOpenAuditLogBtn` (34×34px, tanpa teks panjang) sejajar `Arsip Tahun` di header atas Desktop, serta ke menu titik tiga (`⋮` → `#grdMobOpenAuditItem`) pada header Mobile.
  - Menampilkan Riwayat Perubahan Nilai dalam **Modal Lebar SIMATA (`#gradesAuditLogModal`)** (`max-width: 1080px`) lengkap dengan toolbar filter 1 baris sejajar (`Cari` + `Kelas` + `Mapel` + `Periode` + `Pengubah` + aksi `Segarkan`, `Ekspor Excel`, `Cetak`; tombol cetak tetap disembunyikan di mobile `≤ 768px`). Klik notifikasi perubahan nilai di lonceng tetap langsung membuka modal audit ini.
- **File Terkait**:
  - `public/dashboard.html`
  - `public/css/grades.css`
  - `public/js/grades-module.js`
  - `backend/tests/test_smt_nilai_009_audit.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-NILAI-009` — Skema Keamanan Perubahan Nilai, Riwayat Audit Permanen & Notifikasi Dua Arah
- **Tanggal**: 2026-12-13
- **Tag Cache Aset**: `?v=smt015`
- **Commit**: `bba5dcf`
- **Ringkasan**:
  - **Skema A (Peringatan & Alasan Wajib saat Mengubah/Menghapus Nilai Eksisting)**: Input nilai perdana (kosong → angka) tetap tersimpan cepat tanpa pop-up; mengubah/menghapus nilai yang sudah tersimpan (via Input Manual Desktop, Salin Excel, maupun Mobile) menampilkan Modal Konfirmasi `#grdEditReasonModal` (standar `student-modal-*` + `showModalProcessing` + `window.showToast`) berisi rincian diff nilai, pilihan cepat kategori alasan (*Remedial*, *Salah Ketik*, *Ujian Susulan*, *Rapat Dewan Guru*, *Lainnya*), dan keterangan alasan wajib (validasi frontend + backend HTTP `400`).
  - **Skema B (Riwayat Audit Permanen — Append-Only)**: Menambahkan migrasi `backend/migrations/016_grade_audit_logs.sql` (tabel `grade_audit_logs` tanpa endpoint `PUT`/`DELETE` dan tanpa tombol hapus/edit di UI) + endpoint read-only `GET /api/v1/grades/audit-logs` (`ADMIN` melihat semua, `GURU` sesuai mapel/wali kelas/aksi sendiri, `ORANG_TUA` `403`). Menambahkan tab **Riwayat Perubahan** (`#grdPanelAudit`) di Desktop & Mobile lengkap dengan filter kelas/mapel/periode/peran/pencarian, serta Ekspor Excel (`.xlsx`) & Cetak Riwayat (Kop MA At-Taujih + QR TTE; tombol cetak disembunyikan di mobile `≤ 768px`).
  - **Skema C (Notifikasi Otomatis Dua Arah)**: Integrasi ke Pusat Notifikasi SIMATA (`backend/src/services/notifications.service.js`) — Guru mengubah nilai eksisting → Admin menerima notifikasi; Admin mengubah nilai eksisting pada mapel guru → Guru pengampu mapel ikut menerima notifikasi; perubahan pasca-publikasi (`Bagikan ke Wali` aktif) otomatis berprioritas `urgent` dan klik notifikasi langsung membuka tab **Riwayat Perubahan**.
- **File Terkait**:
  - `backend/migrations/016_grade_audit_logs.sql`
  - `backend/src/services/grades.service.js`
  - `backend/src/controllers/grades.controller.js`
  - `backend/src/routes/grades.routes.js`
  - `backend/src/services/notifications.service.js`
  - `public/js/simata-client.js`
  - `public/dashboard.html`
  - `public/css/grades.css`
  - `public/js/grades-module.js`
  - `backend/tests/test_db_engine.js`
  - `backend/tests/test_smt_nilai_009_audit.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-PRESTASI-006` — Ikon Aksi Ringkas Berwarna agar Tabel Prestasi Muat Tanpa Scroll Horizontal
- **Tanggal**: 2026-12-13
- **Tag Cache Aset**: `?v=smt014`
- **Commit**: `dc03565`
- **Ringkasan**:
  - Mengganti 4 tombol teks di kolom Aksi tabel Daftar Prestasi menjadi ikon aksi ringkas berukuran `32×32px` (`.ach-action-ico`: Sertifikat, Cetak, Edit, Hapus) dengan tooltip jelas, serta menyetel proporsi minimum kolom Siswa (`195px`) & Prestasi (`210px`) pada [achievements.css](file:///d:/PROJECT/SIMATA/public/css/achievements.css) dan [achievements-module.js](file:///d:/PROJECT/SIMATA/public/js/achievements-module.js) sehingga seluruh 7 kolom tampil utuh di layar laptop tanpa terpotong scrollbar horizontal.
- **File Terkait**:
  - `public/dashboard.html`
  - `public/css/achievements.css`
  - `public/js/achievements-module.js`
  - `backend/tests/test_smt_prestasi_001.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-PRESTASI-005` — Presisi Kolom Tabel Prestasi & Loading Overlay + Toast Khas SIMATA
- **Tanggal**: 2026-12-13
- **Tag Cache Aset**: `?v=smt013`
- **Commit**: `8687b4b`
- **Ringkasan**:
  - Merapikan proporsi kolom `.ach-table--full` pada [achievements.css](file:///d:/PROJECT/SIMATA/public/css/achievements.css) (`white-space: nowrap` pada nama siswa & meta kelas/NIS agar tidak bertumpuk 3 baris, perataan tengah kategori/tingkat/peringkat, serta jarak tombol aksi `Sertifikat / Cetak / Edit / Hapus` yang presisi).
  - Menambahkan overlay loading (`showModalProcessing('achFormModal', ...)` / `hideModalProcessing`) serta pemanggilan toast resmi SIMATA (`window.showToast`) saat menyimpan atau mengedit catatan prestasi di [achievements-module.js](file:///d:/PROJECT/SIMATA/public/js/achievements-module.js).
- **File Terkait**:
  - `public/dashboard.html`
  - `public/css/achievements.css`
  - `public/js/achievements-module.js`
  - `backend/tests/test_smt_prestasi_001.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-PRESTASI-004` — Redesign Desktop Variasi 1 Full-Width Table, Tab Guru Pembimbing, & Modal Standar Edit Siswa
- **Tanggal**: 2026-12-13
- **Tag Cache Aset**: `?v=smt012`
- **Commit**: `60feec6`
- **Ringkasan**:
  - Mempertahankan bagian atas halaman Prestasi (Header, 2/3 tab, 4 KPI, & Filter Bar) dan merombak area daftar menjadi **Variasi 1 (100% Full-Width Clean Table)** tanpa sidebar kanan sempit maupun kartu dekoratif `Integrasi Aktif`, lengkap dengan avatar inisial siswa, tombol aksi soft-pill sejajar tanpa scrollbar samping (`Sertifikat`, `Cetak`, `Edit`, `Hapus`), dan paginasi standar SIMATA.
  - Memindahkan **Guru Pembimbing** menjadi tab ke-3 di samping **Papan Peringkat** (`Daftar Prestasi | Papan Peringkat | Guru Pembimbing`) pada tampilan desktop maupun mobile.
  - Menyeragamkan modal **Catat / Edit Prestasi** (`#achFormModal`) menggunakan gaya standar modal **Edit Siswa SIMATA** (`student-modal-backdrop`, `.student-modal-card`, `.student-form-section`, footer tombol `Batal` + `Simpan` tetap menempel rapi di bawah).
- **File Terkait**:
  - `public/dashboard.html`
  - `public/css/achievements.css`
  - `public/js/achievements-module.js`
  - `backend/tests/test_smt_prestasi_001.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-PRESTASI-003` — Sejajarkan Kolom Rapor & Longgarkan Card Prestasi Siswa
- **Tanggal**: 2026-12-13
- **Tag Cache Aset**: `?v=smt011`
- **Commit**: `1d8a5a8`
- **Ringkasan**:
  - Memindahkan card **Prestasi Siswa** (`.grd-khs-ach-card`) menjadi baris penuh (`grid-column: 1 / -1`) di bawah kedua kolom Rapor desktop sehingga panel kanan kembali berisi 3 card seimbang dan kolom kiri–kanan sejajar penuh (`align-items: stretch` + `.grd-khs-note-card` / `.grd-khs-table-wrap` fleksibel).
  - Menambah ruang padding dan tata letak grid multi-kolom (`.grd-khs-ach-list`) agar daftar prestasi lebih lega dan proporsional.
- **File Terkait**:
  - `public/dashboard.html`
  - `public/css/grades.css`
  - `public/js/grades-module.js`
  - `backend/tests/test_smt_prestasi_001.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-PRESTASI-002` — Rapihkan Card Prestasi di Rapor & Hapus Pintasan Dashboard/Laporan
- **Tanggal**: 2026-12-13
- **Tag Cache Aset**: `?v=smt010`
- **Commit**: `6008e46`
- **Ringkasan**:
  - Merapikan card **Prestasi Siswa** di menu Rapor (Desktop, Mobile, & Cetak A4) via `.grd-khs-ach-card` + pencegahan duplikasi teks peringkat ketika judul lomba sudah diawali peringkat (mis. `Juara 1 ...`).
  - Menghapus tombol pintasan **Prestasi Siswa** dari blok **Akses Cepat** Dashboard utama dan tombol **Rekap Prestasi** dari header menu **Laporan Akademik** (kartu **Sorotan Prestasi Siswa** di Dashboard tetap dipertahankan).
- **File Terkait**:
  - `public/dashboard.html`
  - `public/css/grades.css`
  - `public/js/grades-module.js`
  - `backend/tests/test_smt_prestasi_001.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-PRESTASI-001` — Menu Prestasi Siswa (`Pusat Prestasi`) Terintegrasi Lintas Menu
- **Tanggal**: 2026-12-13
- **Tag Cache Aset**: `?v=smt009`
- **Commit**: `c4920f8`
- **Ringkasan**:
  - Implementasi penuh modul **Menu Prestasi Siswa (`#achievementsContent`)** tanpa sistem poin dan tanpa alur tunggu/verifikasi (**Admin & Guru input langsung sah**; akun **Orang Tua / Wali** mendapat akses baca khusus putra/putrinya via `parent_student_mappings`).
  - Menambahkan tabel PostgreSQL `student_achievements` (`backend/migrations/015_student_achievements.sql`), penyimpanan berkas sertifikat/piagam JPG/PNG/PDF maks. 5 MB (`achievement-certificate-storage.provider.js`), serta API `/api/v1/achievements/*`.
  - **2 Sub-Tab Rapi (Desktop & Mobile `≤ 768px`)**: **Daftar Prestasi (`Prestasi`)** dan **Papan Peringkat (`Peringkat`)** yang diurutkan otomatis berdasarkan tingkat tertinggi (`Internasional → Madrasah`) dan jumlah capaian, lengkap dengan peringkat kelas & guru pembimbing.
  - **Integrasi Lintas Menu**: **Dashboard Utama** (`#dashAchievementsCard` + pintasan Akses Cepat), **Data Siswa** (Portofolio Prestasi di `#studentModal`), **Data Guru** (pilihan Guru Pembimbing & rekap pembimbing), **Nilai & Rapor** (kartu Prestasi Siswa di Rapor desktop, mobile, & cetakan Rapor A4), **Laporan Akademik**, serta **Pengaturan Cetak & Ekspor** (Ekspor Excel `.xlsx` ber-Kop, Cetak Rekap, dan Cetak Surat Keterangan Prestasi ber-QR TTE di desktop; seluruh tombol cetak tersembunyi di mobile).
- **File Terkait**:
  - `backend/migrations/015_student_achievements.sql`
  - `backend/src/storage/achievement-certificate-storage.provider.js`
  - `backend/src/services/achievements.service.js`
  - `backend/src/controllers/achievements.controller.js`
  - `backend/src/routes/achievements.routes.js`
  - `backend/src/routes/index.js`
  - `backend/src/services/grades.service.js`
  - `backend/src/services/dashboard.service.js`
  - `public/js/simata-client.js`
  - `public/css/achievements.css`
  - `public/js/achievements-module.js`
  - `public/js/grades-module.js`
  - `public/css/style.css`
  - `public/dashboard.html`
  - `backend/tests/test_smt_prestasi_001.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-NILAI-008` — Redesign Mobile Tab Rapor (Variasi 2 Hub Avatar + Opsi A Detail Sub-Tab)
- **Tanggal**: 2026-12-11
- **Tag Cache Aset**: `?v=smt008`
- **Commit**: `b5a7a7f`
- **Ringkasan**:
  - Implementasi redesign mobile (`≤ 768px`) untuk tab **Rapor (`#grdPanelKhs`)** dengan alur 2 tahap:
    - **Tahap 1 — Hub Daftar Siswa Rapor (Variasi 2)**: Pemilih Kelas & Periode, status publikasi (`Dibagikan ke Wali ✓`), hitungan progres catatan wali (`X/Y Catatan Wali`), pencarian siswa, filter `Semua / Belum Catatan`, dan daftar ramping avatar inisial dengan badge `Catatan ✓` / `Isi Catatan`.
    - **Tahap 2 — Detail Rapor Siswa (Opsi A)**: Tombol kembali ke Hub, pemilih Kelas/Periode & navigasi siswa `‹ ›`, kartu identitas avatar + 3 metrik (`Rata-rata`, `Tuntas`, `Peringkat`), serta 3 sub-tab pill terstruktur (`Nilai Mapel` dengan filter `Semua / Tuntas / Remedial`, `Kehadiran & Perkembangan 4 Periode`, dan `Catatan Wali` terhubung ke `updateStudentGradeNote`).
  - Akun **Orang Tua / Wali** langsung masuk ke Detail Rapor (Tahap 2) tanpa lewat Hub daftar siswa; mengetuk siswa dari tab **Rekap** juga langsung membuka Detail Rapor siswa bersangkutan.
- **File Terkait**:
  - `public/dashboard.html`
  - `public/css/grades.css`
  - `public/js/grades-module.js`
  - `backend/tests/test_bug74_grades_asts_rdm.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-NILAI-007` — Hapus Tombol Toggle Ikon Mata & Ratakan Sub-Tab Rekap Mobile
- **Tanggal**: 2026-12-11
- **Tag Cache Aset**: `?v=smt007`
- **Commit**: `ab78bb4`
- **Ringkasan**:
  - Menghapus tombol ikon mata (`#grdMobRekapRankToggle`) dari bar sub-tab Rekap mobile (`≤ 768px`).
  - Mengubah `.grd-mob-rk-subtabs` menjadi 3 kolom penuh (`Peringkat | Grafik Mapel | Semua Mapel`) agar label tidak terpotong di layar 360px.
- **File Terkait**:
  - `public/dashboard.html`
  - `public/css/grades.css`
  - `public/js/grades-module.js`
  - `backend/tests/test_bug74_grades_asts_rdm.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-NILAI-006` — Redesign Mobile Tab Rekap (Opsi A: Sub-Tab Terstruktur) & Inisiasi Changelog
- **Tanggal**: 2026-12-11
- **Tag Cache Aset**: `?v=smt006`
- **Commit**: `189df56`
- **Ringkasan**:
  - Implementasi redesign mobile (`≤ 768px`) untuk tab **Rekap (`#grdPanelLeger`)** sesuai Opsi A:
    - Kartu konteks Kelas & Periode + 3 metrik ringkas (`Rata-rata Kelas`, `Kelengkapan`, `Tuntas KKM`).
    - Sub-tab terstruktur **`Peringkat | Grafik Mapel | Semua Mapel`** + tombol ikon mata untuk menampilkan/menyembunyikan peringkat.
    - **Peringkat**: Podium **3 Nilai Tertinggi** (`#2 | #1 + mahkota | #3`), pencarian siswa, dan tabel `Peringkat Siswa` (ketuk baris langsung membuka tab Rapor).
    - **Grafik Mapel**: Grafik batang horizontal vs KKM dengan filter `Semua / Tertinggi / Perlu Perhatian` yang terbaca rapi di layar portrait.
    - **Semua Mapel**: Matriks leger horizontal dengan kolom nama siswa sticky di kiri dan footer rata-rata kelas.
  - Menyembunyikan `.grd-nav-unified-bar` desktop pada tab Rekap mobile (`is-tab-leger`) agar tidak muncul bar ganda.
  - Membuat dokumen terpusat `SIMATA_CHANGELOG.md` dengan konvensi `SMT-<MODUL>-<URUT>`.
- **File Terkait**:
  - `public/dashboard.html`
  - `public/css/grades.css`
  - `public/js/grades-module.js`
  - `backend/tests/test_bug74_grades_asts_rdm.js`
  - `SIMATA_CHANGELOG.md`

---

### `SMT-NILAI-005` — Fix Kartu Mapel Teratas Kosong Saat Langsung Dibuka di Mobile
- **Tanggal**: 2026-12-11
- **Commit**: `cb3b401`
- **Tag Cache Aset**: `?v=bug74ac`
- **Ringkasan**: Memperbaiki bug di mana klik langsung kartu mapel pertama (default `state.subjectCode`) pada Tahap 1 mobile membuka Tahap 2 dalam keadaan kosong karena delegasi `dtSubjBtn.click()` keluar dini. Kini `renderInputPanel()` dan `syncMobileShellState()` selalu dipanggil langsung.
- **File Terkait**: `public/js/grades-module.js`, `public/dashboard.html`, `backend/tests/test_bug74_grades_asts_rdm.js`

---

### `SMT-NILAI-004` — Hapus Teks Rata-rata Kelas di Kartu Progres Tahap 1 Mobile
- **Tanggal**: 2026-12-10
- **Commit**: `450d42c`
- **Tag Cache Aset**: `?v=bug74ab`
- **Ringkasan**: Menghapus keterangan `• Rata-rata Kelas ...` dari `#grdMobClassProgText` pada kartu progres kelas Tahap 1 Input Nilai mobile.
- **File Terkait**: `public/dashboard.html`, `public/js/grades-module.js`

---

### `SMT-NILAI-003` — Fix Nama Siswa Mobile, Tab Ganda, & Kerapihan Spacing Tahap 1–3
- **Tanggal**: 2026-12-10
- **Commit**: `e5beb9b`
- **Tag Cache Aset**: `?v=bug74aa`
- **Ringkasan**:
  - Memperbaiki binding nama siswa mobile dari `full_name` menjadi `row.name || row.full_name` (menampilkan nama siswa di Tahap 2 & Bottom Sheet Tahap 3).
  - Menyembunyikan `.grd-nav-unified-bar` dan memperbaiki selector tab `#grdSubTablist [data-grd-tab]` agar tombol tab tidak dobel.
  - Menyembunyikan floating chatbot FAB (`.simata-chat-fab`) selama berada di Workspace Nilai mobile, merapikan input search tanpa border ganda, dan menyamakan radius tab pill (`999px`).
- **File Terkait**: `public/dashboard.html`, `public/css/grades.css`, `public/js/grades-module.js`, `backend/tests/test_bug74_grades_asts_rdm.js`

---

### `SMT-NILAI-002` — Redesign Mobile Menu Nilai Input Nilai (3 Tahap: C → A → B) & Sembunyikan Tombol Cetak Mobile
- **Tanggal**: 2026-12-10
- **Commit**: `fce4fb5`
- **Tag Cache Aset**: `?v=bug74z`
- **Ringkasan**:
  - Implementasi alur 3 tahap mobile Input Nilai: **Tahap 1** (Hub Daftar Mapel), **Tahap 2** (Tabel Nilai Rapat 3 kolom `SISWA | NILAI | STATUS` + sticky save bar), dan **Tahap 3** (Bottom Sheet Fokus `<dialog id="grdMobFocusSheet">` dengan stepper `−/+`, preset `70–95`, catatan mapel, dan keypad numerik 4×3).
  - Menghilangkan singkatan `Ksg` sepenuhnya (diganti `Belum` & `Belum Diisi`).
  - Memindahkan urutan `<link href="/css/grades.css">` setelah `/css/dashboard.css`.
  - Menyembunyikan seluruh tombol cetak lintas modul SIMATA pada viewport mobile (`≤ 768px`) di `public/css/style.css`.
- **File Terkait**: `public/dashboard.html`, `public/css/grades.css`, `public/css/style.css`, `public/js/grades-module.js`, `backend/tests/test_bug74_grades_asts_rdm.js`

---

### `SMT-NILAI-001` — Rollback Bersih ke Baseline `ce1b2f6` Sebelum Redesign 3 Tahap
- **Tanggal**: 2026-12-10
- **Commit**: `9d87d6b` (revert dari `51c5b39` & `c1b99af`)
- **Ringkasan**: Mengembalikan tree ke kondisi stabil `ce1b2f6` sebelum memulai ulang implementasi mobile Input Nilai sesuai rancangan 3 tahap yang disetujui.

---

### `SMT-PRINT-007` — Perbaikan Namespace Drawing OOXML Excel (Logo & QR TTE) & Hapus Dropdown Orientasi
- **Tanggal**: 2026-11-28
- **Commit**: `ce1b2f6`
- **Ringkasan**: Memperbaiki namespace drawing OpenXML agar Logo Kop & QR TTE Kepala Madrasah tampil saat file `.xlsx` dibuka di Microsoft Excel, merapikan gaya tabel/kop, serta menghapus dropdown orientasi cetak agar orientasi diatur langsung melalui dialog cetak browser.

---

### `SMT-PRINT-006` — Ekspor `.xlsx` Terformat Lintas Menu & Orientasi Cetak Fleksibel
- **Tanggal**: 2026-11-28
- **Commit**: `3c5efff`
- **Ringkasan**: Mengganti ekspor data mentah CSV di berbagai menu (Leger Nilai, Siswa, Guru, dll.) menjadi ekspor `.xlsx` berformat Kop resmi MA At-Taujih serta membuat orientasi cetak jadwal/dokumen fleksibel.

---

### `SMT-PRINT-005` — Penambahan NSM `131233170020` pada Kop & Hapus Callout Studio Redundan
- **Tanggal**: 2026-11-28
- **Commit**: `fa13063`
- **Ringkasan**: Menambahkan nomor NSM `131233170020` pada header Kop Surat resmi dan menghapus kotak callout Editor Visual yang redundan di halaman Pengaturan Cetak.

---

### `SMT-PRINT-004` — Fix Escape Font-Family pada Inline Style Kop Surat
- **Tanggal**: 2026-11-28
- **Commit**: `cc376f8`
- **Ringkasan**: Memperbaiki escaping tanda kutip `font-family` pada inline style Kop agar tata letak default maupun hasil Editor Visual diterapkan secara real-time.

---

### `SMT-PRINT-003` — Redesign Tab Pengaturan Cetak, Studio Visual Kop (Model KTS), Toast & Fix Grafik KKM
- **Tanggal**: 2026-11-28
- **Commit**: `e08aa34`
- **Ringkasan**: Merombak antarmuka Pengaturan Cetak menjadi bertab rapi, menambahkan dialog Studio Visual Kop bergaya KTS (ukuran logo, bold/regular, jarak huruf, nudge posisi, garis kop), menambahkan loading toast saat menyimpan pengaturan, serta memperbaiki label angka bertumpuk pada grafik batang KKM.

---

### `SMT-PRINT-002` — Pemulihan Layout Kop 4 Baris Fleksibel & Penyesuaian Logo/QR TTE
- **Tanggal**: 2026-11-28
- **Commit**: `3016a06` & `f895d22`
- **Ringkasan**: Mengembalikan layout Kop 4 baris bersih dengan pengaturan fleksibel (ukuran logo, skala, offset posisi, jarak garis header) serta fallback multi-level QR TTE.

---

### `SMT-PRINT-001` — Pengaturan Cetak Fleksibel, Logo MA At-Taujih, QR TTE Kepala Madrasah & Rapihkan Catatan KHS
- **Tanggal**: 2026-11-28
- **Commit**: `9beefcb`
- **Ringkasan**: Menambahkan logo MA At-Taujih di seluruh header cetak SIMATA, QR TTE Kepala Madrasah pada blok tanda tangan, menu Pengaturan Cetak fleksibel, serta merapikan kartu Catatan Wali Kelas pada KHS.
