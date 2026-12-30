# InfoSphere

Sistem streaming terpusat untuk TV informasi perusahaan (digital signage). Admin mengunggah video, menyusun playlist, memilih TV tujuan, lalu memutar siaran secara serentak ke semua TV yang dipilih dari satu halaman web.

Dikembangkan oleh tim PBL: Diar Dina dan Naya Khairunnisa.

## Fitur

| Kode | Fitur |
|---|---|
| FR-01 | Login admin |
| FR-02 | Lupa kata sandi (kode OTP dikirim lewat email) |
| FR-03 | Kelola akun admin (tambah admin lewat undangan email, ubah nama dan password sendiri) |
| FR-04 | Kelola TV (tambah, ubah, hapus; kode TV dibuat otomatis) |
| FR-05 | Kelola konten (unggah dan hapus video MP4 atau WebM, maksimal 700 MB) |
| FR-06 | Kelola playlist (buat, ubah nama, hapus, tambah dan keluarkan konten) |
| FR-07 | Tentukan TV tujuan siaran |
| FR-08 | Kontrol playback (putar, ganti, hentikan) |
| FR-09 | Riwayat siaran dengan rekap Excel |
| FR-10 | Logout admin |

Tambahan: Dashboard ringkasan, status TV online atau offline secara langsung, siaran dihentikan otomatis jika semua TV terputus terlalu lama, dan pembersihan riwayat lama otomatis.

## Teknologi

- **Backend:** Node.js, Express, MySQL (mysql2), JWT, bcryptjs, multer, nodemailer, exceljs
- **Frontend:** React, Vite, Tailwind CSS, React Router
- **Komunikasi ke TV:** Server-Sent Events (SSE). Player TV berupa halaman web di browser.

## Cara kerja singkat

```
Admin (browser)  --HTTP-->  Server (Node.js + MySQL)  --SSE-->  Player TV (browser)
```

1. Setiap TV membuka halaman player dengan kodenya sendiri. Selama halaman terbuka, TV berstatus online.
2. Admin memilih playlist dan TV, lalu menekan Putar. Server menyimpan siaran dan mengirim perintah ke TV lewat SSE.
3. Setiap player menghitung sendiri video mana dan detik berapa yang harus tampil dari waktu mulai siaran, sehingga semua TV tampil serentak.

## Struktur folder

```
InfoSphere/
├── backend/
│   ├── database/schema.sql      Skema database
│   ├── src/
│   │   ├── config/              Koneksi database
│   │   ├── middleware/          Autentikasi, unggah, batas login
│   │   ├── routes/              Endpoint API
│   │   ├── services/            Logika siaran dan koneksi SSE
│   │   ├── scripts/             Skrip bantu (buat admin pertama)
│   │   ├── utils/               Pengiriman email
│   │   └── uploads/             Video yang diunggah (tidak ikut Git)
│   ├── jalankan-server.bat      Menjalankan backend (untuk Task Scheduler)
│   ├── cadangan-db.ps1          Cadangan database
│   └── .env.example             Contoh pengaturan
└── frontend/                    Aplikasi web (React)
```

## Kebutuhan

- Windows 10 atau 11 untuk komputer server (panduan ini memakai Windows)
- Node.js versi LTS
- MySQL 8 (misalnya lewat Laragon)
- Git
- Chrome di setiap komputer TV
- Akun email untuk mengirim undangan dan kode OTP (contoh: Gmail dengan sandi aplikasi)

## Pemasangan

### 1. Ambil kode

```powershell
git clone https://github.com/diardina19/infosphere.git
cd infosphere
```

### 2. Siapkan database

1. Nyalakan MySQL (Laragon: **Start All**).
2. Di HeidiSQL, buka `backend/database/schema.sql` lalu jalankan seluruh isinya. Database `infosphere` dan delapan tabel akan dibuat.

### 3. Atur konfigurasi backend

```powershell
cd backend
Copy-Item .env.example .env
```

