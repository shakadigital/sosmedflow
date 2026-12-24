# Arsitektur Realtime n8n + Agent Orchestrator (SosmedFlow)

Folder ini berisi setup **self-hosted n8n** ringan beserta **4 workflow siap impor** dengan pola **Orchestrator + Sub-Agents** yang terhubung secara *realtime* ke PWA SosmedFlow melalui Webhook JSON.

## Struktur File
```text
n8n/
├── docker-compose.yml                      # Runner n8n self-hosted ringan (SQLite + WIB)
└── workflows/
    ├── 01-orchestrator-realtime.json       # Webhook Ingress -> AI Agent Orchestrator -> Respond Realtime
    ├── 02-subagent-copywriter.json         # Sub-Agent: Hook 3 detik, caption, CTA & hashtag
    ├── 03-subagent-scheduler.json          # Sub-Agent: Validasi jadwal WIB & rekomendasi prime-time (tanpa token AI)
    └── 04-subagent-publisher.json          # Sub-Agent: QA pra-tayang + Switch router per platform
```

## Alur Kerja Realtime
1. Dari **SosmedFlow (HP / Browser)**, pengguna menekan **Webhook** atau mengubah status konten ke **Terjadwal**.
2. SosmedFlow mengirim `POST JSON` + header `X-SosmedFlow-Secret` (opsional) ke **Webhook Ingress (Realtime)** di n8n.
3. Workflow `01-orchestrator-realtime` memvalidasi *secret*, lalu menjalankan **AI Agent Orchestrator** (`maxIterations: 6`, `Window Buffer Memory`, model `gemini-3.5-flash-lite`).
4. Orchestrator memilih *tool* sub-agent sesuai kebutuhan:
   - `copywriter_agent` -> optimasi teks & hashtag sesuai batas karakter platform.
   - `scheduler_agent` -> cek jatuh tempo / rekomendasi jam tayang prime-time WIB (logika deterministik cepat, hemat token).
   - `publisher_agent` -> cek QA pra-tayang & arahkan ke router platform (IG / YouTube / TikTok / lainnya).
5. Hasil terstruktur (`summary`, `decision`, `nextAction`, `optimizedCaption`, `recommendedTime`) dikirim balik **secara realtime** via node `Respond to Webhook` ke SosmedFlow dan dicatat di **Log Eksekusi**.

## Cara Menjalankan
1. Pastikan Docker Desktop (atau VPS dengan Docker) sudah berjalan.
2. Dari folder `n8n/`, jalankan:
   ```powershell
   docker compose up -d
   ```
3. (Opsional) Buat file `.env` di folder `n8n/` bila ingin mengubah variabel bawaan:
   - `TZ=Asia/Jakarta`
   - `N8N_ENCRYPTION_KEY=<string-acak-panjang>`
   - `SOSMEDFLOW_WEBHOOK_SECRET=<rahasia-header-opsional>`
   - `WEBHOOK_URL=<url-https-publik-n8n-anda>` (wajib HTTPS agar bisa diakses dari HP / PWA di Vercel)
4. Buka editor n8n di `http://localhost:5678`.
5. Impor keempat file di `n8n/workflows/` (`02`, `03`, `04` dulu, lalu `01`).
6. Di workflow **`01`**, sambungkan:
   - Kredensial **Google Gemini (PaLM) API** pada node `Google Gemini Chat Model` (lakukan hal yang sama di workflow `02`).
   - Pilih sub-workflow `02`, `03`, dan `04` pada masing-masing node **Tool**.
7. Aktifkan (**Publish / Active**) keempat workflow—penting agar CORS webhook bekerja normal.
8. Salin **Production URL** dari node `Webhook Ingress (Realtime)` (`/webhook/sosmed-orchestrator`), lalu tempel ke menu **Otomasi -> Konektor Webhook** di **SosmedFlow**.
