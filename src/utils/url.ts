export function normalizeUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function extractHostname(url: string): string | null {
  try {
    const u = new URL(url);
    return u.hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function normalizeDomain(domain: string): string {
  return domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '');
}

function hostnameMatchesDomain(hostname: string, domain: string): boolean {
  const h = hostname.toLowerCase();
  const d = normalizeDomain(domain);
  if (!d) return false;
  return h === d || h.endsWith(`.${d}`);
}

export type UrlDecision =
  | { allowed: true }
  | { allowed: false; reason: 'blacklist' | 'whitelist'; domain: string };

export function decideUrlAllowed(args: {
  url: string;
  whitelistDomains: string[];
  blacklistDomains: string[];
}): UrlDecision {
  const hostname = extractHostname(args.url);
  if (!hostname) return { allowed: true };

  for (const raw of args.blacklistDomains) {
    const d = normalizeDomain(raw);
    if (d && hostnameMatchesDomain(hostname, d)) {
      return { allowed: false, reason: 'blacklist', domain: d };
    }
  }

  const whitelist = args.whitelistDomains.map(normalizeDomain).filter(Boolean);
  if (whitelist.length === 0) return { allowed: true };

  for (const d of whitelist) {
    if (hostnameMatchesDomain(hostname, d)) return { allowed: true };
  }

  return { allowed: false, reason: 'whitelist', domain: hostname };
}