Buka `backend/.env` lalu isi:

| Variabel | Keterangan |
|---|---|
| `PORT` | Port server. Bawaan `3000` |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Koneksi MySQL. `DB_NAME` harus `infosphere` |
| `JWT_SECRET` | Teks acak yang panjang. Buat dengan perintah di bawah tabel |
| `JWT_EXPIRES_IN` | Masa berlaku login, misalnya `1d` |
| `SIARAN_TERPUTUS_MENIT` | Siaran dihentikan otomatis jika semua TV terputus sekian menit. Bawaan 10, isi 0 untuk mematikan |
| `SIARAN_BATAS_JAM` | Batas lama satu siaran. Bawaan 24, isi 0 untuk mematikan |
| `RIWAYAT_SIMPAN_HARI` | Riwayat selesai yang lebih tua dari ini dihapus otomatis. Bawaan 90, isi 0 untuk mematikan |
| `RIWAYAT_MIN_DETIK` | Siaran yang dihentikan sebelum sekian detik tidak dicatat. Bawaan 10, isi 0 untuk mencatat semua |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Pengiriman email. `SMTP_PASS` untuk Gmail adalah **sandi aplikasi**, bukan password login |
| `APP_LOGIN_URL` | Opsional. Menimpa alamat tautan login di email undangan |

Membuat `JWT_SECRET`:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

File `.env` berisi rahasia. Jangan pernah di-commit atau dibagikan.

### 4. Pasang paket

```powershell
cd backend
npm install
cd ..\frontend
npm install
```

### 5. Buat admin pertama

Dari folder `backend`:

```powershell
node src/scripts/buat-admin.js "Nama Admin" email@perusahaan.com PasswordKuat123
```

Gunakan password minimal 8 karakter.

### 6. Bangun tampilan web

```powershell
cd frontend
npm run build
```

Backend menyajikan hasil build ini, jadi admin dan TV cukup membuka satu alamat.

## Menjalankan

```powershell
cd backend
npm run dev
```

Untuk pemakaian sebenarnya gunakan `npm start`, atau `jalankan-server.bat` agar server menyala otomatis (lihat bagian Menyala otomatis).

Buka `http://IP-SERVER:3000` di browser. Untuk melihat IP server, jalankan `ipconfig` dan baca **IPv4 Address** pada adapter yang tersambung. Selalu buka aplikasi lewat IP, bukan `localhost`, supaya alamat yang disalin untuk TV benar.

### Membuka akses dari komputer lain

PowerShell sebagai administrator:

```powershell
New-NetFirewallRule -DisplayName "InfoSphere" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow
```

Jaringan Wi-Fi harus berstatus **Private**. Cek dengan `Get-NetConnectionProfile`.

### Pengembangan (opsional)

Jalankan backend dan frontend terpisah:

```powershell
cd backend ; npm run dev
cd frontend ; npm run dev
```

Frontend di `http://localhost:5173`, dan permintaan `/api` serta `/uploads` diteruskan ke backend otomatis.

## Memasang TV

Setiap TV cukup membuka alamat player dengan kodenya sendiri:

```
http://IP-SERVER:3000/player?kode=TV-001
```

Kode TV tampil di halaman **TV / Perangkat** setelah TV ditambahkan. Layar hitam bertuliskan "Menunggu siaran" berarti TV sudah tersambung, dan statusnya berubah menjadi Online.

Cara termudah mendapatkan alamat: di halaman Perangkat, klik ikon **Salin alamat player** pada baris TV tersebut.

### Mode layar penuh dan suara otomatis

Browser memblokir video bersuara yang diputar tanpa klik. Untuk TV, jalankan Chrome seperti ini:

```powershell
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk --autoplay-policy=no-user-gesture-required "http://IP-SERVER:3000/player?kode=TV-001"
```

Tutup semua jendela Chrome sebelum menjalankannya. Keluar dari mode ini dengan Alt+F4.

