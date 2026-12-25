/**
 * Entry point SosmedFlow Studio:
 * - Hash routing: #/dashboard, #/grid, #/calendar, #/automation, #/settings
 * - Fullscreen Vertical Video Player (ala TikTok) dengan tap play/pause, prev/next & aksi per video
 * - Upload MP4 lokal untuk preview instan di HP/browser
 */
import { store } from './store.js';
import { getPlatform } from './platforms.js';
import {
  isSupabaseConfigured,
  isAuthenticated,
  signInWithPassword,
  signOut,
  fetchCloudState,
  upsertCloudPost,
  deleteCloudPost,
  upsertCloudChannel,
  deleteCloudChannel,
  uploadCloudMedia
} from './supabase.js';
import {
  buildWebhookPayload,
  copyToClipboard,
  dispatchWebhook,
  formatFullCaption,
  getDueScheduledPosts,
  triggerPostWebhook
} from './automation.js';
import {
  esc,
  renderAutomation,
  renderCalendar,
  renderDashboard,
  renderFullscreenPlayer,
  renderLoginModalContent,
  renderPostModalContent,
  renderSettings,
  renderTemplateModalContent,
  renderVideoActionSheet,
  renderVideoGrid
} from './ui.js';

const appEl = document.getElementById('app-view');
const modalBackdrop = document.getElementById('modal-backdrop');
const modalTitle = document.getElementById('modal-title');
const modalBody = document.getElementById('modal-body');
const playerOverlay = document.getElementById('player-overlay');
const toastContainer = document.getElementById('toast-container');
const installBtn = document.getElementById('btn-install-pwa');
const headerAvatarBtn = document.getElementById('header-avatar-btn');
const notifDot = document.getElementById('notif-dot');

const uiState = {
  route: 'dashboard',
  gridTab: 'all',
  calendarDate: new Date(),
  activePlayerId: null,
  playerPlaying: true,
  mockProgress: 0,
  mockTimer: null,
  deferredPrompt: null
};

function showToast(message, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = message;
  toastContainer.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 220);
  }, 2800);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme === 'light' ? 'light' : 'dark');
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', theme === 'light' ? '#ffffff' : '#0f0f0f');
}

let lastModalTrigger = null;
let lastPlayerTrigger = null;

function openModal(title, html) {
  lastModalTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  modalTitle.textContent = title;
  modalBody.innerHTML = html;
  modalBackdrop.classList.add('open');
  modalBackdrop.setAttribute('aria-hidden', 'false');
  const firstFocus = modalBackdrop.querySelector('input, select, textarea, button');
  if (firstFocus) firstFocus.focus();
}

function closeModal() {
  modalBackdrop.classList.remove('open');
  modalBackdrop.setAttribute('aria-hidden', 'true');
  modalBody.innerHTML = '';
  if (lastModalTrigger && document.contains(lastModalTrigger)) {
    lastModalTrigger.focus();
  }
  lastModalTrigger = null;
}

function stopMockTimer() {
  if (uiState.mockTimer) {
    clearInterval(uiState.mockTimer);
    uiState.mockTimer = null;
  }
}

function startPlayerProgress() {
  stopMockTimer();
  const bar = document.getElementById('player-progress-bar');
  const video = document.getElementById('fs-video');

  if (video) {
    video.addEventListener('timeupdate', () => {
      if (video.duration && bar) {
        bar.style.width = `${(video.currentTime / video.duration) * 100}%`;
      }
    });
    return;
  }

  uiState.mockProgress = 0;
  uiState.mockTimer = setInterval(() => {
    if (!uiState.playerPlaying) return;
    uiState.mockProgress = (uiState.mockProgress + 1.2) % 100;
    if (bar) bar.style.width = `${uiState.mockProgress}%`;
  }, 150);
}

