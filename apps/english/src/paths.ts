export function normalizeBase(base: string): string {
  const trimmed = (base || '/').trim();
  const withLead = trimmed.startsWith('/') ? trimmed : '/' + trimmed;
  return withLead.endsWith('/') ? withLead : withLead + '/';
}

export const API_BASE = ((import.meta.env?.VITE_API_BASE as string | undefined) || '/api').replace(
  /\/+$/,
  ''
);

export const APP_BASE = normalizeBase((import.meta.env?.BASE_URL as string | undefined) || '/');

export function buildApiUrl(path: string, apiBase: string = API_BASE): string {
  const cleanBase = (apiBase || '/api').replace(/\/+$/, '');
  const trimmed = path.trim();
  if (!trimmed) return cleanBase;
  if (trimmed === cleanBase || trimmed.startsWith(cleanBase + '/')) {
    return trimmed;
  }
  if (trimmed.startsWith('/api/')) {
    return cleanBase + trimmed.slice(4);
  }
  return cleanBase + (trimmed.startsWith('/') ? trimmed : '/' + trimmed);
}

export function apiUrl(path: string): string {
  return buildApiUrl(path, API_BASE);
}

export function buildAssetUrl(path: string, baseUrl: string = APP_BASE): string {
  const cleanBase = normalizeBase(baseUrl);
  const trimmed = path.trim();
  if (!trimmed) return cleanBase;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (cleanBase !== '/' && trimmed.startsWith(cleanBase)) {
    return trimmed;
  }
  return cleanBase + trimmed.replace(/^\/+/, '');
}

export function assetUrl(path: string): string {
  return buildAssetUrl(path, APP_BASE);
}

export function rewriteAppLink(link: string, baseUrl: string = APP_BASE): string {
  const cleanBase = normalizeBase(baseUrl);
  if (cleanBase === '/') return link;
  try {
    const parsed = new URL(link);
    if (parsed.pathname === '/' || parsed.pathname === '') {
      parsed.pathname = cleanBase;
      return parsed.toString();
    }
    if (!parsed.pathname.startsWith(cleanBase)) {
      parsed.pathname = cleanBase + parsed.pathname.replace(/^\/+/, '');
      return parsed.toString();
    }
    return parsed.toString();
  } catch {
    return link;
  }
}