### Menyala otomatis di komputer TV

Di halaman Perangkat, klik ikon **Unduh pintasan** pada TV yang bersangkutan. Salin berkas `.bat` yang terunduh ke folder startup komputer TV (Win+R, ketik `shell:startup`). Atur Windows agar masuk otomatis ke akun komputer TV.

## Menyala otomatis di server

PowerShell sebagai administrator (sesuaikan `C:\InfoSphere` dengan lokasi proyek):

```powershell
$aksi = New-ScheduledTaskAction -Execute "C:\InfoSphere\backend\jalankan-server.bat"
$pemicu = New-ScheduledTaskTrigger -AtStartup
$pemicu.Delay = "PT1M"
$setelan = New-ScheduledTaskSettingsSet -RestartCount 5 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -StartWhenAvailable
Register-ScheduledTask -TaskName "InfoSphere Backend" -Action $aksi -Trigger $pemicu -Settings $setelan -User "SYSTEM" -RunLevel Highest
Start-ScheduledTask -TaskName "InfoSphere Backend"
```

Pastikan MySQL juga menyala otomatis saat Windows hidup. Di Laragon: Preferences, lalu aktifkan **Run Laragon when Windows starts** dan **Start All automatically**. Log server tersimpan di `backend/server.log`.

## Cadangan database

Buka `backend/cadangan-db.ps1` dan sesuaikan dua baris di bagian atas (lokasi `mysqldump.exe` dan folder tujuan). Tes sekali:

```powershell
powershell -ExecutionPolicy Bypass -File C:\InfoSphere\backend\cadangan-db.ps1
```

Jadwalkan harian:

```powershell
$aksi = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -File C:\InfoSphere\backend\cadangan-db.ps1"
$pemicu = New-ScheduledTaskTrigger -Daily -At 2am
Register-ScheduledTask -TaskName "InfoSphere Cadangan DB" -Action $aksi -Trigger $pemicu -User "SYSTEM" -RunLevel Highest
```

Cadangan yang lebih dari 14 hari dihapus otomatis. Video yang diunggah ada di `backend/src/uploads` dan tidak ikut cadangan database, jadi salin folder itu secara berkala.

## Memperbarui versi

```powershell
cd C:\InfoSphere
git pull
cd backend ; npm install
cd ..\frontend ; npm install ; npm run build
Restart-ScheduledTask -TaskName "InfoSphere Backend"
```

Jika ada perubahan pada `backend/database/schema.sql`, jalankan bagian yang berubah di database yang sudah berisi data. Jangan menjalankan ulang seluruh berkas pada database yang sedang dipakai.

## Alur penggunaan harian

1. Login sebagai admin.
2. **Konten:** unggah video (durasi terbaca otomatis).
3. **Playlist:** buat playlist, lalu tambahkan konten. Urutan mengikuti urutan penambahan.
4. **Playback:** pilih playlist dan TV yang online, lalu klik **Putar**. Gunakan **Hentikan** untuk mengakhiri.
5. **History:** lihat siaran yang sudah berlangsung, detail gangguan, dan unduh rekap Excel.

Aturan penting:
- TV yang offline tidak bisa dipilih untuk siaran.
- Satu TV hanya bisa berada di satu siaran pada satu waktu.
- Playlist yang sedang tayang tidak bisa diubah atau dihapus. Hentikan siarannya dulu.
- Konten yang masih ada di playlist tidak bisa dihapus. Keluarkan dulu dari playlist.

## Ringkasan API

Semua endpoint di bawah `/api` memerlukan header `Authorization: Bearer <token>`, kecuali yang disebut.

