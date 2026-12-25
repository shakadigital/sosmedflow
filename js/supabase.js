/**
 * Client ringan Supabase (REST API + Storage) tanpa dependensi eksternal.
 * Mematuhi Content-Security-Policy (script-src 'self').
 */
import { store } from './store.js';

const BUCKET = 'sosmedflow-media';
const AUTH_STORAGE_KEY = 'sosmedflow_auth_v1';

function getConfig() {
  const url = String(store.state.settings.supabaseUrl || '').trim().replace(/\/+$/, '');
  const key = String(store.state.settings.supabaseAnonKey || '').trim();
  return { url, key };
}

export function isSupabaseConfigured() {
  const { url, key } = getConfig();
  return Boolean(url.startsWith('https://') && key);
}

export function getAuthSession() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.access_token ? parsed : null;
  } catch {
    return null;
  }
}

function saveAuthSession(data) {
  if (!data?.access_token) return null;
  const session = {
    access_token: data.access_token,
    refresh_token: data.refresh_token || '',
    expires_at: data.expires_at || (Math.floor(Date.now() / 1000) + Number(data.expires_in || 3600)),
    user: {
      id: data.user?.id || '',
      email: data.user?.email || ''
    }
  };
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  return session;
}

export function isAuthenticated() {
  return Boolean(getAuthSession()?.access_token);
}

export function signOut() {
  localStorage.removeItem(AUTH_STORAGE_KEY);
}

export async function signInWithPassword(email, password) {
  if (!isSupabaseConfigured()) {
    return { ok: false, message: 'Supabase URL & Anon Key belum diisi.' };
  }
  const { url, key } = getConfig();
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: key,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email: String(email || '').trim(), password: String(password || '') })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.access_token) {
    return { ok: false, message: data?.error_description || data?.msg || `Login gagal (HTTP ${res.status}).` };
  }
  const session = saveAuthSession(data);
  return { ok: true, session };
}

export async function refreshAuthSession() {
  const current = getAuthSession();
  if (!isSupabaseConfigured() || !current?.refresh_token) return null;
  const { url, key } = getConfig();
  const res = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: {
      apikey: key,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ refresh_token: current.refresh_token })
  });
  if (!res.ok) {
    signOut();
    return null;
  }
  const data = await res.json().catch(() => ({}));
  return saveAuthSession(data);
}

function buildHeaders(extra = {}) {
  const { key } = getConfig();
  const session = getAuthSession();
  const token = session?.access_token || key;
  return {
    apikey: key,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    ...extra
  };
}

async function authedFetch(fullUrl, options = {}) {
  const session = getAuthSession();
  if (session?.expires_at && session.expires_at * 1000 < Date.now() + 30_000) {
    await refreshAuthSession();
  }
  let res = await fetch(fullUrl, {
    ...options,
    headers: buildHeaders(options.headers || {})
  });
  if (res.status === 401 && getAuthSession()?.refresh_token) {
    const refreshed = await refreshAuthSession();
    if (refreshed) {
      res = await fetch(fullUrl, {
        ...options,
        headers: buildHeaders(options.headers || {})
      });
    }
  }
  return res;
}

function mapChannelFromDb(row) {
  return {
    id: row.id,
    name: row.name,
    handle: row.handle,
    platform: row.platform || 'tiktok',
    bio: row.bio || '',
    active: row.active !== false
  };
}

function mapChannelToDb(ch) {
  return {
    id: ch.id,
    name: ch.name,
    handle: ch.handle,
    platform: ch.platform || 'tiktok',
    bio: ch.bio || '',
    active: ch.active !== false
  };
}

function mapPostFromDb(row) {
  return {
    id: row.id,
    title: row.title,
    channelId: row.channel_id || store.getActiveChannel()?.id || 'ch_tt',
    platform: row.platform || 'tiktok',
    format: row.format || 'Video 9:16',
    duration: row.duration || '0:45',
    sizeLabel: row.size_label || 'Cloud',
    views: Number(row.views || 0),
    likes: Number(row.likes || 0),
    comments: Number(row.comments || 0),
    coverStyle: row.cover_style || '#1f2937',
    caption: row.caption || '',
    hashtags: row.hashtags || '',
    mediaUrl: row.media_url || '',
    voUrl: row.vo_url || '',
    scheduledAt: row.scheduled_at || '',
    status: row.status || 'draft',
    actionRequest: row.action_request || 'need_review',
    webhookSentAt: row.webhook_sent_at || null,
    notes: row.notes || '',
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString()
  };
}

