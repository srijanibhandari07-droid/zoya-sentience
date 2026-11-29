export interface AppEntry {
  id: string;
  name: string;
  aliases: string[];
  webUrl: string;
  searchUrlTemplate?: string;
  category: 'messaging' | 'social' | 'media' | 'utility' | 'productivity';
}

export const SUPPORTED_APPS: AppEntry[] = [
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    aliases: ['whatsapp', 'wa', 'whats app'],
    webUrl: 'https://web.whatsapp.com/',
    category: 'messaging',
  },
  {
    id: 'instagram',
    name: 'Instagram',
    aliases: ['instagram', 'insta', 'ig'],
    webUrl: 'https://www.instagram.com/',
    searchUrlTemplate: 'https://www.instagram.com/{query}/',
    category: 'social',
  },
  {
    id: 'phone',
    name: 'Phone',
    aliases: ['phone', 'dialer', 'call', 'calls'],
    webUrl: 'tel:',
    category: 'messaging',
  },
  {
    id: 'sms',
    name: 'Messages',
    aliases: ['messages', 'sms', 'text', 'imessage'],
    webUrl: 'sms:',
    category: 'messaging',
  },
  {
    id: 'gmail',
    name: 'Gmail',
    aliases: ['gmail', 'mail', 'email'],
    webUrl: 'https://mail.google.com/',
    category: 'messaging',
  },
  {
    id: 'telegram',
    name: 'Telegram',
    aliases: ['telegram', 'tg'],
    webUrl: 'https://web.telegram.org/',
    category: 'messaging',
  },
  {
    id: 'snapchat',
    name: 'Snapchat',
    aliases: ['snapchat', 'snap'],
    webUrl: 'https://web.snapchat.com/',
    category: 'social',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    aliases: ['youtube', 'yt'],
    webUrl: 'https://www.youtube.com/',
    searchUrlTemplate: 'https://www.youtube.com/results?search_query={query}',
    category: 'media',
  },
  {
    id: 'spotify',
    name: 'Spotify',
    aliases: ['spotify', 'music'],
    webUrl: 'https://open.spotify.com/',
    searchUrlTemplate: 'https://open.spotify.com/search/{query}',
    category: 'media',
  },
  {
    id: 'maps',
    name: 'Google Maps',
    aliases: ['maps', 'google maps', 'navigation', 'gps'],
    webUrl: 'https://maps.google.com/',
    searchUrlTemplate: 'https://www.google.com/maps/search/?api=1&query={query}',
    category: 'utility',
  },
  {
    id: 'x',
    name: 'X (Twitter)',
    aliases: ['x', 'twitter'],
    webUrl: 'https://x.com/',
    searchUrlTemplate: 'https://x.com/search?q={query}',
    category: 'social',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    aliases: ['facebook', 'fb'],
    webUrl: 'https://www.facebook.com/',
    category: 'social',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    aliases: ['linkedin'],
    webUrl: 'https://www.linkedin.com/',
    category: 'social',
  },
  {
    id: 'discord',
    name: 'Discord',
    aliases: ['discord'],
    webUrl: 'https://discord.com/app',
    category: 'messaging',
  },
  {
    id: 'slack',
    name: 'Slack',
    aliases: ['slack'],
    webUrl: 'https://app.slack.com/',
    category: 'productivity',
  },
  {
    id: 'netflix',
    name: 'Netflix',
    aliases: ['netflix'],
    webUrl: 'https://www.netflix.com/',
    searchUrlTemplate: 'https://www.netflix.com/search?q={query}',
    category: 'media',
  },
  {
    id: 'calendar',
    name: 'Google Calendar',
    aliases: ['calendar', 'google calendar'],
    webUrl: 'https://calendar.google.com/',
    category: 'productivity',
  },
  {
    id: 'drive',
    name: 'Google Drive',
    aliases: ['drive', 'google drive'],
    webUrl: 'https://drive.google.com/',
    category: 'productivity',
  },
  {
    id: 'notion',
    name: 'Notion',
    aliases: ['notion'],
    webUrl: 'https://www.notion.so/',
    category: 'productivity',
  },
  {
    id: 'github',
    name: 'GitHub',
    aliases: ['github'],
    webUrl: 'https://github.com/',
    searchUrlTemplate: 'https://github.com/search?q={query}',
    category: 'productivity',
  },
  {
    id: 'amazon',
    name: 'Amazon',
    aliases: ['amazon'],
    webUrl: 'https://www.amazon.com/',
    searchUrlTemplate: 'https://www.amazon.com/s?k={query}',
    category: 'utility',
  },
  {
    id: 'uber',
    name: 'Uber',
    aliases: ['uber'],
    webUrl: 'https://m.uber.com/',
    category: 'utility',
  },
];

