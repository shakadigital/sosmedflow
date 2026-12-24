/**
 * Engine otomasi ringan sisi klien:
 * - Pembentukan payload JSON standar (kompatibel n8n, Make, Zapier, Cloudflare Worker)
 * - Pengirim webhook dengan timeout & pencatatan log
 * - Pemeriksa jadwal jatuh tempo
 */
import { store } from './store.js';

export function buildWebhookPayload(post, event = 'post.dispatch', ruleName = 'manual') {
  const channel = store.state.channels.find((c) => c.id === post.channelId) || null;
  const fullCaption = [post.caption?.trim(), post.hashtags?.trim()]
    .filter(Boolean)
    .join('\n\n');

  return {
    event,
    timestamp: new Date().toISOString(),
    source: 'sosmedflow-pwa',
    rule: ruleName,
    timezone: store.state.settings.defaultTimezone || 'Asia/Jakarta',
    channel: channel
      ? {
          id: channel.id,
          name: channel.name,
          handle: channel.handle,
          platform: channel.platform
        }
      : { platform: post.platform },
    post: {
      id: post.id,
      title: post.title,
      platform: post.platform,
      format: post.format,
      status: post.status,
      scheduledAt: post.scheduledAt || null,
      caption: post.caption || '',
      hashtags: post.hashtags || '',
      fullCaption,
      mediaUrl: post.mediaUrl || null,
      notes: post.notes || ''
    }
  };
}

export async function dispatchWebhook(payload) {
  const url = (store.state.settings.webhookUrl || '').trim();
  if (!url) {
    return {
      ok: false,
      simulated: true,
      message: 'URL Webhook belum diisi. Payload hanya disimulasikan secara lokal.'
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (store.state.settings.webhookSecret) {
      headers['X-SosmedFlow-Secret'] = store.state.settings.webhookSecret;
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    clearTimeout(timeout);

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        message: `Endpoint merespons status HTTP ${res.status}`
      };
    }

    let responseData = null;
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      try {
        responseData = await res.json();
      } catch {
        responseData = null;
      }
    }

    const summary = responseData?.result?.summary || '';
    const decision = responseData?.result?.decision || '';
    const detail = decision
      ? `Keputusan Agent [${decision}]: ${summary}`.trim()
      : `Terkirim (HTTP ${res.status})`;

    return {
      ok: true,
      status: res.status,
      responseData,
      message: detail
    };
  } catch (err) {
    clearTimeout(timeout);
    return {
      ok: false,
      message:
        err.name === 'AbortError'
          ? 'Koneksi webhook timeout (>60 detik).'
          : `Gagal menghubungi webhook: ${err.message} (cek CORS atau URL).`
    };
  }
}

export async function triggerPostWebhook(post, event = 'post.scheduled', ruleName = 'manual') {
  const payload = buildWebhookPayload(post, event, ruleName);
  const result = await dispatchWebhook(payload);

  if (result.ok) {
    store.markWebhookSent(post.id);
    store.addLog('success', `Orchestrator selesai: ${post.title}`, result.message);
  } else if (result.simulated) {
    store.addLog('warning', `Simulasi webhook: ${post.title}`, result.message);
  } else {
    store.addLog('error', `Webhook gagal: ${post.title}`, result.message);
  }

  return { ...result, payload };
}

export function getDueScheduledPosts() {
  const now = Date.now();
  return store.state.posts.filter((p) => {
    if (p.status !== 'scheduled' || !p.scheduledAt) return false;
    const t = new Date(p.scheduledAt).getTime();
    return Number.isFinite(t) && t <= now;
  });
}

export function formatFullCaption(post) {
  return [post.caption?.trim(), post.hashtags?.trim()].filter(Boolean).join('\n\n');
}

export function formatDateTimeID(value) {
  if (!value) return 'Belum dijadwalkan';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'Format tanggal tidak valid';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(d);
}

export async function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  return ok;
}
