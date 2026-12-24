# SosmedFlow — Pondasi Aplikasi Otomasi Sosmed Ringan

Pondasi dasar aplikasi manajemen & otomasi media sosial berbasis **Progressive Web App (PWA)** tanpa *build step* berat. Dirancang ringan agar cepat dibuka baik di **browser HP** (bisa di-*install* ke layar utama) maupun **browser desktop**.

## Fitur Pondasi
- **Ringkasan (Dashboard)**: KPI status konten, jadwal tayang terdekat, status webhook, dan pintasan aksi cepat.
- **Antrian Konten (CRUD)**: Kelola postingan per platform (Instagram, YouTube Shorts, TikTok, Threads, X, Facebook, LinkedIn), filter status (`Draft`, `Review`, `Terjadwal`, `Terpublikasi`, `Gagal`), penghitung karakter caption real-time, sisip template caption/hashtag, dan salin cepat.
- **Kalender Konten**: Tampilan kalender bulanan responsif untuk memetakan jadwal tayang.
- **Otomasi & Webhook**:
  - Aturan otomatis (*Trigger* -> *Action*) yang dapat diaktifkan/dinonaktifkan.
  - Konektor **Webhook** siap hubung ke **n8n**, **Make.com**, **Zapier**, atau **Cloudflare Worker** untuk posting terjadwal ke API resmi.
  - Fitur **Test Payload** untuk melihat struktur JSON standar dan mencatat riwayat log.
- **Pengaturan & Backup JSON**:
  - Kelola daftar channel/akun sosmed.
  - Simpan data secara lokal (`localStorage`) agar cepat dan *offline-first*.
  - **Ekspor / Impor JSON** untuk sinkronisasi manual ringan antara HP dan laptop.
- **Mode Gelap & Terang**: Otomatis menyesuaikan kenyamanan layar.

## Struktur Folder
```text
├── index.html          # Shell utama PWA (sidebar desktop & bottom nav HP)
├── manifest.json       # Konfigurasi install PWA
├── sw.js               # Service Worker offline-first
├── vercel.json         # Konfigurasi deploy statis Vercel
├── icons/
│   └── icon.svg        # Ikon vektor aplikasi
├── css/
│   └── styles.css      # Design system mobile-first & responsif
└── js/
    ├── platforms.js    # Spesifikasi platform & ikon SVG inline
    ├── store.js        # State management (localStorage) + backup JSON
    ├── automation.js   # Engine aturan, formatter & pengirim webhook
    ├── ui.js           # Komponen antarmuka & renderer setiap halaman
    └── app.js          # Entry point, routing hash & event handler
```

## Cara Menjalankan
1. **Lokal (Windows/Browser)**:
   - Bisa langsung jalankan server statis sederhana di folder ini, misalnya:
     ```powershell
     python -m http.server 8080
     ```
   - Buka `http://localhost:8080` di browser.
2. **Di HP (Android/iOS)**:
   - Deploy gratis ke **Vercel**, **Netlify**, atau **GitHub Pages** (folder ini sudah memiliki `vercel.json`).
   - Buka URL di Chrome/Safari HP -> pilih **Tambahkan ke Layar Utama** (*Add to Home Screen*) agar tampil seperti aplikasi native.

## Menghubungkan ke Otomasi Nyata (Tahap Lanjutan)
Karena browser tidak boleh menyimpan token rahasia API platform secara langsung, pondasi ini memakai pola **Webhook-First**:
1. Buat workflow di **n8n / Make.com / Cloudflare Worker** dengan node *Webhook Receiver* (POST JSON).
2. Tempel URL Webhook ke menu **Otomasi** atau **Pengaturan**.
3. Gunakan tombol **Kirim Webhook** pada postingan atau jalankan aturan otomatis. Format payload JSON sudah standar:
   `event`, `timestamp`, `source`, `rule`, `post`, dan `channel`.
4. Untuk eksekusi otomatis 24/7 (meski browser/HP sedang mati), hubungkan penyimpanan ini ke database ringan (misalnya **Supabase** / **Firebase** / **Google Sheets**) lalu picu cron job dari server/worker.
