/**
 * State management ringan berbasis localStorage (SosmedFlow Studio)
 * Mendukung profil channel, grid render video, metrik, & permintaan aksi per video.
 */

const STORAGE_KEY = 'sosmedflow_studio_v2';

export const COVER_STYLES = [
  'linear-gradient(155deg, #0f172a 0%, #0e7490 55%, #0284c7 100%)',
  'linear-gradient(155deg, #1e1b4b 0%, #7c3aed 55%, #db2777 100%)',
  'linear-gradient(155deg, #052e16 0%, #15803d 55%, #65a30d 100%)',
  'linear-gradient(155deg, #27272a 0%, #b45309 55%, #ea580c 100%)',
  'linear-gradient(155deg, #0c4a6e 0%, #1d4ed8 55%, #4338ca 100%)',
  'linear-gradient(155deg, #3b0764 0%, #9d174d 55%, #e11d48 100%)'
];

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function toLocalDatetimeInput(offsetHours = 2) {
  const d = new Date(Date.now() + offsetHours * 3600 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function createSeedState() {
  const now = new Date().toISOString();
  return {
    version: 2,
    settings: {
      theme: 'dark',
      webhookUrl: '',
      webhookSecret: '',
      supabaseUrl: 'https://hueqdglidmzehyqfjyjo.supabase.co',
      supabaseAnonKey: 'sb_publishable_VVJKIpezjizMClAGBEjS7g_xOb1HWOL',
      defaultTimezone: 'Asia/Jakarta',
      workspaceName: 'Studio Konten Saya',
      activeChannelId: 'ch_tt'
    },
    channels: [
      { id: 'ch_tt', name: 'wae', handle: '@wae_ku', bio: 'Ngide dulu, bikin kemudian · AI • Apps • Automation', platform: 'tiktok', active: true, followers: 1240, following: 18 },
      { id: 'ch_yt', name: 'Sisi Teduh', handle: '@sisiteduh', bio: 'Cerita metafora & refleksi hidup untuk teman istirahat.', platform: 'youtube', active: true, followers: 857, following: 12 },
      { id: 'ch_ig', name: 'Ngonten AI', handle: '@ngonten.ai', bio: 'Reels eksperimen AI, automation, dan tools kreator.', platform: 'instagram', active: true, followers: 430, following: 24 }
    ],
    posts: [
      {
        id: 'post_1',
        title: 'Ngide Malam: Otomasi Konten dari HP ke n8n',
        channelId: 'ch_tt',
        platform: 'tiktok',
        format: 'Video 9:16',
        duration: '0:42',
        sizeLabel: '3,6 MB',
        views: 246,
        likes: 18,
        comments: 3,
        coverStyle: COVER_STYLES[0],
        caption: 'Mulai dari satu ide ringan di HP, lempar ke orchestrator n8n, langsung siap review sebelum tayang.',
        hashtags: '#otomasi #ai #n8n #kontenkreator',
        mediaUrl: '',
        scheduledAt: toLocalDatetimeInput(4),
        status: 'draft',
        actionRequest: 'optimize_ai',
        webhookSentAt: null,
        notes: 'Minta AI buatkan hook 3 detik yang lebih kuat.',
        createdAt: now,
        updatedAt: now
      },
      {
        id: 'post_2',
        title: 'Portal Petugas & Dashboard Monitoring Ringan',
        channelId: 'ch_tt',
        platform: 'tiktok',
        format: 'Reels 9:16',
        duration: '0:58',
        sizeLabel: '6,2 MB',
        views: 419,
        likes: 34,
        comments: 5,
        coverStyle: COVER_STYLES[4],
        caption: 'Bikin aplikasi kerja yang ringan dibuka dari HP tanpa install berat. Ide → Produk → Nyata.',
        hashtags: '#webapp #pwa #developerindonesia',
        mediaUrl: '',
        scheduledAt: toLocalDatetimeInput(18),
        status: 'scheduled',
        actionRequest: 'ready_publish',
        webhookSentAt: null,
        notes: 'Siap tayang slot prime-time 19.30 WIB.',
        createdAt: now,
        updatedAt: now
      },
      {
        id: 'post_3',
        title: 'Bangku Taman yang Ditinggalkan',
        channelId: 'ch_yt',
        platform: 'youtube',
        format: 'Shorts 9:16',
        duration: '0:51',
        sizeLabel: '5,1 MB',
        views: 129,
        likes: 12,
        comments: 2,
        coverStyle: COVER_STYLES[2],
        caption: 'Kadang bukan tempatnya yang berubah, hanya orang-orangnya yang memilih jalan lain.',
        hashtags: '#sisiteduh #refleksihidup #shorts',
        mediaUrl: '',
        scheduledAt: toLocalDatetimeInput(-24),
        status: 'published',
        actionRequest: 'none',
        webhookSentAt: now,
        notes: '',
        createdAt: now,
        updatedAt: now
      },
      {
        id: 'post_4',
        title: 'Dari Ide Lagi: Rancang Sistem Automasi',
        channelId: 'ch_ig',
        platform: 'instagram',
        format: 'Reels 9:16',
        duration: '0:36',
        sizeLabel: '4,0 MB',
        views: 166,
        likes: 21,
        comments: 4,
        coverStyle: COVER_STYLES[1],
        caption: 'Checklist singkat membangun alur kerja otomatis biar waktu fokus tetap ke kualitas cerita.',
        hashtags: '#ngontenai #automation #reelsindonesia',
        mediaUrl: '',
        scheduledAt: toLocalDatetimeInput(30),
        status: 'review',
        actionRequest: 'need_review',
        webhookSentAt: null,
        notes: 'Cek ulang subtitle kata per kata.',
        createdAt: now,
        updatedAt: now
      },
      {
        id: 'post_5',
        title: 'Kisah Lampu Jalan Tua: Baru Dicari Saat Gelap',
        channelId: 'ch_yt',
        platform: 'youtube',
        format: 'Shorts 9:16',
        duration: '0:59',
        sizeLabel: '7,4 MB',
        views: 857,
        likes: 49,
        comments: 7,
        coverStyle: COVER_STYLES[3],
        caption: 'Banyak hal tenang yang baru terasa berharga ketika malam benar-benar turun.',
        hashtags: '#ceritapendek #metafora #shorts',
        mediaUrl: '',
        scheduledAt: toLocalDatetimeInput(-72),
        status: 'published',
        actionRequest: 'none',
        webhookSentAt: now,
        notes: '',
        createdAt: now,
        updatedAt: now
      },
      {
        id: 'post_6',
        title: 'Teaser Agent Orchestrator 24/7',
        channelId: 'ch_ig',
        platform: 'instagram',
        format: 'Reels 9:16',
        duration: '0:45',
        sizeLabel: '4,8 MB',
        views: 206,
        likes: 15,
        comments: 1,
        coverStyle: COVER_STYLES[5],
        caption: 'Satu pusat komando untuk copywriter agent, scheduler WIB, dan publisher lintas platform.',
        hashtags: '#aiagent #orchestrator #reels',
        mediaUrl: '',
        scheduledAt: toLocalDatetimeInput(50),
        status: 'scheduled',
        actionRequest: 'ready_publish',
        webhookSentAt: null,
        notes: '',
        createdAt: now,
        updatedAt: now
      }
    ],
    templates: [
      {
        id: 'tpl_hook',
        name: 'Hook 3 Detik + CTA',
        platform: 'instagram',
        caption: 'Kebanyakan orang melewatkan langkah pertama ini:\n\n1. ...\n2. ...\n3. ...\n\nSimpan dulu biar gampang dicoba nanti!',
        hashtags: '#edukasi #tipspraktis #simpandulu'
      },
      {
        id: 'tpl_shorts',
        name: 'Deskripsi Shorts Ringkas',
        platform: 'youtube',
        caption: 'Ringkasan cerita dalam kurang dari 1 menit.\n\nTulis pendapatmu di komentar ya!',
        hashtags: '#shorts #indonesia'
      }
    ],
    rules: [
      {
        id: 'rule_ready_webhook',
        name: 'Kirim ke n8n Orchestrator saat Terjadwal',
        description: 'Memicu payload JSON otomatis ke endpoint n8n ketika status video diubah ke Terjadwal.',
        trigger: 'status_changed_scheduled',
        action: 'send_webhook',
        enabled: true
      },
      {
        id: 'rule_due_reminder',
        name: 'Peringatan Video Jatuh Tempo',
        description: 'Menampilkan titik merah notifikasi di header saat ada video melewati waktu tayang.',
        trigger: 'schedule_due',
        action: 'log_reminder',
        enabled: true
      }
    ],
    logs: [
      {
        id: 'log_init',
        type: 'info',
        title: 'SosmedFlow Studio siap digunakan',
        detail: 'Klik kartu video mana saja untuk memutar preview fullscreen.',
        timestamp: now
      }
    ]
  };
}

function sanitizeCoverStyle(value) {
  const raw = String(value || '').trim();
  if (!raw) return '#1f2937';
  if (/^#[0-9a-fA-F]{3,8}$/.test(raw)) return raw;
  if (/^linear-gradient\([0-9a-zA-Z#%,.\s()-]+\)$/.test(raw) && !/url\(|expression\(|;/i.test(raw)) {
    return raw;
  }
  return '#1f2937';
}

function sanitizeMediaUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch {
    return '';
  }
}

class Store {
  constructor() {
    this.listeners = new Set();
    this.ephemeralMedia = new Map(); // blob URL lokal (tidak disimpan ke localStorage)
    this.ephemeralVo = new Map(); // data URL audio VO sementara per sesi
    this.state = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createSeedState();
      return this.normalize(JSON.parse(raw));
    } catch {
      return createSeedState();
    }
  }

  normalize(data) {
    const seed = createSeedState();
    const channels = Array.isArray(data.channels) && data.channels.length ? data.channels : seed.channels;
    const settings = { ...seed.settings, ...(data.settings || {}) };
    if (!settings.supabaseUrl) settings.supabaseUrl = seed.settings.supabaseUrl;
    if (!settings.supabaseAnonKey) settings.supabaseAnonKey = seed.settings.supabaseAnonKey;
    if (!channels.some((c) => c.id === settings.activeChannelId)) {
      settings.activeChannelId = channels[0].id;
    }
    const posts = Array.isArray(data.posts)
      ? data.posts.map((p) => ({
          ...p,
          coverStyle: sanitizeCoverStyle(p?.coverStyle),
          mediaUrl: sanitizeMediaUrl(p?.mediaUrl)
        }))
      : seed.posts;
    return {
      version: 2,
      settings,
      channels,
      posts,
      templates: Array.isArray(data.templates) ? data.templates : seed.templates,
      rules: Array.isArray(data.rules) ? data.rules : seed.rules,
      logs: Array.isArray(data.logs) ? data.logs.slice(0, 80) : seed.logs
    };
  }

  getActiveChannel() {
    return (
      this.state.channels.find((c) => c.id === this.state.settings.activeChannelId) ||
      this.state.channels[0]
    );
  }

  setLocalVideo(postId, blobUrl, sizeBytes = 0) {
    const prev = this.ephemeralMedia.get(postId);
    if (prev && prev !== blobUrl) {
      URL.revokeObjectURL(prev);
    }
    this.ephemeralMedia.set(postId, blobUrl);
    if (sizeBytes > 0) {
      const post = this.state.posts.find((p) => p.id === postId);
      if (post) {
        const mb = (sizeBytes / (1024 * 1024)).toFixed(1).replace('.', ',');
        post.sizeLabel = `${mb} MB`;
      }
    }
    this.save();
  }

  getPlayableUrl(post) {
    if (!post) return '';
    return this.ephemeralMedia.get(post.id) || post.mediaUrl || '';
  }

  setLocalVo(postId, dataUrl) {
    if (postId && dataUrl) this.ephemeralVo.set(postId, dataUrl);
  }

  getVoUrl(post) {
    if (!post) return '';
    return this.ephemeralVo.get(post.id) || post.voUrl || '';
  }

  applyCloudState(channels = [], posts = []) {
    if (Array.isArray(channels) && channels.length > 0) {
      this.state.channels = channels;
      if (!channels.some((c) => c.id === this.state.settings.activeChannelId)) {
        this.state.settings.activeChannelId = channels[0].id;
      }
    }
    if (Array.isArray(posts)) {
      this.state.posts = posts.map((p) => ({
        ...p,
        coverStyle: sanitizeCoverStyle(p?.coverStyle),
        mediaUrl: sanitizeMediaUrl(p?.mediaUrl),
        voUrl: sanitizeMediaUrl(p?.voUrl)
      }));
    }
    this.save();
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (err) {
      console.warn('Gagal menyimpan state:', err);
    }
    this.emit();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) {
      try { fn(this.state); } catch (err) { console.error(err); }
    }
  }

  addLog(type, title, detail = '') {
    this.state.logs.unshift({
      id: uid('log'),
      type,
      title,
      detail,
      timestamp: new Date().toISOString()
    });
    if (this.state.logs.length > 80) this.state.logs = this.state.logs.slice(0, 80);
    this.save();
  }

  upsertPost(payload) {
    const now = new Date().toISOString();
    let savedPost;
    let isNew = false;
    let prevStatus = null;

    if (payload.id) {
      const idx = this.state.posts.findIndex((p) => p.id === payload.id);
      if (idx >= 0) {
        prevStatus = this.state.posts[idx].status;
        savedPost = { ...this.state.posts[idx], ...payload, updatedAt: now };
        this.state.posts[idx] = savedPost;
      }
    }

    if (!savedPost) {
      isNew = true;
      savedPost = {
        id: uid('post'),
        title: payload.title || 'Video Baru',
        channelId: payload.channelId || this.getActiveChannel().id,
        platform: payload.platform || this.getActiveChannel().platform,
        format: payload.format || 'Video 9:16',
        duration: payload.duration || '0:45',
        sizeLabel: payload.sizeLabel || 'Draft',
        views: 0,
        likes: 0,
        comments: 0,
        coverStyle: COVER_STYLES[Math.floor(Math.random() * COVER_STYLES.length)],
        caption: payload.caption || '',
        hashtags: payload.hashtags || '',
        mediaUrl: payload.mediaUrl || '',
        scheduledAt: payload.scheduledAt || '',
        status: payload.status || 'draft',
        actionRequest: payload.actionRequest || 'need_review',
        webhookSentAt: null,
        notes: payload.notes || '',
        createdAt: now,
        updatedAt: now
      };
      this.state.posts.unshift(savedPost);
    }

    this.addLog(
      'info',
      isNew ? `Video ditambahkan: ${savedPost.title}` : `Video diperbarui: ${savedPost.title}`,
      `Status: ${savedPost.status}`
    );

    return { post: savedPost, isNew, prevStatus };
  }

  setPostAction(id, patch, logMsg) {
    const idx = this.state.posts.findIndex((p) => p.id === id);
    if (idx < 0) return null;
    this.state.posts[idx] = {
      ...this.state.posts[idx],
      ...patch,
      updatedAt: new Date().toISOString()
    };
    this.addLog('success', logMsg || `Aksi diterapkan: ${this.state.posts[idx].title}`);
    return this.state.posts[idx];
  }

  deletePost(id) {
    const target = this.state.posts.find((p) => p.id === id);
    const blob = this.ephemeralMedia.get(id);
    if (blob) {
      URL.revokeObjectURL(blob);
      this.ephemeralMedia.delete(id);
    }
    this.state.posts = this.state.posts.filter((p) => p.id !== id);
    if (target) this.addLog('warning', `Video dihapus: ${target.title}`);
    else this.save();
  }

  markWebhookSent(id) {
    const idx = this.state.posts.findIndex((p) => p.id === id);
    if (idx < 0) return;
    this.state.posts[idx].webhookSentAt = new Date().toISOString();
    this.save();
  }

  addChannel(channel) {
    const newCh = {
      id: uid('ch'),
      name: channel.name.trim(),
      handle: channel.handle.trim(),
      bio: channel.bio?.trim() || 'Kreator video vertikal.',
      platform: channel.platform,
      active: true,
      followers: 0,
      following: 0
    };
    this.state.channels.push(newCh);
    this.addLog('info', `Channel baru ditambahkan: ${newCh.name}`);
    return newCh;
  }

  deleteChannel(id) {
    this.state.channels = this.state.channels.filter((c) => c.id !== id);
    if (this.state.settings.activeChannelId === id && this.state.channels[0]) {
      this.state.settings.activeChannelId = this.state.channels[0].id;
    }
    this.save();
  }

  toggleChannel(id) {
    const ch = this.state.channels.find((c) => c.id === id);
    if (!ch) return null;
    ch.active = !ch.active;
    this.save();
    return ch;
  }

  addTemplate(tpl) {
    this.state.templates.unshift({
      id: uid('tpl'),
      name: tpl.name.trim(),
      platform: tpl.platform || 'instagram',
      caption: tpl.caption || '',
      hashtags: tpl.hashtags || ''
    });
    this.addLog('info', `Template disimpan: ${tpl.name}`);
  }

  deleteTemplate(id) {
    this.state.templates = this.state.templates.filter((t) => t.id !== id);
    this.save();
  }

  toggleRule(id) {
    const rule = this.state.rules.find((r) => r.id === id);
    if (!rule) return;
    rule.enabled = !rule.enabled;
    this.addLog('info', `Aturan ${rule.enabled ? 'diaktifkan' : 'dinonaktifkan'}: ${rule.name}`);
  }

  updateSettings(partial) {
    this.state.settings = { ...this.state.settings, ...partial };
    this.save();
  }

  clearLogs() {
    this.state.logs = [];
    this.save();
  }

  exportJSON() {
    const { webhookSecret, supabaseAnonKey, ...safeSettings } = this.state.settings;
    return JSON.stringify(
      { ...this.state, settings: safeSettings, exportedAt: new Date().toISOString() },
      null,
      2
    );
  }

  importJSON(jsonText) {
    const parsed = JSON.parse(jsonText);
    const prevSecret = this.state.settings.webhookSecret || '';
    const prevSupaKey = this.state.settings.supabaseAnonKey || '';
    const next = this.normalize(parsed);
    next.settings.webhookSecret = prevSecret;
    next.settings.supabaseAnonKey = prevSupaKey;
    this.state = next;
    this.addLog('success', 'Backup JSON berhasil diimpor', `Total ${this.state.posts.length} video`);
  }

  resetDemo() {
    for (const url of this.ephemeralMedia.values()) URL.revokeObjectURL(url);
    this.ephemeralMedia.clear();
    this.state = createSeedState();
    this.save();
  }
}

export const store = new Store();
