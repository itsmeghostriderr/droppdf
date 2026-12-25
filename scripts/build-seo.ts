import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  ENCODE_SUBTOOL_ROUTES,
  getAllPublicRoutes,
  getSearchableRoutes,
  PAGE_ROUTES,
  POPULAR_TOOL_ROUTES,
  TOOL_ROUTES,
} from '../src/config/routes.ts';
import { absoluteUrl, SITE_NAME, SITE_URL } from '../src/config/site.ts';
import { buildToolJsonLd, getToolPageContent } from '../src/content/toolPages.ts';

const root = path.resolve(import.meta.dirname, '..');
const publicDir = path.join(root, 'public');
const distDir = path.join(root, 'dist');
const mode = process.argv[2] || '--all';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeXml(str: string): string {
  return escapeHtml(str).replace(/'/g, '&apos;');
}

function md5(content: Buffer | string): string {
  return crypto.createHash('md5').update(content).digest('hex');
}

export function buildSitemapXml(lastmod = new Date().toISOString().slice(0, 10)): string {
  const routes = getAllPublicRoutes();
  const urls = routes
    .map(
      (r) => `  <url>\n    <loc>${escapeXml(absoluteUrl(r.path))}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function buildRobotsTxt(): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /app',
    'Disallow: /selftest',
    'Disallow: /simulate-ring',
    '',
    `Sitemap: ${absoluteUrl('/sitemap.xml')}`,
    '',
  ].join('\n');
}

export function buildAdsTxt(): string {
  return 'google.com, pub-8385819584363142, DIRECT, f08c47fec0942fa0\n';
}

function buildHeadTags(opts: {
  title: string;
  description: string;
  canonical?: string;
  noindex?: boolean;
  jsonLd?: Record<string, unknown>;
}): string {
  const ogImage = absoluteUrl('/og-default.png');
  const robots = opts.noindex ? 'noindex, nofollow' : 'index, follow';
  const tags = [
    `<title>${escapeHtml(opts.title)}</title>`,
    `<meta name="description" content="${escapeHtml(opts.description)}" />`,
    `<meta name="robots" content="${robots}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`,
    `<meta property="og:title" content="${escapeHtml(opts.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(opts.description)}" />`,
    `<meta property="og:image" content="${escapeHtml(ogImage)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(opts.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(opts.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(ogImage)}" />`,
  ];
  if (!opts.noindex && opts.canonical) {
    tags.push(`<meta property="og:url" content="${escapeHtml(opts.canonical)}" />`);
    tags.push(`<link rel="canonical" href="${escapeHtml(opts.canonical)}" />`);
  }
  if (opts.jsonLd) {
    tags.push(
      `<script id="droppdf-page-jsonld" type="application/ld+json">${JSON.stringify(opts.jsonLd)}</script>`,
    );
  }
  return tags.join('\n    ');
}

function replaceHead(template: string, newHeadTags: string): string {
  return template
    .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
    .replace(/<meta\s+name="description"[^>]*>\s*/gi, '')
    .replace(/<meta\s+name="robots"[^>]*>\s*/gi, '')
    .replace(/<meta\s+property="og:[^"]+"[^>]*>\s*/gi, '')
    .replace(/<meta\s+name="twitter:[^"]+"[^>]*>\s*/gi, '')
    .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, '')
    .replace(/<script\s+id="droppdf-page-jsonld"[\s\S]*?<\/script>\s*/gi, '')
    .replace('</head>', `    ${newHeadTags}\n  </head>`);
}