function openPlayer(postId) {
  const idx = store.state.posts.findIndex((p) => p.id === postId);
  if (idx < 0) return;
  if (!uiState.activePlayerId && document.activeElement instanceof HTMLElement) {
    lastPlayerTrigger = document.activeElement;
  }
  closeModal();
  uiState.activePlayerId = postId;
  uiState.playerPlaying = true;

  const post = store.state.posts[idx];
  playerOverlay.innerHTML = renderFullscreenPlayer(store.state, post, idx, store.state.posts.length);
  playerOverlay.classList.add('open');
  playerOverlay.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll');
  startPlayerProgress();

  const closeBtn = playerOverlay.querySelector('.player-close-btn');
  if (closeBtn) closeBtn.focus();

  // Coba play dengan suara; jika diblokir browser HP, fallback muted lalu tampilkan petunjuk
  const vid = document.getElementById('fs-video');
  const voAudio = document.getElementById('fs-vo-audio');
  if (vid) {
    vid.muted = false;
    vid.play().catch(() => {
      vid.muted = true;
      updateMuteButtonUI(true);
      vid.play().catch(() => {});
      showToast('Suara dibisukan browser — tap ikon 🔇 untuk menyalakan', 'info');
    });
  }
  if (voAudio) {
    voAudio.muted = false;
    voAudio.play().catch(() => {});
  }
}

function updateMuteButtonUI(muted) {
  const icon = document.getElementById('player-mute-icon');
  const label = document.getElementById('player-mute-label');
  if (icon) icon.textContent = muted ? '🔇' : '🔊';
  if (label) label.textContent = muted ? 'Bisukan' : 'Suara';
}

function togglePlayerMute() {
  const vid = document.getElementById('fs-video');
  const voAudio = document.getElementById('fs-vo-audio');
  const currentMuted = vid ? vid.muted : voAudio ? voAudio.muted : false;
  const nextMuted = !currentMuted;
  if (vid) {
    vid.muted = nextMuted;
    if (!nextMuted && vid.paused) vid.play().catch(() => {});
  }
  if (voAudio) {
    voAudio.muted = nextMuted;
    if (!nextMuted && voAudio.paused) voAudio.play().catch(() => {});
  }
  updateMuteButtonUI(nextMuted);
}

function closePlayer() {
  stopMockTimer();
  const vid = document.getElementById('fs-video');
  if (vid) vid.pause();
  const voAudio = document.getElementById('fs-vo-audio');
  if (voAudio) voAudio.pause();
  uiState.activePlayerId = null;
  playerOverlay.classList.remove('open');
  playerOverlay.setAttribute('aria-hidden', 'true');
  playerOverlay.innerHTML = '';
  document.body.classList.remove('no-scroll');
  if (lastPlayerTrigger && document.contains(lastPlayerTrigger)) {
    lastPlayerTrigger.focus();
  }
  lastPlayerTrigger = null;
}

function stepPlayer(delta) {
  if (!uiState.activePlayerId || store.state.posts.length === 0) return;
  const idx = store.state.posts.findIndex((p) => p.id === uiState.activePlayerId);
  if (idx < 0) return;
  const nextIdx = (idx + delta + store.state.posts.length) % store.state.posts.length;
  openPlayer(store.state.posts[nextIdx].id);
}

function togglePlayerPlay() {
  if (uiState.justSwiped) return;
  uiState.playerPlaying = !uiState.playerPlaying;
  const indicator = document.getElementById('player-pause-indicator');
  const video = document.getElementById('fs-video');
  const voAudio = document.getElementById('fs-vo-audio');
  const mockBg = document.getElementById('fs-mock-bg');

  if (video) {
    if (uiState.playerPlaying) video.play().catch(() => {});
    else video.pause();
  }
  if (voAudio) {
    if (uiState.playerPlaying) voAudio.play().catch(() => {});
    else voAudio.pause();
  }
  if (mockBg) mockBg.classList.toggle('playing', uiState.playerPlaying);
  if (indicator) indicator.classList.toggle('visible', !uiState.playerPlaying);
}

function updateHeaderMeta() {
  const ch = store.getActiveChannel();
  if (headerAvatarBtn) {
    headerAvatarBtn.textContent = (ch?.name || 'S').charAt(0).toUpperCase();
  }
  if (notifDot) {
    const dueRule = store.state.rules.find((r) => r.id === 'rule_due_reminder');
    const due = dueRule?.enabled ? getDueScheduledPosts().length : 0;
    const needAct = store.state.posts.some((p) => p.actionRequest === 'need_review' || p.actionRequest === 'revision');
    notifDot.hidden = !(due > 0 || needAct);
  }
}

