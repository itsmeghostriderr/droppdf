import { absoluteUrl, SITE_NAME } from '../config/site';

export interface PageMetaInput {
  title: string;
  description: string;
  path?: string;
  canonicalUrl?: string;
  ogImage?: string;
  noindex?: boolean;
  jsonLd?: Record<string, unknown>;
}

function upsertMeta(selector: string, attrs: Record<string, string>) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    document.head.appendChild(el);
  }
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v);
  }
}

function upsertLink(rel: string, href: string) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function applyPageMeta(input: PageMetaInput): void {
  if (typeof document === 'undefined') return;
  const canonical = input.canonicalUrl || absoluteUrl(input.path || '/');
  const ogImg = input.ogImage || absoluteUrl('/og-default.png');
  const robots = input.noindex ? 'noindex, nofollow' : 'index, follow';

  document.title = input.title;

  upsertMeta('meta[name="description"]', { name: 'description', content: input.description });
  upsertMeta('meta[name="robots"]', { name: 'robots', content: robots });

  upsertMeta('meta[property="og:type"]', { property: 'og:type', content: 'website' });
  upsertMeta('meta[property="og:site_name"]', { property: 'og:site_name', content: SITE_NAME });
  upsertMeta('meta[property="og:title"]', { property: 'og:title', content: input.title });
  upsertMeta('meta[property="og:description"]', { property: 'og:description', content: input.description });
  upsertMeta('meta[property="og:url"]', { property: 'og:url', content: canonical });
  upsertMeta('meta[property="og:image"]', { property: 'og:image', content: ogImg });

  upsertMeta('meta[name="twitter:card"]', { name: 'twitter:card', content: 'summary_large_image' });
  upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: input.title });
  upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description', content: input.description });
  upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image', content: ogImg });

  if (input.noindex) {
    const existingCanonical = document.head.querySelector('link[rel="canonical"]');
    if (existingCanonical) existingCanonical.remove();
  } else {
    upsertLink('canonical', canonical);
  }

  const ldId = 'droppdf-page-jsonld';
  const prevLd = document.getElementById(ldId);
  if (input.jsonLd) {
    const script = prevLd || document.createElement('script');
    script.id = ldId;
    script.setAttribute('type', 'application/ld+json');
    script.textContent = JSON.stringify(input.jsonLd);
    if (!prevLd) document.head.appendChild(script);
  } else if (prevLd) {
    prevLd.remove();
  }
}
