/**
 * Konfigurasi platform media sosial & ikon SVG ringan.
 */
export const PLATFORMS = {
  instagram: {
    id: 'instagram',
    name: 'Instagram',
    short: 'IG',
    color: '#e1306c',
    bg: 'rgba(225, 48, 108, 0.14)',
    maxCaption: 2200,
    maxHashtags: 30,
    formats: ['Reels 9:16', 'Carousel', 'Feed 4:5', 'Story'],
    icon: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>`
  },
  youtube: {
    id: 'youtube',
    name: 'YouTube Shorts',
    short: 'YT',
    color: '#ef4444',
    bg: 'rgba(239, 68, 68, 0.14)',
    maxCaption: 5000,
    maxHashtags: 15,
    formats: ['Shorts 9:16', 'Video 16:9', 'Community'],
    icon: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"/><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" fill="currentColor" stroke="none"/></svg>`
  },
  tiktok: {
    id: 'tiktok',
    name: 'TikTok',
    short: 'TT',
    color: '#06b6d4',
    bg: 'rgba(6, 182, 212, 0.14)',
    maxCaption: 2200,
    maxHashtags: 10,
    formats: ['Video 9:16', 'Photo Mode'],
    icon: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"/></svg>`
  },
  threads: {
    id: 'threads',
    name: 'Threads',
    short: 'TH',
    color: '#94a3b8',
    bg: 'rgba(148, 163, 184, 0.16)',
    maxCaption: 500,
    maxHashtags: 5,
    formats: ['Text Post', 'Image', 'Short Video'],
    icon: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"/></svg>`
  },
  facebook: {
    id: 'facebook',
    name: 'Facebook',
    short: 'FB',
    color: '#3b82f6',
    bg: 'rgba(59, 130, 246, 0.14)',
    maxCaption: 5000,
    maxHashtags: 10,
    formats: ['Reels', 'Feed Post', 'Story'],
    icon: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>`
  },
  x: {
    id: 'x',
    name: 'X (Twitter)',
    short: 'X',
    color: '#cbd5e1',
    bg: 'rgba(148, 163, 184, 0.14)',
    maxCaption: 280,
    maxHashtags: 4,
    formats: ['Post', 'Thread', 'Video'],
    icon: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4l11.733 16h4.267l-11.733-16zM4 20l6.768-6.768M20 4l-6.768 6.768"/></svg>`
  },
  linkedin: {
    id: 'linkedin',
    name: 'LinkedIn',
    short: 'LI',
    color: '#0ea5e9',
    bg: 'rgba(14, 165, 233, 0.14)',
    maxCaption: 3000,
    maxHashtags: 5,
    formats: ['Post', 'Carousel PDF', 'Video'],
    icon: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg>`
  }
};

export const STATUS_META = {
  draft: { id: 'draft', label: 'Draft', color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.16)' },
  review: { id: 'review', label: 'Review', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.16)' },
  scheduled: { id: 'scheduled', label: 'Terjadwal', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.16)' },
  published: { id: 'published', label: 'Terpublikasi', color: '#10b981', bg: 'rgba(16, 185, 129, 0.16)' },
  failed: { id: 'failed', label: 'Gagal', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.16)' }
};

export const PLATFORM_LIST = Object.values(PLATFORMS);
export const STATUS_LIST = Object.values(STATUS_META);

export function getPlatform(id) {
  return PLATFORMS[id] || PLATFORMS.instagram;
}

export function getStatus(id) {
  return STATUS_META[id] || STATUS_META.draft;
}