function updateCaptionCounter() {
  const captionEl = document.getElementById('post-caption-input');
  const platformEl = document.getElementById('post-platform-select');
  const counterEl = document.getElementById('caption-counter');
  if (!captionEl || !platformEl || !counterEl) return;

  const pl = getPlatform(platformEl.value);
  const len = captionEl.value.length;
  counterEl.textContent = `${len} / ${pl.maxCaption}`;
  counterEl.style.color = len > pl.maxCaption ? 'var(--danger)' : 'var(--muted)';
}

function setRoute(route) {
  const valid = ['dashboard', 'grid', 'calendar', 'automation', 'settings'];
  uiState.route = valid.includes(route) ? route : 'dashboard';
  if (window.location.hash !== `#/${uiState.route}`) {
    window.location.hash = `#/${uiState.route}`;
  }
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function updateNavActive() {
  document.querySelectorAll('[data-nav]').forEach((el) => {
    if (el.classList.contains('nav-link') || el.classList.contains('bnav-item')) {
      el.classList.toggle('active', el.getAttribute('data-nav') === uiState.route);
    }
  });
}

function render() {
  updateNavActive();
  updateHeaderMeta();
  const state = store.state;

  switch (uiState.route) {
    case 'grid':
      appEl.innerHTML = renderVideoGrid(state, uiState.gridTab);
      break;
    case 'calendar':
      appEl.innerHTML = renderCalendar(state, uiState.calendarDate);
      break;
    case 'automation':
      appEl.innerHTML = renderAutomation(state);
      break;
    case 'settings':
      appEl.innerHTML = renderSettings(state);
      break;
    default:
      appEl.innerHTML = renderDashboard(state);
      break;
  }

  // Perbarui overlay player bila sedang terbuka dan status berubah
  if (uiState.activePlayerId) {
    const idx = state.posts.findIndex((p) => p.id === uiState.activePlayerId);
    if (idx < 0) closePlayer();
  }
}

function downloadJSON() {
  const blob = new Blob([store.exportJSON()], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sosmedflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Backup JSON berhasil diunduh', 'ok');
}

async function withBusyButton(btn, fn) {
  if (!btn || btn.disabled) return;
  const prevText = btn.textContent;
  btn.disabled = true;
  btn.setAttribute('aria-busy', 'true');
  try {
    await fn();
  } finally {
    if (document.contains(btn)) {
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
      if (btn.textContent !== prevText && prevText) btn.textContent = prevText;
    }
  }
}

async function syncFromCloud(silent = false) {
  if (!isSupabaseConfigured()) return;
  const res = await fetchCloudState();
  if (!res.ok) {
    if (!silent) {
      showToast(res.message, res.authRequired ? 'warn' : 'error');
      if (res.authRequired) openModal('Login Akun Studio', renderLoginModalContent());
    }
    return;
  }
  if (res.channels.length > 0 || res.posts.length > 0) {
    store.applyCloudState(res.channels, res.posts);
  }
  if (!silent) showToast(`Sinkronisasi Supabase selesai (${res.posts.length} video)`, 'ok');
}

function refreshPlayerIfOpen(id) {
  if (uiState.activePlayerId === id) {
    openPlayer(id);
  }
}

function bindGlobalEvents() {
  document.addEventListener('click', async (e) => {
    const actionEl = e.target.closest('[data-action]');
    const navTarget = e.target.closest('[data-nav]');

    // Prioritaskan tombol aksi di dalam kartu (misal tombol ⋮ agar tidak memicu play-video)
    if (actionEl) {
      e.stopPropagation();
      const action = actionEl.getAttribute('data-action');
      const id = actionEl.getAttribute('data-id');

      switch (action) {
        case 'play-video':
          openPlayer(id);
          return;
        case 'close-player':
          closePlayer();
          return;
        case 'player-toggle-play':
          togglePlayerPlay();
          return;
        case 'player-toggle-mute':
          togglePlayerMute();
          return;
        case 'player-prev':
          stepPlayer(-1);
          return;
        case 'player-next':
          stepPlayer(1);
          return;
        case 'grid-tab':
          uiState.gridTab = actionEl.getAttribute('data-tab') || 'all';
          render();
          return;
        case 'video-actions': {
          const post = store.state.posts.find((p) => p.id === id);
          if (!post) return;
          openModal('Permintaan Aksi Video', renderVideoActionSheet(post));
          return;
        }
        case 'req-ai': {
          const post = store.setPostAction(id, { actionRequest: 'optimize_ai' }, 'Meminta optimasi AI Orchestrator');
          if (!post) return;
          upsertCloudPost(post).catch(() => {});
          closeModal();
          showToast('Permintaan AI dicatat. Mengirim ke n8n...', 'info');
          const res = await triggerPostWebhook(post, 'agent.optimize_request', 'action_req_ai');
          showToast(res.message, res.ok ? 'ok' : 'warn');
          refreshPlayerIfOpen(id);
          return;
        }
        case 'req-vo': {
          const post = store.state.posts.find((p) => p.id === id);
          if (!post) return;
          await withBusyButton(actionEl, async () => {
            showToast('Membuat Voice Over via Gemini TTS di n8n...', 'info');
            const res = await triggerPostWebhook(post, 'agent.generate_vo', 'vo_generator');
            showToast(res.message, res.ok ? 'ok' : res.simulated ? 'warn' : 'error');
            const audioUrl = res.responseData?.result?.voAudioDataUrl || res.responseData?.dataUrl || '';
            if (audioUrl && audioUrl.startsWith('data:audio/')) {
              store.setLocalVo(post.id, audioUrl);
              openModal(
                'Hasil Voice Over (Gemini TTS)',
                `<p class="muted small mb">${esc(post.title)}</p>
                 <audio controls autoplay style="width:100%;margin-bottom:12px;" src="${esc(audioUrl)}"></audio>
                 <div class="modal-footer">
                   <a class="btn btn-primary" href="${esc(audioUrl)}" download="vo-${esc(post.id)}.wav">Unduh WAV</a>
                   <button class="btn btn-ghost" data-action="close-modal">Tutup</button>
                 </div>`
              );
            } else if (res.ok) {
              await syncFromCloud(true);
            }
          });
          return;
        }
        case 'req-approve-render': {
          const updated = store.setPostAction(
            id,
            { status: 'review', actionRequest: 'approved_render' },
            'Skrip disetujui -> masuk antrean render VO + MP4'
          );
          if (!updated) return;
          upsertCloudPost(updated).catch(() => {});
          closeModal();
          refreshPlayerIfOpen(id);
          if (store.state.settings.webhookUrl) {
            showToast('Skrip disetujui! Memicu render VO + MP4 di n8n...', 'info');
            const res = await triggerPostWebhook(updated, 'agent.render_approved', 'approve_render');
            showToast(res.message, res.ok ? 'ok' : 'warn');
          } else {
            showToast('Skrip disetujui & masuk antrean render (07)!', 'ok');
          }
          return;
        }
        case 'req-approve': {
          const updated = store.setPostAction(id, { status: 'scheduled', actionRequest: 'ready_publish' }, 'Video disetujui & dijadwalkan');
          if (updated) upsertCloudPost(updated).catch(() => {});
          closeModal();
          showToast('Video disetujui & masuk jadwal tayang', 'ok');
          refreshPlayerIfOpen(id);
          return;
        }
        case 'open-login':
          openModal('Login Akun Studio', renderLoginModalContent());
          return;
        case 'supabase-logout':
          signOut();
          render();
          showToast('Berhasil logout dari Akun Studio', 'info');
          return;
        case 'req-revision': {
          const updated = store.setPostAction(id, { status: 'review', actionRequest: 'revision' }, 'Video ditandai perlu revisi');
          if (updated) upsertCloudPost(updated).catch(() => {});
          closeModal();
          showToast('Ditandai perlu revisi', 'warn');
          refreshPlayerIfOpen(id);
          return;
        }
        case 'req-publish': {
          const updated = store.setPostAction(id, { status: 'published', actionRequest: 'none' }, 'Video ditandai sudah terpublikasi');
          if (updated) upsertCloudPost(updated).catch(() => {});
          closeModal();
          showToast('Status diubah ke Terpublikasi', 'ok');
          refreshPlayerIfOpen(id);
          return;
        }
        case 'toggle-theme': {
          const next = store.state.settings.theme === 'light' ? 'dark' : 'light';
          store.updateSettings({ theme: next });
          applyTheme(next);
          return;
        }
        case 'new-post':
          openModal('Buat / Upload Video', renderPostModalContent(store.state));
          updateCaptionCounter();
          return;
        case 'suggest-caption': {
          const form = document.getElementById('post-form');
          if (!form) return;
          const fd = new FormData(form);
          const title = String(fd.get('title') || '').trim();
          if (!title) {
            showToast('Isi Judul Video terlebih dahulu.', 'warn');
            form.querySelector('input[name="title"]')?.focus();
            return;
          }
          await withBusyButton(actionEl, async () => {
            showToast('Meminta rekomendasi caption & hashtag ke n8n AI...', 'info');
            const draftPost = {
              id: String(fd.get('id') || 'draft_suggest'),
              title,
              channelId: String(fd.get('channelId') || store.state.settings.activeChannelId),
              platform: String(fd.get('platform') || 'tiktok'),
              format: String(fd.get('format') || 'Video 9:16'),
              status: String(fd.get('status') || 'draft'),
              scheduledAt: String(fd.get('scheduledAt') || ''),
              caption: String(fd.get('caption') || ''),
              hashtags: String(fd.get('hashtags') || ''),
              referenceStyle: String(fd.get('referenceStyle') || 'auto'),
              referenceUrl: String(fd.get('referenceUrl') || ''),
              notes: String(fd.get('notes') || '')
            };
            const payload = buildWebhookPayload(draftPost, 'agent.optimize_request', 'form_suggest_caption');
            const res = await dispatchWebhook(payload);
            if (!res.ok) {
              showToast(res.message, res.simulated ? 'warn' : 'error');
              return;
            }
            const ai = res.responseData?.result || {};
            const capEl = document.getElementById('post-caption-input');
            const tagEl = document.getElementById('post-hashtags-input');
            if (capEl && (ai.optimizedCaption || ai.summary)) {
              capEl.value = ai.optimizedCaption || ai.summary;
            }
            if (tagEl && ai.optimizedHashtags) {
              tagEl.value = ai.optimizedHashtags;
            }
            updateCaptionCounter();
            showToast('Caption & hashtag diisi oleh AI!', 'ok');
          });
          return;
        }
        case 'new-post-date': {
          const d = actionEl.getAttribute('data-date') || '';
          openModal('Jadwalkan Video', renderPostModalContent(store.state, { scheduledAt: d, status: 'scheduled' }));
          updateCaptionCounter();
          return;
        }
        case 'edit-post': {
          const post = store.state.posts.find((p) => p.id === id);
          if (!post) return;
          openModal('Edit Video', renderPostModalContent(store.state, post));
          updateCaptionCounter();
          return;
        }
        case 'delete-post':
          if (!confirm('Hapus video ini dari studio?')) return;
          if (uiState.activePlayerId === id) closePlayer();
          store.deletePost(id);
          deleteCloudPost(id).catch(() => {});
          closeModal();
          showToast('Video dihapus', 'warn');
          return;
        case 'sync-cloud':
          await withBusyButton(actionEl, async () => {
            await syncFromCloud(false);
          });
          return;
        case 'seed-cloud':
          if (!isSupabaseConfigured()) {
            showToast('Isi Supabase URL & Anon Key terlebih dahulu.', 'warn');
            return;
          }
          await withBusyButton(actionEl, async () => {
            for (const ch of store.state.channels) await upsertCloudChannel(ch);
            for (const p of store.state.posts) await upsertCloudPost(p);
            showToast(`Berhasil unggah ${store.state.posts.length} video ke Supabase!`, 'ok');
          });
          return;
        case 'copy-post': {
          const post = store.state.posts.find((p) => p.id === id);
          if (!post) return;
          await copyToClipboard(formatFullCaption(post));
          showToast('Caption & hashtag disalin!', 'ok');
          return;
        }
        case 'send-webhook': {
          const post = store.state.posts.find((p) => p.id === id);
          if (!post) return;
          await withBusyButton(actionEl, async () => {
            showToast('Mengirim ke n8n Orchestrator...');
            const res = await triggerPostWebhook(post, 'post.manual_dispatch', 'manual');
            showToast(res.message, res.ok ? 'ok' : res.simulated ? 'warn' : 'error');
          });
          return;
        }
        case 'test-webhook': {
          await withBusyButton(actionEl, async () => {
            const sample = store.state.posts[0];
            const res = await triggerPostWebhook(sample, 'webhook.test', 'test_button');
            showToast(res.message, res.ok ? 'ok' : res.simulated ? 'warn' : 'error');
            openModal(
              'Hasil Test Payload JSON',
              `<pre class="code-box">${esc(JSON.stringify(res.payload, null, 2))}</pre>
               <div class="modal-footer"><button class="btn btn-primary" data-action="close-modal">Tutup</button></div>`
            );
          });
          return;
        }
        case 'preview-payload': {
          const payload = buildWebhookPayload(store.state.posts[0], 'post.scheduled', 'preview');
          modalBody.dataset.payload = JSON.stringify(payload, null, 2);
          openModal(
            'Struktur Payload JSON',
            `<pre class="code-box">${esc(modalBody.dataset.payload)}</pre>
             <div class="modal-footer">
               <button class="btn btn-ghost" data-action="copy-payload">Salin JSON</button>
               <button class="btn btn-primary" data-action="close-modal">Tutup</button>
             </div>`
          );
          return;
        }
        case 'copy-payload':
          await copyToClipboard(modalBody.dataset.payload || '{}');
          showToast('JSON disalin', 'ok');
          return;
        case 'new-template':
          openModal('Tambah Template Caption', renderTemplateModalContent());
          return;
        case 'delete-template':
          store.deleteTemplate(id);
          return;
        case 'delete-channel':
          if (store.state.channels.length <= 1) {
            showToast('Minimal harus ada 1 channel', 'warn');
            return;
          }
          store.deleteChannel(id);
          deleteCloudChannel(id).catch(() => {});
          return;
        case 'clear-logs':
          store.clearLogs();
          return;
        case 'export-json':
          downloadJSON();
          return;
        case 'reset-demo':
          if (!confirm('Reset semua data ke contoh awal?')) return;
          store.resetDemo();
          applyTheme(store.state.settings.theme);
          showToast('Data demo dikembalikan', 'ok');
          return;
        case 'cal-prev':
          uiState.calendarDate = new Date(uiState.calendarDate.getFullYear(), uiState.calendarDate.getMonth() - 1, 1);
          render();
          return;
        case 'cal-next':
          uiState.calendarDate = new Date(uiState.calendarDate.getFullYear(), uiState.calendarDate.getMonth() + 1, 1);
          render();
          return;
        case 'cal-today':
          uiState.calendarDate = new Date();
          render();
          return;
        case 'close-modal':
          closeModal();
          return;
      }
    }

    if (navTarget) {
      e.preventDefault();
      if (uiState.activePlayerId) closePlayer();
      setRoute(navTarget.getAttribute('data-nav'));
    }
  });

  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeModal();
  });

  document.addEventListener('change', (e) => {
    const el = e.target;
    const action = el.getAttribute?.('data-action');
    if (action === 'toggle-rule') { store.toggleRule(el.getAttribute('data-id')); return; }
    if (action === 'toggle-channel') {
      const ch = store.toggleChannel(el.getAttribute('data-id'));
      if (ch) upsertCloudChannel(ch).catch(() => {});
      return;
    }

    if (el.id === 'channel-switcher') {
      store.updateSettings({ activeChannelId: el.value });
      showToast(`Beralih ke ${store.getActiveChannel().name}`);
    } else if (el.id === 'post-channel-select') {
      const plat = el.options[el.selectedIndex]?.getAttribute('data-platform');
      const platSelect = document.getElementById('post-platform-select');
      if (plat && platSelect) { platSelect.value = plat; updateCaptionCounter(); }
    } else if (el.id === 'post-platform-select') {
      updateCaptionCounter();
    } else if (el.id === 'apply-template-select' && el.value) {
      const tpl = store.state.templates.find((t) => t.id === el.value);
      if (tpl) {
        document.getElementById('post-caption-input').value = tpl.caption;
        document.getElementById('post-hashtags-input').value = tpl.hashtags;
        updateCaptionCounter();
      }
      el.value = '';
    } else if (el.id === 'import-json-input' && el.files?.[0]) {
      el.files[0].text().then((txt) => {
        try {
          store.importJSON(txt);
          applyTheme(store.state.settings.theme);
          showToast('Backup JSON berhasil diimpor', 'ok');
        } catch {
          showToast('File JSON tidak valid', 'error');
        }
      });
    }
  });

  document.addEventListener('input', (e) => {
    if (e.target.id === 'post-caption-input') updateCaptionCounter();
  });

  document.addEventListener('submit', async (e) => {
    const form = e.target;
    const formId = form?.getAttribute?.('id');
    if (formId === 'post-form') {
      e.preventDefault();
      const fd = new FormData(form);
      const data = Object.fromEntries(fd.entries());
      const fileInput = document.getElementById('post-local-video');
      const localFile = fileInput?.files?.[0] || null;

      const { post, prevStatus } = store.upsertPost(data);
      if (localFile) {
        const blobUrl = URL.createObjectURL(localFile);
        store.setLocalVideo(post.id, blobUrl, localFile.size);
        if (isSupabaseConfigured()) {
          showToast('Mengunggah video ke Supabase Storage...', 'info');
          const up = await uploadCloudMedia(localFile, post.id);
          if (up.ok && up.publicUrl) {
            store.setPostAction(post.id, { mediaUrl: up.publicUrl }, 'Video terunggah ke Cloud Storage');
            showToast('Video tersimpan di Cloud & siap diputar di HP/laptop!', 'ok');
          } else {
            showToast(up.message || 'Upload cloud gagal; preview sesi aktif.', 'warn');
          }
        } else {
          showToast('Video lokal siap diputar (hanya tersimpan selama sesi aktif).', 'ok');
        }
      } else {
        showToast('Video disimpan', 'ok');
      }
      upsertCloudPost(store.state.posts.find((p) => p.id === post.id) || post).catch(() => {});

      closeModal();
      refreshPlayerIfOpen(post.id);

      const autoRule = store.state.rules.find((r) => r.id === 'rule_ready_webhook');
      if (autoRule?.enabled && post.status === 'scheduled' && prevStatus !== 'scheduled' && store.state.settings.webhookUrl) {
        const res = await triggerPostWebhook(post, 'post.scheduled', autoRule.name);
        showToast(res.message, res.ok ? 'ok' : 'warn');
      }
    } else if (formId === 'webhook-form') {
      e.preventDefault();
      const fd = new FormData(form);
      store.updateSettings({
        webhookUrl: String(fd.get('webhookUrl') || '').trim(),
        webhookSecret: String(fd.get('webhookSecret') || '').trim()
      });
      showToast('Endpoint webhook disimpan', 'ok');
    } else if (formId === 'supabase-login-form') {
      e.preventDefault();
      const fd = new FormData(form);
      const email = String(fd.get('email') || '').trim();
      const password = String(fd.get('password') || '');
      const res = await signInWithPassword(email, password);
      if (!res.ok) {
        showToast(res.message || 'Login gagal', 'error');
        return;
      }
      closeModal();
      showToast('Login berhasil! Menyinkronkan data Cloud...', 'ok');
      await syncFromCloud(false);
      render();
    } else if (formId === 'supabase-form') {
      e.preventDefault();
      const fd = new FormData(form);
      store.updateSettings({
        supabaseUrl: String(fd.get('supabaseUrl') || '').trim().replace(/\/+$/, ''),
        supabaseAnonKey: String(fd.get('supabaseAnonKey') || '').trim()
      });
      await syncFromCloud(false);
    } else if (formId === 'workspace-form') {
      e.preventDefault();
      const fd = new FormData(form);
      store.updateSettings({
        workspaceName: String(fd.get('workspaceName') || '').trim() || 'Studio Konten',
        defaultTimezone: String(fd.get('defaultTimezone') || 'Asia/Jakarta')
      });
      showToast('Profil studio disimpan', 'ok');
    } else if (formId === 'channel-form') {
      e.preventDefault();
      const fd = new FormData(form);
      const newCh = store.addChannel({
        name: String(fd.get('name') || ''),
        handle: String(fd.get('handle') || ''),
        platform: String(fd.get('platform') || 'instagram')
      });
      if (newCh) upsertCloudChannel(newCh).catch(() => {});
      form.reset();
      showToast('Channel ditambahkan', 'ok');
    } else if (formId === 'template-form') {
      e.preventDefault();
      const fd = new FormData(form);
      store.addTemplate({
        name: String(fd.get('name') || ''),
        platform: String(fd.get('platform') || 'instagram'),
        caption: String(fd.get('caption') || ''),
        hashtags: String(fd.get('hashtags') || '')
      });
      closeModal();
      showToast('Template disimpan', 'ok');
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (modalBackdrop.classList.contains('open')) closeModal();
      else if (uiState.activePlayerId) closePlayer();
    } else if (uiState.activePlayerId && e.key === 'ArrowDown') {
      stepPlayer(1);
    } else if (uiState.activePlayerId && e.key === 'ArrowUp') {
      stepPlayer(-1);
    } else if ((e.key === 'Enter' || e.key === ' ') && e.target instanceof HTMLElement) {
      const interactive = e.target.closest('[role="button"][data-action]');
      if (interactive && interactive === e.target) {
        e.preventDefault();
        interactive.click();
      }
    }
  });

  // Gesture swipe atas/bawah di Fullscreen Video Player (gaya TikTok di HP)
  let touchStartY = 0;
  let touchDeltaY = 0;
  let isSwiping = false;
  const SWIPE_THRESHOLD = 60;

  playerOverlay.addEventListener(
    'touchstart',
    (e) => {
      if (!uiState.activePlayerId || e.touches.length !== 1) return;
      if (e.target.closest('button, a, input, select, textarea')) return;
      touchStartY = e.touches[0].clientY;
      touchDeltaY = 0;
      isSwiping = true;
      const stage = playerOverlay.querySelector('.player-stage');
      if (stage) stage.style.transition = 'none';
    },
    { passive: true }
  );

  playerOverlay.addEventListener(
    'touchmove',
    (e) => {
      if (!isSwiping || !uiState.activePlayerId || e.touches.length !== 1) return;
      touchDeltaY = e.touches[0].clientY - touchStartY;
      const stage = playerOverlay.querySelector('.player-stage');
      if (stage && Math.abs(touchDeltaY) > 8) {
        e.preventDefault();
        stage.style.transform = `translateY(${touchDeltaY * 0.45}px)`;
        stage.style.opacity = `${Math.max(0.65, 1 - Math.abs(touchDeltaY) / 600)}`;
      }
    },
    { passive: false }
  );

  playerOverlay.addEventListener(
    'touchend',
    () => {
      if (!isSwiping) return;
      isSwiping = false;
      const stage = playerOverlay.querySelector('.player-stage');
      const delta = touchDeltaY;
      touchDeltaY = 0;

      if (Math.abs(delta) >= SWIPE_THRESHOLD) {
        uiState.justSwiped = true;
        setTimeout(() => { uiState.justSwiped = false; }, 160);
        if (stage) {
          stage.style.transition = 'transform 0.16s ease-out, opacity 0.16s ease-out';
          stage.style.transform = `translateY(${delta < 0 ? '-120px' : '120px'})`;
          stage.style.opacity = '0.25';
        }
        setTimeout(() => {
          stepPlayer(delta < 0 ? 1 : -1);
        }, 120);
      } else if (stage) {
        stage.style.transition = 'transform 0.18s ease-out, opacity 0.18s ease-out';
        stage.style.transform = 'translateY(0)';
        stage.style.opacity = '1';
      }
    },
    { passive: true }
  );

  window.addEventListener('hashchange', () => {
    const clean = window.location.hash.replace(/^#\/?/, '') || 'dashboard';
    uiState.route = clean;
    render();
  });

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    uiState.deferredPrompt = e;
    if (installBtn) installBtn.hidden = false;
  });

  installBtn?.addEventListener('click', async () => {
    if (!uiState.deferredPrompt) return;
    uiState.deferredPrompt.prompt();
    await uiState.deferredPrompt.userChoice;
    uiState.deferredPrompt = null;
    installBtn.hidden = true;
  });
}

function registerSW() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

function init() {
  applyTheme(store.state.settings.theme);
  store.subscribe(() => render());
  bindGlobalEvents();
  registerSW();
  const initialRoute = window.location.hash.replace(/^#\/?/, '') || 'dashboard';
  setRoute(initialRoute);
  syncFromCloud(true);
}

init();
