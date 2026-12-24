# Daftar Skill Agent SosmedFlow (Disarikan dari `C:\GitHubLibrary`)

Dokumen ini merangkum *skill* yang sudah ditanam ke workflow `n8n/workflows/` beserta sumber aslinya di `C:\GitHubLibrary`.

## 1. Skill yang Sudah Tertanam di Workflow

| Agent | Skill Sumber (`C:\GitHubLibrary`) | Aturan Inti yang Ditanam |
| :--- | :--- | :--- |
| **01 - AI Agent Orchestrator** | `05_OFFICE\andrej-karpathy-skills` (`CLAUDE.md`) | *Think Before Acting*, *Simplicity First* (panggil tool seperlunya saja), *Surgical Changes*, dan *Goal-Driven Verification*. |
| **01 - AI Agent Orchestrator** | `05_OFFICE\caveman` (`AGENTS.md`) | Hemat token (JSON super padat), *Numbers are real* (anti-halusinasi), *Label the basis* (`verified` / `inferred` / `dry_run`), dan *Fail toward original*. |
| **01 - AI Agent Orchestrator** | `04_RESEARCH\last30days-skill` (`CONCEPTS.md`) | *Entity Grounding*: mengunci topik inti (*primary entity*) sebelum mendelegasikan tugas ke sub-agent. |
| **02 - Copywriter & Hashtag** | `05_OFFICE\caveman` (`AGENTS.md`) | Kompresi kalimat tajam, buang kata pengisi, tidak mengarang angka/klaim, dan *fail toward original*. |
| **02 - Copywriter & Hashtag** | `04_RESEARCH\last30days-skill` (`CONCEPTS.md`) | *Entity Grounding* & sudut pandang konten (*content angle*) agar hook 3 detik tepat sasaran. |
| **02 - Copywriter & Hashtag** | `04_RESEARCH\Agent-Reach` (`llms.txt`) | Adaptasi format & gaya CTA lintas platform (TikTok/IG Reels, YouTube Shorts, Threads/X). |
| **03 - Scheduler WIB** | `05_OFFICE\andrej-karpathy-skills` | *Simplicity First*: berjalan deterministik dengan JavaScript (0 token AI) untuk validasi waktu WIB & slot prime-time. |
| **04 - Publisher & QA** | `05_OFFICE\caveman` | *Label the basis* (`dry_run` vs API aktif) dan *Fail toward original* (tahan auto-publish bila caption/media belum lengkap). |
| **05 - Trend & Ideation** | `04_RESEARCH\last30days-skill` (`CONCEPTS.md`) + `caveman` | *Primary Entity*, *Intent Modifier*, *Entity Grounding*, deduplikasi URL, *Keyless Path* RSS, dan *bundleId* harian siap masuk antrian SosmedFlow. |

## 2. Skill di `C:\GitHubLibrary` yang Siap Diintegrasikan Tahap Berikutnya
- **`04_RESEARCH\Agent-Reach`**: bisa dihubungkan via CLI/MCP di server untuk mengambil transkrip YouTube atau riset thread lintas platform sebagai input `candidates` ke workflow `05`.
- **`01_VIDEO_PRODUCTION\FFmpeg`**, **`remotion`**, **`gsap-skills`**, **`whisper.cpp`**, **`auto-editor`**: referensi pipeline produksi & render video otomatis (subtitle, pemotongan jeda, animasi HTML/Remotion).
