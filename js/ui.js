/**
 * Renderer antarmuka SosmedFlow Studio:
 * - Dasbor (gaya YouTube Studio AMOLED Dark)
 * - Konten Video (gaya profil & grid 3 kolom TikTok + status + menu aksi per video)
 * - Fullscreen Vertical Video Player (klik video -> play & membesar seluruh layar HP)
 * - Kalender, Agent & n8n Orchestrator, Pengaturan Akun
 */
import { PLATFORM_LIST, STATUS_LIST, getPlatform, getStatus } from './platforms.js';
import { formatDateTimeID, getDueScheduledPosts } from './automation.js';
import { getAuthSession, isAuthenticated, isSupabaseConfigured } from './supabase.js';
import { store } from './store.js';

export const ACTION_REQ_META = {
  none: { label: 'Selesai', color: '#10b981' },
  need_review: { label: 'Butuh Review', color: '#f59e0b' },
  optimize_ai: { label: 'Minta AI', color: '#38bdf8' },
  approved_render: { label: 'Antre Render', color: '#3b82f6' },
  ready_publish: { label: 'Siap Tayang', color: '#a78bfa' },
  revision: { label: 'Revisi', color: '#ef4444' }
};

export function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtNum(n = 0) {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace('.', ',')} rb`;
  return String(n);
}

function getActionMeta(key) {
  return ACTION_REQ_META[key] || ACTION_REQ_META.none;
}

function renderThumbVisual(post) {
  const playable = store.getPlayableUrl(post);
  if (playable) {
    return `<video src="${esc(playable)}" muted playsinline preload="metadata"></video>`;
  }
  return `<div class="tt-tile-poster" style="background:${esc(post.coverStyle || '#1f2937')}">
    <span class="tt-tile-poster-title">${esc(post.title)}</span>
  </div>`;
}

export function renderDashboard(state) {
  const ch = store.getActiveChannel();
  const channelPosts = state.posts.filter((p) => !ch?.id || p.channelId === ch.id);
  const counts = { draft: 0, review: 0, scheduled: 0, published: 0 };
  let totalViews = 0;
  for (const p of channelPosts) {
    counts[p.status] = (counts[p.status] || 0) + 1;
    totalViews += Number(p.views || 0);
  }
  const needAction = channelPosts.filter(
    (p) => p.status !== 'published' && (p.actionRequest === 'need_review' || p.actionRequest === 'optimize_ai' || p.actionRequest === 'revision')
  ).length;
  const recent = [...channelPosts].slice(0, 5);
  const dueCount = getDueScheduledPosts().length;
  const initial = (ch?.name || 'S').charAt(0).toUpperCase();
  const needsAuth = isSupabaseConfigured() && !isAuthenticated();

  return `
    ${needsAuth ? `
      <div class="card" style="margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:12px;border-color:rgba(245,158,11,0.45);">
        <div>
          <div style="font-weight:700;font-size:14px;">🔒 Akun Studio Belum Login</div>
          <div class="muted small">Login dengan akun Supabase Anda untuk sinkronisasi &amp; simpan data ke Cloud.</div>
        </div>
        <button class="btn btn-sm btn-primary" data-action="open-login">Login Studio</button>
      </div>
    ` : ''}
    <section class="studio-hero">
      <div class="studio-avatar">${esc(initial)}</div>
      <div class="studio-hero-info">
        <select class="studio-channel-select" id="channel-switcher" aria-label="Pilih channel">
          ${state.channels
            .map(
              (c) => `<option value="${esc(c.id)}" ${c.id === ch.id ? 'selected' : ''}>${esc(c.name)} (${esc(c.handle)})</option>`
            )
            .join('')}
        </select>
        <div class="studio-big-num">${channelPosts.length}</div>
        <div class="studio-big-label">Total video di channel · ${needAction} perlu aksi</div>
      </div>
    </section>

    <div class="section-head">
      <h2>Analisis studio</h2>
      <div style="display:flex;align-items:center;gap:8px;">
        <span class="muted small">${dueCount > 0 ? `${dueCount} jatuh tempo` : 'Realtime aktif'}</span>
        ${state.settings.supabaseUrl ? `<button class="btn btn-sm btn-ghost" data-action="sync-cloud" title="Sinkronkan dari Supabase">↻ Sync</button>` : ''}
      </div>
    </div>

    <div class="studio-kpi-row">
      <div class="studio-kpi-card">
        <div class="studio-kpi-label">Penayangan</div>
        <div class="studio-kpi-value">${fmtNum(totalViews)}</div>
      </div>
      <div class="studio-kpi-card">
        <div class="studio-kpi-label">Siap / Terjadwal</div>
        <div class="studio-kpi-value">${counts.scheduled} <span class="muted small">video</span></div>
      </div>
    </div>

    <div class="section-head">
      <h2>Hasil render &amp; konten terbaru</h2>
      <button class="link-btn" data-nav="grid">Buka Grid &rarr;</button>
    </div>

    <div class="yt-list">
      ${recent
        .map((p) => {
          const pl = getPlatform(p.platform);
          const st = getStatus(p.status);
          const act = getActionMeta(p.actionRequest);
          const playable = store.getPlayableUrl(p);
          return `
            <article class="yt-card" role="button" tabindex="0" aria-label="Putar ${esc(p.title)}" data-action="play-video" data-id="${esc(p.id)}">
              <div class="yt-card-top">
                <div class="yt-thumb" style="background:${esc(p.coverStyle || '#1f2937')}">
                  ${playable ? `<video src="${esc(playable)}" muted playsinline preload="metadata"></video>` : `<span>${esc(pl.short)}</span>`}
                </div>
                <div class="yt-info">
                  <div class="yt-title">${esc(p.title)}</div>
                  <div class="yt-sub">${esc(st.label)} · ${esc(p.format)} · ${esc(formatDateTimeID(p.scheduledAt))}</div>
                </div>
                <button class="icon-btn" data-action="video-actions" data-id="${esc(p.id)}" title="Permintaan aksi" aria-label="Permintaan aksi untuk ${esc(p.title)}">⋮</button>
              </div>
              <div class="yt-metrics">
                <div class="yt-metric-group">
                  <span class="yt-metric">▶ ${fmtNum(p.views || 0)}</span>
                  <span class="yt-metric">♥ ${fmtNum(p.likes || 0)}</span>
                  <span class="yt-metric">💬 ${fmtNum(p.comments || 0)}</span>
                </div>
                <span class="pill" style="color:${act.color};background:var(--surface-2);border:1px solid var(--border)">${esc(act.label)}</span>
              </div>
            </article>
          `;
        })
        .join('')}
    </div>
  `;
}

export function renderVideoGrid(state, activeTab = 'all') {
  const ch = store.getActiveChannel();
  const initial = (ch?.name || 'S').charAt(0).toUpperCase();
  const channelPosts = state.posts.filter((p) => !ch?.id || p.channelId === ch.id);

  const counts = {
    all: channelPosts.length,
    draft: channelPosts.filter((p) => p.status === 'draft' || p.status === 'review').length,
    scheduled: channelPosts.filter((p) => p.status === 'scheduled').length,
    published: channelPosts.filter((p) => p.status === 'published').length
  };

  const filtered = channelPosts.filter((p) => {
    if (activeTab === 'draft') return p.status === 'draft' || p.status === 'review';
    if (activeTab === 'scheduled') return p.status === 'scheduled';
    if (activeTab === 'published') return p.status === 'published';
    return true;
  });

  return `
    <section class="tt-profile">
      <div class="tt-profile-top">
        <div class="tt-identity">
          <div class="tt-name-row">
            <h1 class="tt-name">${esc(ch.name)}</h1>
            <select class="select select-sm" id="channel-switcher" aria-label="Pilih channel" style="background:transparent;border:none;color:var(--muted);padding:0 4px;">
              ${state.channels
                .map((c) => `<option value="${esc(c.id)}" ${c.id === ch.id ? 'selected' : ''}>${esc(c.handle)}</option>`)
                .join('')}
            </select>
          </div>
          <div class="tt-handle">${esc(ch.handle)}</div>
          <div class="tt-stats">
            <div class="tt-stat"><strong>${counts.draft}</strong><span>Draf</span></div>
            <div class="tt-stat"><strong>${counts.scheduled}</strong><span>Terjadwal</span></div>
            <div class="tt-stat"><strong>${counts.published}</strong><span>Tayang</span></div>
          </div>
        </div>
        <div class="tt-avatar-wrap">
          <div class="tt-avatar">${esc(initial)}</div>
          <button class="tt-avatar-plus" data-action="new-post" title="Upload Video" aria-label="Upload Video">+</button>
        </div>
      </div>

      <p class="tt-bio">${esc(ch.bio || 'Ngide dulu, bikin kemudian · Otomasi lintas platform.')}</p>

      <div class="tt-pills">
        <button class="tt-pill-btn" data-nav="dashboard">🎬 Studio</button>
        <button class="tt-pill-btn" data-nav="automation">✨ n8n Agent</button>
        <button class="tt-pill-btn" data-nav="calendar">📅 Jadwal</button>
      </div>
    </section>

    <div class="tt-tabs" role="tablist" aria-label="Filter status video">
      <button class="tt-tab ${activeTab === 'all' ? 'active' : ''}" role="tab" aria-selected="${activeTab === 'all'}" data-action="grid-tab" data-tab="all">
        ▦ Semua (${counts.all})
      </button>
      <button class="tt-tab ${activeTab === 'draft' ? 'active' : ''}" role="tab" aria-selected="${activeTab === 'draft'}" data-action="grid-tab" data-tab="draft">
        🔒 Draf (${counts.draft})
      </button>
      <button class="tt-tab ${activeTab === 'scheduled' ? 'active' : ''}" role="tab" aria-selected="${activeTab === 'scheduled'}" data-action="grid-tab" data-tab="scheduled">
        🔖 Jadwal (${counts.scheduled})
      </button>
      <button class="tt-tab ${activeTab === 'published' ? 'active' : ''}" role="tab" aria-selected="${activeTab === 'published'}" data-action="grid-tab" data-tab="published">
        ♥ Tayang (${counts.published})
      </button>
    </div>

    ${
      filtered.length === 0
        ? `<div class="card" style="text-align:center;margin-top:8px;">
            <p class="muted">Belum ada video di tab ini.</p>
            <button class="btn btn-primary" data-action="new-post">+ Tambah Video</button>
          </div>`
        : `<section class="tt-grid">
            ${filtered
              .map((p) => {
                const pl = getPlatform(p.platform);
                const st = getStatus(p.status);
                const act = getActionMeta(p.actionRequest);
                const badgeText = p.status === 'draft' ? `Draf: ${p.sizeLabel || 'Baru'}` : st.label;
                return `
                  <article class="tt-tile" role="button" tabindex="0" aria-label="Putar ${esc(p.title)}" data-action="play-video" data-id="${esc(p.id)}">
                    ${renderThumbVisual(p)}
                    <div class="tt-tile-shade"></div>
                    <div class="tt-tile-top">
                      <span class="tt-status-chip" style="border-left:2px solid ${act.color}">${esc(badgeText)}</span>
                      <span class="tt-plat-chip" style="background:${pl.color}">${esc(pl.short)}</span>
                    </div>
                    <div class="tt-tile-bottom">
                      <span class="tt-play-count">
                        ${p.status === 'draft' ? `▷ ${esc(p.duration || '0:45')}` : `▷ ${fmtNum(p.views || 0)}`}
                      </span>
                      <button class="tt-tile-action" data-action="video-actions" data-id="${esc(p.id)}" title="Aksi video" aria-label="Aksi untuk ${esc(p.title)}">⋮</button>
                    </div>
                  </article>
                `;
              })
              .join('')}
          </section>`
    }
  `;
}

export function renderFullscreenPlayer(state, post, index, total) {
  const pl = getPlatform(post.platform);
  const st = getStatus(post.status);
  const act = getActionMeta(post.actionRequest);
  const ch = state.channels.find((c) => c.id === post.channelId) || store.getActiveChannel();
  const playable = store.getPlayableUrl(post);
  const voUrl = store.getVoUrl(post);

  return `
    <div class="player-stage">
      ${
        playable
          ? `<video id="fs-video" class="player-video" src="${esc(playable)}" playsinline loop autoplay></video>`
          : `<div id="fs-mock-bg" class="player-mock-bg playing" style="background:${esc(post.coverStyle || '#111827')}">
              <div class="player-ambient-glow" aria-hidden="true"></div>
              <div class="player-particles" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
              <span class="tt-status-chip" style="font-size:12px;padding:4px 10px;position:relative;z-index:2;">Preview Render · ${esc(post.format)}</span>
              <div class="player-mock-title" style="position:relative;z-index:2;">${esc(post.title)}</div>
              <div class="player-safe-caption" style="position:relative;z-index:2;">${esc(post.caption || 'Belum ada caption. Gunakan AI Agent untuk optimasi otomatis.')}</div>
              <p class="small" style="opacity:0.7;margin-top:14px;position:relative;z-index:2;">Tambahkan file MP4 dari HP/laptop di tombol Edit untuk putar video asli</p>
            </div>`
      }
      ${voUrl ? `<audio id="fs-vo-audio" src="${esc(voUrl)}" autoplay></audio>` : ''}

      <div class="player-tap-zone" data-action="player-toggle-play">
        <div id="player-pause-indicator" class="player-pause-indicator">
          <svg viewBox="0 0 24 24" width="34" height="34" fill="currentColor"><polygon points="7,4 20,12 7,20"/></svg>
        </div>
      </div>

      <div class="player-top-bar">
        <button class="player-close-btn" data-action="close-player" aria-label="Tutup">&times;</button>
        <div class="tt-status-chip" style="font-size:12px;padding:5px 10px;">
          ${esc(st.label)} · ${index + 1}/${total}
        </div>
        <div class="player-nav-btns">
          <button class="player-close-btn" data-action="player-prev" aria-label="Sebelumnya">&uarr;</button>
          <button class="player-close-btn" data-action="player-next" aria-label="Berikutnya">&darr;</button>
        </div>
      </div>

      <aside class="player-rail">
        ${
          playable || voUrl
            ? `<button class="rail-btn" id="player-mute-btn" data-action="player-toggle-mute" aria-label="Suara">
                <span class="rail-icon" id="player-mute-icon">🔊</span>
                <span id="player-mute-label">Suara</span>
              </button>`
            : ''
        }
        <button class="rail-btn ai" data-action="send-webhook" data-id="${esc(post.id)}">
          <span class="rail-icon">✨</span>
          <span>n8n AI</span>
        </button>
        <button class="rail-btn ${post.status === 'scheduled' ? 'accent' : ''}" data-action="req-approve" data-id="${esc(post.id)}">
          <span class="rail-icon">✓</span>
          <span>Setuju</span>
        </button>
        <button class="rail-btn" data-action="req-revision" data-id="${esc(post.id)}">
          <span class="rail-icon">✎</span>
          <span>Revisi</span>
        </button>
        <button class="rail-btn" data-action="copy-post" data-id="${esc(post.id)}">
          <span class="rail-icon">⧉</span>
          <span>Salin</span>
        </button>
        <button class="rail-btn" data-action="edit-post" data-id="${esc(post.id)}">
          <span class="rail-icon">⋮</span>
          <span>Edit</span>
        </button>
      </aside>

      <div class="player-bottom">
        <div class="player-handle">
          <span>${esc(ch.handle)}</span>
          <span class="tt-plat-chip" style="background:${pl.color}">${esc(pl.short)}</span>
          <span class="tt-status-chip" style="color:${act.color}">${esc(act.label)}</span>
        </div>
        <div class="player-desc">${esc(post.title)} — ${esc(post.caption || '')}</div>
        ${post.hashtags ? `<p class="player-tags">${esc(post.hashtags)}</p>` : ''}
        <div class="player-action-strip">
          <button class="player-chip-btn primary" data-action="req-publish" data-id="${esc(post.id)}">Tandai Tayang</button>
          <button class="player-chip-btn" data-action="req-ai" data-id="${esc(post.id)}">Minta Hook AI</button>
          <button class="player-chip-btn" data-action="video-actions" data-id="${esc(post.id)}">Menu Aksi</button>
        </div>
      </div>

      <div class="player-progress">
        <div id="player-progress-bar" class="player-progress-bar"></div>
      </div>
    </div>
  `;
}

export function renderVideoActionSheet(post) {
  const st = getStatus(post.status);
  const act = getActionMeta(post.actionRequest);
  return `
    <div style="margin-bottom:12px;">
      <div style="font-weight:700;font-size:15px;">${esc(post.title)}</div>
      <div class="muted small">Status: ${esc(st.label)} · Permintaan: ${esc(act.label)} · ${esc(formatDateTimeID(post.scheduledAt))}</div>
    </div>
    <div class="action-sheet-list">
      <button class="action-sheet-btn" data-action="play-video" data-id="${esc(post.id)}">
        <span>Putar Fullscreen</span><span>▶</span>
      </button>
      <button class="action-sheet-btn" data-action="req-ai" data-id="${esc(post.id)}">
        <span>Minta Optimasi AI (Orchestrator)</span><span>✨</span>
      </button>
      <button class="action-sheet-btn" data-action="req-vo" data-id="${esc(post.id)}">
        <span>Generate Voice Over (Gemini TTS)</span><span>🎙</span>
      </button>
      <button class="action-sheet-btn" data-action="req-approve-render" data-id="${esc(post.id)}">
        <span>Approve Skrip &amp; Antre Render (VO + MP4)</span><span>🎬</span>
      </button>
      <button class="action-sheet-btn" data-action="req-approve" data-id="${esc(post.id)}">
        <span>Setujui &amp; Jadwalkan Tayang</span><span>✓</span>
      </button>
      <button class="action-sheet-btn" data-action="req-revision" data-id="${esc(post.id)}">
        <span>Tandai Perlu Revisi</span><span>↺</span>
      </button>
      <button class="action-sheet-btn" data-action="req-publish" data-id="${esc(post.id)}">
        <span>Tandai Sudah Terpublikasi</span><span>🚀</span>
      </button>
      <button class="action-sheet-btn" data-action="send-webhook" data-id="${esc(post.id)}">
        <span>Kirim ke Webhook n8n Sekarang</span><span>⚡</span>
      </button>
      <button class="action-sheet-btn" data-action="edit-post" data-id="${esc(post.id)}">
        <span>Edit Detail / Upload MP4</span><span>✎</span>
      </button>
      <button class="action-sheet-btn danger" data-action="delete-post" data-id="${esc(post.id)}">
        <span>Hapus Video</span><span>✕</span>
      </button>
    </div>
  `;
}

export function renderCalendar(state, viewDate) {
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const monthLabel = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(viewDate);
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();

  const postsByDay = {};
  for (const p of state.posts) {
    if (!p.scheduledAt) continue;
    const d = new Date(p.scheduledAt);
    if (d.getFullYear() === year && d.getMonth() === month) {
      const day = d.getDate();
      postsByDay[day] = postsByDay[day] || [];
      postsByDay[day].push(p);
    }
  }

  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push('<div class="cal-cell cal-empty"></div>');
  for (let day = 1; day <= daysInMonth; day++) {
    const isToday = day === today.getDate() && month === today.getMonth() && year === today.getFullYear();
    const list = postsByDay[day] || [];
    const pad = (n) => String(n).padStart(2, '0');
    const dateKey = `${year}-${pad(month + 1)}-${pad(day)}T19:00`;
    cells.push(`
      <div class="cal-cell ${isToday ? 'cal-today' : ''}">
        <div class="cal-day-head">
          <span class="cal-day-num">${day}</span>
          <button class="cal-add" data-action="new-post-date" data-date="${dateKey}" aria-label="Jadwalkan video tanggal ${day}">+</button>
        </div>
        <div class="cal-items">
          ${list.slice(0, 3).map((p) => {
            const pl = getPlatform(p.platform);
            return `<button class="cal-chip" style="border-left:3px solid ${pl.color}" data-action="play-video" data-id="${esc(p.id)}">${esc(p.title)}</button>`;
          }).join('')}
          ${list.length > 3 ? `<span class="cal-more">+${list.length - 3}</span>` : ''}
        </div>
      </div>
    `);
  }

  return `
    <section class="page-head">
      <div>
        <h1>Kalender Tayang</h1>
        <p class="muted">${esc(monthLabel)}</p>
      </div>
      <div class="btn-group">
        <button class="btn btn-sm btn-ghost" data-action="cal-prev" aria-label="Bulan sebelumnya">&larr;</button>
        <button class="btn btn-sm btn-ghost" data-action="cal-today">Hari Ini</button>
        <button class="btn btn-sm btn-ghost" data-action="cal-next" aria-label="Bulan berikutnya">&rarr;</button>
      </div>
    </section>
    <section class="card cal-wrap">
      <div class="cal-weekdays"><span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span><span>Sab</span><span>Min</span></div>
      <div class="cal-grid">${cells.join('')}</div>
    </section>
  `;
}

export function renderAutomation(state) {
  const { webhookUrl = '', webhookSecret = '' } = state.settings;
  return `
    <section class="page-head">
      <div>
        <h1>Agent &amp; n8n Orchestrator</h1>
        <p class="muted">Terhubung realtime ke workflow 01–04 di folder n8n/</p>
      </div>
      <button class="btn btn-primary" data-action="test-webhook">Test Payload</button>
    </section>

    <div class="grid-2">
      <section class="card">
        <h2>Konektor Webhook Realtime</h2>
        <p class="muted small mb">Tempel Production URL dari node Webhook Ingress (n8n).</p>
        <form id="webhook-form" class="form-stack">
          <label class="field">
            <span>URL Webhook (HTTPS)</span>
            <input type="url" name="webhookUrl" class="input" placeholder="Tempel URL endpoint webhook n8n" value="${esc(webhookUrl)}" />
          </label>
          <label class="field">
            <span>Secret Header (opsional)</span>
            <input type="password" name="webhookSecret" class="input" placeholder="X-SosmedFlow-Secret" value="${esc(webhookSecret)}" />
          </label>
          <div class="btn-row">
            <button type="submit" class="btn btn-primary">Simpan</button>
            <button type="button" class="btn btn-ghost" data-action="preview-payload">Lihat JSON</button>
          </div>
        </form>
      </section>

      <section class="card">
        <h2>Aturan Otomatis</h2>
        <div class="rule-list">
          ${state.rules.map((r) => `
            <div class="rule-item">
              <div>
                <div class="rule-name">${esc(r.name)}</div>
                <p class="muted small">${esc(r.description)}</p>
              </div>
              <label class="switch">
                <input type="checkbox" ${r.enabled ? 'checked' : ''} data-action="toggle-rule" data-id="${esc(r.id)}" />
                <span class="slider"></span>
              </label>
            </div>`).join('')}
        </div>
      </section>
    </div>

    <section class="card">
      <div class="card-head">
        <h2>Template Caption &amp; Hashtag</h2>
        <button class="btn btn-sm btn-ghost" data-action="new-template">+ Template</button>
      </div>
      <div class="tpl-grid">
        ${state.templates.map((t) => {
          const pl = getPlatform(t.platform);
          return `
            <div class="tpl-card">
              <div class="post-top">
                <span class="plat-badge" style="color:${pl.color};background:${pl.bg}">${pl.icon} ${esc(pl.short)}</span>
                <button class="link-btn danger" data-action="delete-template" data-id="${esc(t.id)}">Hapus</button>
              </div>
              <strong>${esc(t.name)}</strong>
              <p class="muted small pre-line">${esc(t.caption)}</p>
              <p class="post-tags">${esc(t.hashtags)}</p>
            </div>`;
        }).join('') || '<p class="muted small">Belum ada template.</p>'}
      </div>
    </section>

    <section class="card">
      <div class="card-head">
        <h2>Log Eksekusi Agent</h2>
        <button class="link-btn" data-action="clear-logs">Bersihkan</button>
      </div>
      <div class="log-list">
        ${state.logs.slice(0, 20).map((l) => `
          <div class="log-item">
            <span class="log-dot log-${esc(l.type)}"></span>
            <div class="log-body">
              <div class="log-title">${esc(l.title)}</div>
              ${l.detail ? `<div class="log-detail">${esc(l.detail)}</div>` : ''}
            </div>
            <span class="log-time">${esc(formatDateTimeID(l.timestamp))}</span>
          </div>`).join('') || '<p class="muted small">Log kosong.</p>'}
      </div>
    </section>
  `;
}

export function renderSettings(state) {
  return `
    <section class="page-head">
      <div>
        <h1>Akun &amp; Pengaturan</h1>
        <p class="muted">Kelola channel sosmed, tema, dan backup JSON</p>
      </div>
      <button class="btn btn-sm btn-ghost" data-action="toggle-theme">Ganti Tema</button>
    </section>

    <div class="grid-2">
      <section class="card">
        <h2>Profil Studio</h2>
        <form id="workspace-form" class="form-stack">
          <label class="field">
            <span>Nama Workspace</span>
            <input type="text" name="workspaceName" class="input" value="${esc(state.settings.workspaceName)}" />
          </label>
          <label class="field">
            <span>Zona Waktu</span>
            <select name="defaultTimezone" class="select">
              <option value="Asia/Jakarta" ${state.settings.defaultTimezone === 'Asia/Jakarta' ? 'selected' : ''}>WIB (Asia/Jakarta)</option>
              <option value="Asia/Makassar" ${state.settings.defaultTimezone === 'Asia/Makassar' ? 'selected' : ''}>WITA (Asia/Makassar)</option>
              <option value="Asia/Jayapura" ${state.settings.defaultTimezone === 'Asia/Jayapura' ? 'selected' : ''}>WIT (Asia/Jayapura)</option>
            </select>
          </label>
          <button type="submit" class="btn btn-primary">Simpan Profil</button>
        </form>
      </section>

      <section class="card">
        <h2>Backup &amp; Pindah Perangkat</h2>
        <p class="muted small mb">Ekspor/impor JSON untuk memindahkan data antrian antara laptop dan HP.</p>
        <div class="btn-stack">
          <button class="btn btn-primary" data-action="export-json">Ekspor Data JSON</button>
          <label class="btn btn-ghost file-btn">
            Impor Data JSON
            <input type="file" id="import-json-input" accept="application/json" hidden />
          </label>
          <button class="btn btn-danger-ghost" data-action="reset-demo">Reset ke Data Demo</button>
        </div>
      </section>

      <section class="card">
        <h2>Sinkronisasi Cloud &amp; Keamanan (Supabase)</h2>
        <p class="muted small mb">Hubungkan database &amp; storage agar hasil render server otomatis tampil di HP &amp; laptop.</p>
        ${(() => {
          const session = getAuthSession();
          if (session) {
            return `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:10px;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.3);margin-bottom:14px;">
                <div>
                  <div style="font-weight:700;font-size:13px;">✓ Terhubung sebagai ${esc(session.user?.email || 'Pemilik Studio')}</div>
                  <div class="muted small">Sesi login aktif (RLS authenticated)</div>
                </div>
                <button type="button" class="btn btn-sm btn-danger-ghost" data-action="supabase-logout">Logout</button>
              </div>
            `;
          }
          return `
            <form id="supabase-login-form" class="form-stack" style="padding:12px;border-radius:10px;background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.28);margin-bottom:14px;">
              <div style="font-weight:700;font-size:13px;">🔒 Login Akun Studio</div>
              <input type="email" name="email" class="input" placeholder="Email akun Supabase" required />
              <input type="password" name="password" class="input" placeholder="Password" required />
              <button type="submit" class="btn btn-sm btn-primary">Masuk ke Studio</button>
            </form>
          `;
        })()}
        <form id="supabase-form" class="form-stack">
          <label class="field">
            <span>Supabase Project URL</span>
            <input type="url" name="supabaseUrl" class="input" placeholder="https://xxxx.supabase.co" value="${esc(state.settings.supabaseUrl || '')}" />
          </label>
          <label class="field">
            <span>Supabase Publishable / Anon Key</span>
            <input type="password" name="supabaseAnonKey" class="input" placeholder="sb_publishable_... atau eyJ..." value="${esc(state.settings.supabaseAnonKey || '')}" />
          </label>
          <div class="btn-group">
            <button type="submit" class="btn btn-primary">Simpan &amp; Sync</button>
            <button type="button" class="btn btn-ghost" data-action="seed-cloud">Upload Data Lokal ke Cloud</button>
          </div>
        </form>
      </section>
    </div>

    <section class="card">
      <div class="card-head"><h2>Channel / Akun Terdaftar</h2></div>
      <div class="channel-list">
        ${state.channels.map((ch) => {
          const pl = getPlatform(ch.platform);
          return `
            <div class="channel-item">
              <span class="plat-icon" style="color:${pl.color};background:${pl.bg}">${pl.icon}</span>
              <div class="mini-item-body">
                <div class="mini-item-title">${esc(ch.name)}</div>
                <div class="mini-item-meta">${esc(ch.handle)} · ${esc(pl.name)}</div>
              </div>
              <label class="switch">
                <input type="checkbox" ${ch.active ? 'checked' : ''} data-action="toggle-channel" data-id="${esc(ch.id)}" />
                <span class="slider"></span>
              </label>
              <button class="btn btn-sm btn-danger-ghost" data-action="delete-channel" data-id="${esc(ch.id)}">Hapus</button>
            </div>`;
        }).join('')}
      </div>

      <form id="channel-form" class="channel-add-form">
        <input type="text" name="name" class="input" placeholder="Nama akun" required />
        <input type="text" name="handle" class="input" placeholder="@handle" required />
        <select name="platform" class="select">
          ${PLATFORM_LIST.map((pl) => `<option value="${pl.id}">${pl.name}</option>`).join('')}
        </select>
        <button type="submit" class="btn btn-primary">+ Tambah</button>
      </form>
    </section>
  `;
}

export function renderPostModalContent(state, post = null) {
  const isEdit = Boolean(post?.id);
  const selectedPlatform = post?.platform || store.getActiveChannel().platform;
  const pl = getPlatform(selectedPlatform);

  return `
    <form id="post-form" class="form-stack">
      <input type="hidden" name="id" value="${esc(post?.id || '')}" />
      <label class="field">
        <span>Judul Video</span>
        <input type="text" name="title" class="input" required placeholder="Contoh: Tips Batching Konten" value="${esc(post?.title || '')}" />
      </label>

      <div class="form-row-2">
        <label class="field">
          <span>Channel</span>
          <select name="channelId" class="select" id="post-channel-select">
            ${state.channels.map((ch) => `<option value="${ch.id}" data-platform="${ch.platform}" ${(post?.channelId || state.settings.activeChannelId) === ch.id ? 'selected' : ''}>${esc(ch.name)} (${esc(ch.handle)})</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span>Platform</span>
          <select name="platform" class="select" id="post-platform-select">
            ${PLATFORM_LIST.map((item) => `<option value="${item.id}" ${selectedPlatform === item.id ? 'selected' : ''}>${item.name}</option>`).join('')}
          </select>
        </label>
      </div>

      <div class="form-row-3">
        <label class="field">
          <span>Format</span>
          <input type="text" name="format" class="input" value="${esc(post?.format || pl.formats[0])}" />
        </label>
        <label class="field">
          <span>Status</span>
          <select name="status" class="select">
            ${STATUS_LIST.map((st) => `<option value="${st.id}" ${(post?.status || 'draft') === st.id ? 'selected' : ''}>${st.label}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span>Permintaan Aksi</span>
          <select name="actionRequest" class="select">
            ${Object.entries(ACTION_REQ_META).map(([k, v]) => `<option value="${k}" ${(post?.actionRequest || 'need_review') === k ? 'selected' : ''}>${v.label}</option>`).join('')}
          </select>
        </label>
      </div>

      <div class="form-row-2">
        <label class="field">
          <span>Jadwal Tayang</span>
          <input type="datetime-local" name="scheduledAt" class="input" value="${esc(post?.scheduledAt || '')}" />
        </label>
        <label class="field">
          <span>Upload Video MP4 Lokal (Preview HP)</span>
          <input type="file" id="post-local-video" accept="video/*" class="input" style="padding:6px 10px;" />
        </label>
      </div>

      ${state.templates.length > 0 ? `
        <div class="template-bar">
          <span class="muted small">Template:</span>
          <select id="apply-template-select" class="select select-sm">
            <option value="">-- Pilih template --</option>
            ${state.templates.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}
          </select>
        </div>` : ''}

      <label class="field">
        <div class="label-row">
          <span>Caption</span>
          <div style="display:flex;align-items:center;gap:8px;">
            <button type="button" class="btn btn-sm btn-ghost" data-action="suggest-caption" id="btn-suggest-caption">✨ Isi AI dari Judul</button>
            <span id="caption-counter" class="muted small">0 / ${pl.maxCaption}</span>
          </div>
        </div>
        <textarea name="caption" id="post-caption-input" class="textarea" rows="3" placeholder="Tulis caption atau hook utama...">${esc(post?.caption || '')}</textarea>
      </label>

      <label class="field">
        <span>Hashtag</span>
        <input type="text" name="hashtags" id="post-hashtags-input" class="input" placeholder="#otomasi #kontenkreator" value="${esc(post?.hashtags || '')}" />
      </label>

      <label class="field">
        <span>URL Video Publik / Drive (opsional)</span>
        <input type="url" name="mediaUrl" class="input" placeholder="Tempel link video MP4 bila ada" value="${esc(post?.mediaUrl || '')}" />
      </label>

      <div class="form-row-2">
        <label class="field">
          <span>Gaya Referensi Konsep</span>
          <select name="referenceStyle" class="select">
            <option value="auto" ${(post?.referenceStyle || 'auto') === 'auto' ? 'selected' : ''}>Otomatis sesuai Channel</option>
            <option value="aishift" ${post?.referenceStyle === 'aishift' ? 'selected' : ''}>Gaya Ai Shift (3D Studio &amp; Skor)</option>
            <option value="tinton" ${post?.referenceStyle === 'tinton' ? 'selected' : ''}>Gaya Tinton (Diagram UI &amp; Komen Keyword)</option>
            <option value="anatomi" ${post?.referenceStyle === 'anatomi' ? 'selected' : ''}>Gaya Anatomi Benda (Storytelling &amp; Safe-Zone)</option>
          </select>
        </label>
        <label class="field">
          <span>Link Video Referensi (opsional)</span>
          <input type="url" name="referenceUrl" class="input" placeholder="Link YouTube Shorts / IG Reels referensi" value="${esc(post?.referenceUrl || '')}" />
        </label>
      </div>

      <label class="field">
        <span>Catatan / Brief Agent (opsional)</span>
        <textarea name="notes" class="textarea" rows="2" placeholder="Catatan produksi atau arahan untuk AI Agent...">${esc(post?.notes || '')}</textarea>
      </label>

      <div class="modal-footer">
        <button type="button" class="btn btn-ghost" data-action="close-modal">Batal</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Simpan' : 'Tambah Video'}</button>
      </div>
    </form>
  `;
}

export function renderLoginModalContent() {
  return `
    <p class="muted small mb">Masuk dengan akun Supabase Studio Anda agar data antrian &amp; media tetap privat.</p>
    <form id="supabase-login-form" class="form-stack">
      <label class="field">
        <span>Email</span>
        <input type="email" name="email" class="input" placeholder="email@domain.com" required />
      </label>
      <label class="field">
        <span>Password</span>
        <input type="password" name="password" class="input" placeholder="Password akun Supabase" required />
      </label>
      <div class="modal-footer">
        <button type="button" class="btn btn-ghost" data-action="close-modal">Batal</button>
        <button type="submit" class="btn btn-primary">Masuk ke Studio</button>
      </div>
    </form>
  `;
}

export function renderTemplateModalContent() {
  return `
    <form id="template-form" class="form-stack">
      <label class="field">
        <span>Nama Template</span>
        <input type="text" name="name" class="input" required placeholder="Misal: Hook Storytelling" />
      </label>
      <label class="field">
        <span>Platform</span>
        <select name="platform" class="select">
          ${PLATFORM_LIST.map((pl) => `<option value="${pl.id}">${pl.name}</option>`).join('')}
        </select>
      </label>
      <label class="field">
        <span>Isi Caption</span>
        <textarea name="caption" class="textarea" rows="4" required></textarea>
      </label>
      <label class="field">
        <span>Hashtag</span>
        <input type="text" name="hashtags" class="input" placeholder="#storytelling #konten" />
      </label>
      <div class="modal-footer">
        <button type="button" class="btn btn-ghost" data-action="close-modal">Batal</button>
        <button type="submit" class="btn btn-primary">Simpan</button>
      </div>
    </form>
  `;
}