| Metode dan alamat | Fungsi |
|---|---|
| `GET /health` | Cek server dan database (tanpa login) |
| `POST /auth/login` | Login, mengembalikan token (tanpa login) |
| `GET /auth/me` | Data admin yang sedang login |
| `GET`, `POST /admin` | Daftar dan tambah admin |
| `PUT /admin/profil` | Ubah nama atau password sendiri |
| `GET`, `POST /tv` | Daftar dan tambah TV |
| `GET`, `PUT`, `DELETE /tv/:id` | Detail, ubah, hapus TV |
| `GET`, `POST /konten` | Daftar dan unggah konten (form-data: `judul_konten`, `durasi`, `video`) |
| `GET`, `DELETE /konten/:id` | Detail dan hapus konten |
| `GET`, `POST /playlist` | Daftar dan buat playlist |
| `GET`, `PUT`, `DELETE /playlist/:id` | Detail, ubah nama, hapus playlist |
| `POST /playlist/:id/konten` | Tambah konten ke playlist (body: `id_konten`) |
| `DELETE /playlist/:id/konten/:idKonten` | Keluarkan konten dari playlist |
| `POST /playback/play` | Mulai siaran (body: `id_playlist`, `id_tv` berupa larik) |
| `POST /playback/:id/stop` | Hentikan siaran |
| `GET /playback/aktif` | Siaran yang sedang berjalan |
| `GET /player/stream?kode=TV-001` | Koneksi SSE player TV (tanpa login) |
| `GET /riwayat/sesi` | Daftar siaran (filter: `cari`, `dari`, `sampai`, `status`, `id_tv`, `halaman`, `batas`) |
| `GET /riwayat/sesi/:id` | Detail dan kronologi satu siaran |
| `GET /riwayat/sesi/ekspor` | Rekap Excel dengan filter yang sama |

Format respons: `{ "data": ... }` untuk berhasil, dan `{ "pesan": "..." }` untuk gagal.

## Masalah umum

| Gejala | Penyebab dan penanganan |
|---|---|
| Komputer lain tidak bisa membuka alamat server | Cek IP dengan `ipconfig`, aturan firewall port 3000, status jaringan Private, dan pastikan keduanya satu jaringan. Wi-Fi tertentu memblokir antarperangkat, coba hotspot |
| Backend gagal terhubung ke database | MySQL belum menyala, atau isi `DB_*` di `.env` tidak cocok |
| Error `secretOrPrivateKey must have a value` | `JWT_SECRET` kosong. Pastikan berkas bernama `.env` (bukan `.env.example`) dan restart server |
| Email undangan atau OTP tidak terkirim | Cek `SMTP_*`. Untuk Gmail pakai sandi aplikasi dan aktifkan verifikasi 2 langkah. Port 587 bisa diblokir di jaringan tertentu |
| TV tetap offline | Kode di alamat harus sama dengan kode di halaman Perangkat, dan tab player harus terbuka |
| Video tidak bersuara | Ketuk layar sekali, atau jalankan Chrome dengan opsi `--autoplay-policy=no-user-gesture-required` |
| Durasi video tidak sesuai | Unggah ulang lewat halaman Konten agar durasi terbaca dari berkasnya |
| Halaman admin kosong atau meminta login ulang | Token berakhir atau `JWT_SECRET` berubah. Login ulang |
| TV menampilkan siaran lama setelah server restart | Normal: TV tersambung kembali otomatis dan melanjutkan siaran yang berjalan |

## Keterbatasan

- Panel admin dirancang untuk laptop dan PC, belum untuk layar HP.
- Player TV berbasis browser dan hanya memutar MP4 atau WebM. Pemasangan otomatis tersedia untuk Windows dengan Chrome.
- Server berjalan di satu komputer pada jaringan lokal tanpa HTTPS. Alamat server perlu dibuat tetap (reservasi IP) agar alamat player tidak berubah.
- Siaran dimulai dan dihentikan manual, belum ada penjadwalan per jam.
- Hasil `npm audit` menyisakan temuan pada `exceljs` (lewat `unzipper` dan `uuid`) dan `nodemon`. Aplikasi hanya membuat berkas xlsx dan tidak membaca berkas zip dari pengguna, dan `nodemon` hanya dipakai saat pengembangan.