function buildStatic404Html(): string {
  const routesJson = JSON.stringify(getSearchableRoutes()).replace(/</g, '\\u003c');
  const popularLinks = POPULAR_TOOL_ROUTES.map(
    (t) =>
      `<a href="${escapeHtml(t.path)}" style="display:block;padding:12px 14px;border:1px solid #d7e3e1;border-radius:12px;background:#ffffff;color:#142220;text-decoration:none;font-weight:600;font-size:14px;">${escapeHtml(t.name)}<span style="display:block;font-weight:400;font-size:12px;color:#526663;margin-top:2px;">${escapeHtml(t.path)}</span></a>`,
  ).join('\n          ');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Page Not Found | ${escapeHtml(SITE_NAME)}</title>
    <meta name="description" content="The requested DropPDF page could not be found. Search available offline PDF, image, and Encode tools." />
    <meta name="robots" content="noindex, nofollow" />
    <meta name="theme-color" content="#0F9D8A" />
    <link rel="icon" type="image/svg+xml" href="/icon.svg" />
    <style>
      body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#F3F7F6;color:#142220;}
      header{border-bottom:1px solid #d7e3e1;background:rgba(255,255,255,0.88);padding:14px 20px;display:flex;align-items:center;justify-content:space-between;}
      main{max-width:820px;margin:0 auto;padding:56px 20px;text-align:center;}
      input{width:100%;max-width:480px;box-sizing:border-box;padding:11px 14px;border-radius:12px;border:1px solid #c6d7d4;font-size:14px;background:#fff;color:#142220;}
      .results{max-width:480px;margin:12px auto 0;text-align:left;background:#fff;border:1px solid #d7e3e1;border-radius:12px;overflow:hidden;display:none;}
      .results a{display:block;padding:10px 14px;border-top:1px solid #edf3f2;color:#142220;text-decoration:none;font-size:13px;}
      .results a:first-child{border-top:0;}
      .results a:hover{background:#f0f8f7;}
      .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-top:16px;text-align:left;}
      .btn{display:inline-block;margin-top:28px;padding:10px 20px;border-radius:10px;background:#0B7A6B;color:#fff;text-decoration:none;font-weight:600;font-size:14px;}
    </style>
  </head>
  <body>
    <header>
      <a href="/" style="font-weight:700;font-size:18px;color:#142220;text-decoration:none;">${escapeHtml(SITE_NAME)}</a>
      <a href="/" style="font-size:13px;font-weight:600;color:#0B7A6B;text-decoration:none;">Back to Home</a>
    </header>
    <main>
      <div style="font-size:48px;font-weight:800;color:#0F9D8A;line-height:1;">404</div>
      <h1 style="font-size:28px;margin:12px 0 8px;">Page not found</h1>
      <p style="font-size:14px;color:#526663;max-width:480px;margin:0 auto 24px;">That address does not match a ${escapeHtml(SITE_NAME)} page or tool. Search below or open a popular tool.</p>
      <input id="route-search" type="search" placeholder="Search tools, docs, or Encode utilities..." aria-label="Search tools" />
      <div id="route-results" class="results"></div>
      <h2 style="font-size:13px;text-transform:uppercase;letter-spacing:0.06em;color:#526663;margin:36px 0 0;">Popular tools</h2>
      <div class="grid">
          ${popularLinks}
      </div>
      <a class="btn" href="/">Back to Home</a>
    </main>
    <script>
      (function () {
        var routes = ${routesJson};
        var input = document.getElementById('route-search');
        var box = document.getElementById('route-results');
        if (!input || !box) return;
        input.addEventListener('input', function () {
          var q = input.value.trim().toLowerCase();
          if (!q) { box.style.display = 'none'; box.innerHTML = ''; return; }
          var matches = routes.filter(function (r) {
            return r.name.toLowerCase().indexOf(q) !== -1 || r.path.toLowerCase().indexOf(q) !== -1 || r.description.toLowerCase().indexOf(q) !== -1;
          }).slice(0, 10);
          box.style.display = 'block';
          if (matches.length === 0) {
            box.innerHTML = '<div style="padding:12px 14px;font-size:13px;color:#526663;">No matching pages found.</div>';
            return;
          }
          box.innerHTML = matches.map(function (m) {
            return '<a href="' + m.path + '"><strong>' + m.name + '</strong> <span style="color:#526663;font-family:monospace;font-size:11px;">' + m.path + '</span></a>';
          }).join('');
        });
      })();
    </script>
  </body>
</html>
`;
}

function buildPrerenderMarkup(opts: {
  h1: string;
  description: string;
  extraLinks?: Array<{ href: string; label: string }>;
  note?: string;
}): string {
  const linksHtml = (opts.extraLinks || [])
    .map(
      (l) =>
        `<li><a href="${escapeHtml(l.href)}" style="color:#0B7A6B;text-decoration:underline;">${escapeHtml(l.label)}</a></li>`,
    )
    .join('\n          ');
  return `<div style="max-width:960px;margin:0 auto;padding:48px 20px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#142220;">
        <header style="margin-bottom:32px;display:flex;gap:16px;align-items:center;">
          <a href="/" style="font-weight:700;font-size:18px;color:#142220;text-decoration:none;">${escapeHtml(SITE_NAME)}</a>
          <a href="/docs" style="font-size:13px;color:#526663;text-decoration:none;">Docs</a>
          <a href="/download" style="font-size:13px;color:#526663;text-decoration:none;">Download</a>
          <a href="/encode" style="font-size:13px;color:#526663;text-decoration:none;">Encode</a>
          <a href="/app" style="font-size:13px;color:#0B7A6B;font-weight:600;text-decoration:none;">Open App</a>
        </header>
        <main>
          <h1 style="font-size:32px;line-height:1.2;margin:0 0 12px;">${escapeHtml(opts.h1)}</h1>
          <p style="font-size:16px;line-height:1.6;color:#526663;max-width:680px;margin:0 0 24px;">${escapeHtml(opts.description)}</p>
          ${opts.note ? `<p style="font-size:13px;color:#0B7A6B;font-weight:600;">${escapeHtml(opts.note)}</p>` : ''}
          ${linksHtml ? `<ul style="display:flex;flex-wrap:wrap;gap:12px 20px;list-style:none;padding:0;margin:24px 0 0;font-size:14px;">\n          ${linksHtml}\n          </ul>` : ''}
        </main>
      </div>`;
}

function writeFileEnsureDir(filePath: string, content: string) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

function runPreBuild() {
  fs.mkdirSync(publicDir, { recursive: true });
  writeFileEnsureDir(path.join(publicDir, 'sitemap.xml'), buildSitemapXml());
  writeFileEnsureDir(path.join(publicDir, 'robots.txt'), buildRobotsTxt());
  writeFileEnsureDir(path.join(publicDir, 'ads.txt'), buildAdsTxt());
  writeFileEnsureDir(path.join(publicDir, '404.html'), buildStatic404Html());
  console.log(`SEO pre-build wrote sitemap.xml, robots.txt, ads.txt, and 404.html for ${SITE_URL}`);
}

function runPostBuild() {
  const templatePath = path.join(distDir, 'index.html');
  if (!fs.existsSync(templatePath)) {
    throw new Error('dist/index.html not found — run vite build first.');
  }
  const baseTemplate = fs.readFileSync(templatePath, 'utf8');
  const precacheAdditions: Array<{ url: string; revision: string }> = [];

  const emitPage = (
    relOutPath: string,
    html: string,
    addToSwPrecache: boolean,
  ) => {
    const absPath = path.join(distDir, relOutPath);
    writeFileEnsureDir(absPath, html);
    if (addToSwPrecache) {
      precacheAdditions.push({
        url: relOutPath.replace(/\\/g, '/'),
        revision: md5(html),
      });
    }
  };

  // 1) App & internal shells (NO prerender, NOINDEX, no AdSense script)
  const stripAdSenseScript = (html: string) =>
    html.replace(
      /<script[^>]+src="https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js[^"]*"[^>]*><\/script>\s*/gi,
      '',
    );
  const shellPages = [
    { rel: 'app/index.html', title: `Workspace | ${SITE_NAME}`, desc: 'DropPDF local workspace.' },
    { rel: 'selftest/index.html', title: `Self-Test | ${SITE_NAME}`, desc: 'Internal self-test suite.' },
    { rel: 'simulate-ring/index.html', title: `Ring Simulator | ${SITE_NAME}`, desc: 'Radial ring simulator.' },
  ];
  for (const s of shellPages) {
    const head = buildHeadTags({ title: s.title, description: s.desc, noindex: true });
    emitPage(s.rel, stripAdSenseScript(replaceHead(baseTemplate, head)), true);
  }

  // 2) Real static 404 page
  emitPage('404.html', buildStatic404Html(), false);

  // 3) Prerendered / (dist/index.html)
  const homeHead = buildHeadTags({
    title: PAGE_ROUTES.home.title,
    description: PAGE_ROUTES.home.description,
    canonical: absoluteUrl('/'),
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: SITE_NAME,
      url: absoluteUrl('/'),
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'All',
      description: PAGE_ROUTES.home.description,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    },
  });
  const homeMarkup = buildPrerenderMarkup({
    h1: PAGE_ROUTES.home.h1,
    description: PAGE_ROUTES.home.description,
    note: `Every one of the ${TOOL_ROUTES.length} tools works offline. Files never leave your device.`,
    extraLinks: TOOL_ROUTES.map((t) => ({ href: t.path, label: t.name })),
  });
  emitPage(
    'index.html',
    replaceHead(baseTemplate, homeHead).replace('<div id="root"></div>', `<div id="root">${homeMarkup}</div>`),
    false, // index.html is already in Workbox precache
  );

  // 4) /docs, /download, /about, /privacy, /terms, /contact
  const staticPageKeys = ['docs', 'download', 'about', 'privacy', 'terms', 'contact'] as const;
  for (const pageKey of staticPageKeys) {
    const page = PAGE_ROUTES[pageKey];
    const head = buildHeadTags({
      title: page.title,
      description: page.description,
      canonical: absoluteUrl(page.path),
    });
    const markup = buildPrerenderMarkup({
      h1: page.h1,
      description: page.description,
      extraLinks: POPULAR_TOOL_ROUTES.map((t) => ({ href: t.path, label: t.name })),
    });
    emitPage(
      `${pageKey}/index.html`,
      replaceHead(baseTemplate, head).replace('<div id="root"></div>', `<div id="root">${markup}</div>`),
      true,
    );
  }

  // 5) /tools/<slug> (all tools)
  for (const tool of TOOL_ROUTES) {
    const content = getToolPageContent(tool.id);
    const head = buildHeadTags({
      title: tool.title,
      description: tool.description,
      canonical: absoluteUrl(tool.path),
      jsonLd: buildToolJsonLd(tool),
    });
    const related = TOOL_ROUTES.filter((r) => r.category === tool.category && r.id !== tool.id).slice(0, 6);
    const markup = buildPrerenderMarkup({
      h1: tool.h1,
      description: content.subtitle,
      note: '100% offline processing — your files never leave your device.',
      extraLinks: related.map((r) => ({ href: r.path, label: r.name })),
    });
    emitPage(
      `tools/${tool.slug}/index.html`,
      replaceHead(baseTemplate, head).replace('<div id="root"></div>', `<div id="root">${markup}</div>`),
      true,
    );
  }

  // 6) /encode and /encode/<slug> (HTML metadata prerendered; heavy Encode JS/CSS chunks stay excluded from SW precache!)
  const encodeHead = buildHeadTags({
    title: PAGE_ROUTES.encode.title,
    description: PAGE_ROUTES.encode.description,
    canonical: absoluteUrl('/encode'),
  });
  const encodeMarkup = buildPrerenderMarkup({
    h1: PAGE_ROUTES.encode.h1,
    description: PAGE_ROUTES.encode.description,
    note: 'Online website page — requires an internet connection to open. Inputs are processed locally in your browser.',
    extraLinks: ENCODE_SUBTOOL_ROUTES.map((s) => ({ href: s.path, label: s.name })),
  });
  emitPage(
    'encode/index.html',
    replaceHead(baseTemplate, encodeHead).replace('<div id="root"></div>', `<div id="root">${encodeMarkup}</div>`),
    false, // keep /encode out of offline SW precache
  );

  for (const sub of ENCODE_SUBTOOL_ROUTES) {
    const head = buildHeadTags({
      title: sub.title,
      description: sub.description,
      canonical: absoluteUrl(sub.path),
    });
    const markup = buildPrerenderMarkup({
      h1: sub.h1,
      description: sub.description,
      note: 'Online website page — requires an internet connection to open. Inputs are processed locally in your browser.',
      extraLinks: [{ href: '/encode', label: 'All Encode tools' }],
    });
    emitPage(
      `encode/${sub.slug}/index.html`,
      replaceHead(baseTemplate, head).replace('<div id="root"></div>', `<div id="root">${markup}</div>`),
      false, // keep /encode out of offline SW precache
    );
  }

  // 7) Ensure sitemap/robots/ads.txt exist in dist/
  writeFileEnsureDir(path.join(distDir, 'sitemap.xml'), buildSitemapXml());
  writeFileEnsureDir(path.join(distDir, 'robots.txt'), buildRobotsTxt());
  writeFileEnsureDir(path.join(distDir, 'ads.txt'), buildAdsTxt());

  // 8) Update dist/sw.js precache manifest with the small prerendered offline public HTML files + app shell HTML
  //    and point NavigationRoute fallback at app/index.html with strict allowlist/denylist.
  const swPath = path.join(distDir, 'sw.js');
  if (fs.existsSync(swPath)) {
    let sw = fs.readFileSync(swPath, 'utf8');
    // Update index.html revision since dist/index.html was prerendered
    const newIndexRev = md5(fs.readFileSync(path.join(distDir, 'index.html')));
    sw = sw.replace(/\{url:"index\.html",revision:"[^"]+"\}/, `{url:"index.html",revision:"${newIndexRev}"}`);

    const additionsStr = precacheAdditions
      .map((e) => `{url:"${e.url}",revision:"${e.revision}"}`)
      .join(',');
    if (additionsStr) {
      sw = sw.replace(/precacheAndRoute\(\[([\s\S]*?)\]/, (match, inner: string) => {
        const filtered = precacheAdditions.filter((e) => !inner.includes(`url:"${e.url}"`));
        if (filtered.length === 0) return match;
        const toAdd = filtered.map((e) => `{url:"${e.url}",revision:"${e.revision}"}`).join(',');
        return `precacheAndRoute([${inner}${inner.trim().length > 0 ? ',' : ''}${toAdd}]`;
      });
    }
    sw = sw.replace(
      /createHandlerBoundToURL\("index\.html"\)/,
      'createHandlerBoundToURL("app/index.html")',
    );
    fs.writeFileSync(swPath, sw, 'utf8');
  }

  console.log(
    `SEO post-build prerendered ${1 + staticPageKeys.length + TOOL_ROUTES.length + 1 + ENCODE_SUBTOOL_ROUTES.length} public pages + 3 noindex app shells + 404.html (added ${precacheAdditions.length} HTML entries to SW precache).`,
  );
}

if (mode === '--pre') {
  runPreBuild();
} else if (mode === '--post') {
  runPostBuild();
} else if (mode === '--all') {
  runPreBuild();
  runPostBuild();
}