export function sanitizePhoneNumber(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  return hasPlus ? `+${digits}` : digits;
}

export function buildCallUrl(phone: string): string {
  const sanitized = sanitizePhoneNumber(phone);
  return sanitized ? `tel:${sanitized}` : 'tel:';
}

export function buildSmsUrl(phone: string, message?: string): string {
  const sanitized = sanitizePhoneNumber(phone);
  const body = message?.trim() ? encodeURIComponent(message.trim()) : '';
  if (sanitized && body) {
    return `sms:${sanitized}?&body=${body}`;
  }
  if (sanitized) {
    return `sms:${sanitized}`;
  }
  return body ? `sms:?&body=${body}` : 'sms:';
}

export function buildWhatsAppUrl(phone?: string, message?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  const params = new URLSearchParams();
  if (message?.trim()) {
    params.set('text', message.trim());
  }
  const qs = params.toString();

  if (digits) {
    return qs ? `https://wa.me/${digits}?${qs}` : `https://wa.me/${digits}`;
  }
  return qs ? `https://wa.me/?${qs}` : 'https://web.whatsapp.com/';
}

export function buildInstagramUrl(
  action: 'open_app' | 'open_profile' | 'open_dm' | 'open_reels' | 'search' = 'open_app',
  username?: string
): string {
  const cleanHandle = (username || '').replace(/^@+/, '').trim();
  switch (action) {
    case 'open_profile':
      return cleanHandle
        ? `https://www.instagram.com/${encodeURIComponent(cleanHandle)}/`
        : 'https://www.instagram.com/';
    case 'open_dm':
      return 'https://www.instagram.com/direct/inbox/';
    case 'open_reels':
      return 'https://www.instagram.com/reels/';
    case 'search':
      return cleanHandle
        ? `https://www.instagram.com/${encodeURIComponent(cleanHandle)}/`
        : 'https://www.instagram.com/explore/';
    case 'open_app':
    default:
      return cleanHandle
        ? `https://www.instagram.com/${encodeURIComponent(cleanHandle)}/`
        : 'https://www.instagram.com/';
  }
}

export function buildEmailUrl(to: string, subject?: string, body?: string): string {
  const params = new URLSearchParams();
  if (subject?.trim()) params.set('subject', subject.trim());
  if (body?.trim()) params.set('body', body.trim());
  const qs = params.toString();
  const recipient = encodeURIComponent(to.trim());
  return qs ? `mailto:${recipient}?${qs}` : `mailto:${recipient}`;
}

export function resolveAppLaunch(
  appName: string,
  target?: string
): { app: AppEntry | null; displayName: string; url: string } {
  const normalized = appName.toLowerCase().trim();
  const match = SUPPORTED_APPS.find(
    (entry) =>
      entry.id === normalized ||
      entry.name.toLowerCase() === normalized ||
      entry.aliases.some((alias) => alias === normalized || normalized.includes(alias))
  );

  const cleanTarget = target?.trim() || '';

  if (match) {
    let url = match.webUrl;
    if (cleanTarget) {
      if (match.id === 'phone') {
        url = buildCallUrl(cleanTarget);
      } else if (match.id === 'sms') {
        url = buildSmsUrl(cleanTarget);
      } else if (match.id === 'whatsapp') {
        url = buildWhatsAppUrl(cleanTarget);
      } else if (match.id === 'instagram') {
        url = buildInstagramUrl('open_profile', cleanTarget);
      } else if (match.searchUrlTemplate) {
        url = match.searchUrlTemplate.replace('{query}', encodeURIComponent(cleanTarget));
      }
    }
    return {
      app: match,
      displayName: match.name,
      url,
    };
  }

  // Fallback for unlisted web apps: sanitize domain-like input or search
  const looksLikeDomain = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(normalized);
  const fallbackUrl = looksLikeDomain
    ? `https://${normalized}`
    : `https://www.google.com/search?q=${encodeURIComponent(
        cleanTarget ? `${appName} ${cleanTarget}` : appName
      )}`;

  return {
    app: null,
    displayName: appName.trim() || 'App',
    url: fallbackUrl,
  };
}

export function launchUri(url: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  const isAllowedProtocol =
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('tel:') ||
    trimmed.startsWith('sms:') ||
    trimmed.startsWith('mailto:');

  if (!isAllowedProtocol) return false;

  const anchor = document.createElement('a');
  anchor.href = trimmed;

  // Native URI handlers (tel:, sms:, mailto:) should launch without spawning blank tabs
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
  }

  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  return true;
}