function mapPostToDb(post) {
  return {
    id: post.id,
    title: post.title,
    channel_id: post.channelId || null,
    platform: post.platform || 'tiktok',
    format: post.format || 'Video 9:16',
    duration: post.duration || '0:45',
    size_label: post.sizeLabel || 'Baru',
    views: Number(post.views || 0),
    likes: Number(post.likes || 0),
    comments: Number(post.comments || 0),
    cover_style: post.coverStyle || '#1f2937',
    caption: post.caption || '',
    hashtags: post.hashtags || '',
    media_url: post.mediaUrl || '',
    vo_url: post.voUrl || '',
    scheduled_at: post.scheduledAt || '',
    status: post.status || 'draft',
    action_request: post.actionRequest || 'need_review',
    webhook_sent_at: post.webhookSentAt || null,
    notes: post.notes || '',
    created_at: post.createdAt || new Date().toISOString(),
    updated_at: post.updatedAt || new Date().toISOString()
  };
}

export async function fetchCloudState() {
  if (!isSupabaseConfigured()) return { ok: false, skipped: true, message: 'Supabase belum dikonfigurasi.' };
  const { url } = getConfig();

  const [chRes, postRes] = await Promise.all([
    authedFetch(`${url}/rest/v1/channels?select=*&order=created_at.asc`),
    authedFetch(`${url}/rest/v1/posts?select=*&order=updated_at.desc`)
  ]);

  if (!chRes.ok || !postRes.ok) {
    const status = !chRes.ok ? chRes.status : postRes.status;
    if (status === 401 || status === 403) {
      return { ok: false, authRequired: true, message: 'Akses Cloud terkunci. Silakan login Akun Studio.' };
    }
    return { ok: false, message: `Gagal sync Supabase (HTTP ${status}). Pastikan schema.sql sudah dijalankan.` };
  }

  const [channelsRaw, postsRaw] = await Promise.all([chRes.json(), postRes.json()]);
  const channels = Array.isArray(channelsRaw) ? channelsRaw.map(mapChannelFromDb) : [];
  const posts = Array.isArray(postsRaw) ? postsRaw.map(mapPostFromDb) : [];

  return { ok: true, channels, posts };
}

export async function upsertCloudChannel(channel) {
  if (!isSupabaseConfigured() || !channel) return { ok: false, skipped: true };
  const { url } = getConfig();
  const res = await authedFetch(`${url}/rest/v1/channels?on_conflict=id`, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(mapChannelToDb(channel))
  });
  return { ok: res.ok, status: res.status };
}

export async function deleteCloudChannel(id) {
  if (!isSupabaseConfigured() || !id) return { ok: false, skipped: true };
  const { url } = getConfig();
  const res = await authedFetch(`${url}/rest/v1/channels?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
  return { ok: res.ok, status: res.status };
}

export async function upsertCloudPost(post) {
  if (!isSupabaseConfigured() || !post) return { ok: false, skipped: true };
  const { url } = getConfig();
  const res = await authedFetch(`${url}/rest/v1/posts?on_conflict=id`, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(mapPostToDb(post))
  });
  return { ok: res.ok, status: res.status };
}

export async function deleteCloudPost(id) {
  if (!isSupabaseConfigured() || !id) return { ok: false, skipped: true };
  const { url } = getConfig();
  const res = await authedFetch(`${url}/rest/v1/posts?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
  return { ok: res.ok, status: res.status };
}

export async function uploadCloudMedia(file, postId) {
  if (!isSupabaseConfigured() || !file) return { ok: false, skipped: true };
  const { url, key } = getConfig();
  const session = getAuthSession();
  const token = session?.access_token || key;
  const ext = (file.name?.split('.').pop() || 'mp4').replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'mp4';
  const objectPath = `videos/${postId}.${ext}`;

  const res = await fetch(`${url}/storage/v1/object/${BUCKET}/${objectPath}`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${token}`,
      'Content-Type': file.type || 'video/mp4',
      'x-upsert': 'true'
    },
    body: file
  });

  if (!res.ok) {
    return { ok: false, message: `Gagal upload media ke Supabase Storage (HTTP ${res.status}).` };
  }

  return {
    ok: true,
    publicUrl: `${url}/storage/v1/object/public/${BUCKET}/${objectPath}`
  };
}
