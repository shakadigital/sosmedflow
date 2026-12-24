/**
 * Client ringan Supabase (REST API + Storage) tanpa dependensi eksternal.
 * Mematuhi Content-Security-Policy (script-src 'self').
 */
import { store } from './store.js';

const BUCKET = 'sosmedflow-media';

function getConfig() {
  const url = String(store.state.settings.supabaseUrl || '').trim().replace(/\/+$/, '');
  const key = String(store.state.settings.supabaseAnonKey || '').trim();
  return { url, key };
}

export function isSupabaseConfigured() {
  const { url, key } = getConfig();
  return Boolean(url.startsWith('https://') && key);
}

function buildHeaders(extra = {}) {
  const { key } = getConfig();
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    ...extra
  };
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
    fetch(`${url}/rest/v1/channels?select=*&order=created_at.asc`, { headers: buildHeaders() }),
    fetch(`${url}/rest/v1/posts?select=*&order=updated_at.desc`, { headers: buildHeaders() })
  ]);

  if (!chRes.ok || !postRes.ok) {
    const status = !chRes.ok ? chRes.status : postRes.status;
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
  const res = await fetch(`${url}/rest/v1/channels?on_conflict=id`, {
    method: 'POST',
    headers: buildHeaders({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
    body: JSON.stringify(mapChannelToDb(channel))
  });
  return { ok: res.ok, status: res.status };
}

export async function deleteCloudChannel(id) {
  if (!isSupabaseConfigured() || !id) return { ok: false, skipped: true };
  const { url } = getConfig();
  const res = await fetch(`${url}/rest/v1/channels?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: buildHeaders()
  });
  return { ok: res.ok, status: res.status };
}

export async function upsertCloudPost(post) {
  if (!isSupabaseConfigured() || !post) return { ok: false, skipped: true };
  const { url } = getConfig();
  const res = await fetch(`${url}/rest/v1/posts?on_conflict=id`, {
    method: 'POST',
    headers: buildHeaders({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
    body: JSON.stringify(mapPostToDb(post))
  });
  return { ok: res.ok, status: res.status };
}

export async function deleteCloudPost(id) {
  if (!isSupabaseConfigured() || !id) return { ok: false, skipped: true };
  const { url } = getConfig();
  const res = await fetch(`${url}/rest/v1/posts?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: buildHeaders()
  });
  return { ok: res.ok, status: res.status };
}

export async function uploadCloudMedia(file, postId) {
  if (!isSupabaseConfigured() || !file) return { ok: false, skipped: true };
  const { url, key } = getConfig();
  const ext = (file.name?.split('.').pop() || 'mp4').replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'mp4';
  const objectPath = `videos/${postId}.${ext}`;

  const res = await fetch(`${url}/storage/v1/object/${BUCKET}/${objectPath}`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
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
