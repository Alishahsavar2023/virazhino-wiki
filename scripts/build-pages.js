const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const OUT_DIR = path.join(ROOT, 'items');
const SITE_URL = 'https://virazhino.ir/wiki';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function collectJsonFiles(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...collectJsonFiles(full));
    else if (entry.name.endsWith('.json') && !['manifest.json', 'search-index.json'].includes(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

const allItems = [];
const byId = new Map();

for (const file of collectJsonFiles(DATA_DIR)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (Array.isArray(parsed)) {
      for (const it of parsed) {
        if (it && it.id && it.title) {
          allItems.push(it);
          byId.set(it.id, it);
        }
      }
    }
  } catch (err) {
    console.warn('Skipped invalid JSON:', file, err.message);
  }
}

for (const it of allItems) {
  const url = `${SITE_URL}/items/${encodeURIComponent(it.id)}.html`;
  const graph = [
    {
      '@type': 'TechArticle',
      headline: it.title,
      description: it.summary || '',
      inLanguage: 'fa-IR',
      keywords: (it.tags || []).join(', '),
      mainEntityOfPage: url
    }
  ];
  if (Array.isArray(it.faq) && it.faq.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: it.faq.map(f => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a }
      }))
    });
  }

  const tipsHtml = Array.isArray(it.tips) && it.tips.length
    ? `<ul>${it.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`
    : (it.tips ? `<p>${esc(it.tips)}</p>` : '');

  const faqHtml = Array.isArray(it.faq) && it.faq.length
    ? it.faq.map(f => `<details open><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')
    : '';

  const relHtml = Array.isArray(it.relatedIds) && it.relatedIds.length
    ? it.relatedIds
        .map(rid => byId.get(rid))
        .filter(Boolean)
        .map(r => `<a class="rel" href="./${encodeURIComponent(r.id)}.html">${esc(r.title)}</a>`)
        .join('')
    : '';

  const html = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(it.title)} | دانشنامه ویراژینو</title>
  <meta name="description" content="${esc(it.summary || it.title)}" />
  <link rel="canonical" href="${url}" />
  <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })}</script>
  <style>
    body { margin:0; font-family: Tahoma, sans-serif; background:#03060f; color:#f4f8ff; line-height:1.95; padding:24px 16px 60px; }
    main { max-width:860px; margin:0 auto; background:#0a132b; border:1px solid #00e5ff66; border-radius:20px; padding:24px; }
    h1 { color:#fff; margin-top:0; }
    .box { background:#112046; border-right:4px solid #00e5ff; padding:12px 14px; border-radius:12px; margin:12px 0; }
    .warn { border-right-color:#ff1744; background:#2b0d1e; }
    .rel { display:inline-block; margin:6px 0 6px 8px; padding:8px 12px; border-radius:10px; background:#152854; color:#00e5ff; text-decoration:none; border:1px solid #00e5ff55; }
    .actions a { display:inline-block; margin:14px 0 0 8px; padding:10px 16px; border-radius:12px; text-decoration:none; font-weight:bold; background:#00a8ff; color:#02101e; }
    .actions a.red { background:#ff1744; color:#fff; }
  </style>
</head>
<body>
  <main>
    <h1>${esc(it.title)}</h1>
    ${it.en ? `<p style="color:#00e5ff;font-size:13px;">${esc(it.en)}</p>` : ''}
    ${it.summary ? `<div class="box">${esc(it.summary)}</div>` : ''}
    ${it.fullText ? `<p style="white-space:pre-line;">${esc(it.fullText)}</p>` : ''}
    ${it.example ? `<div class="box"><strong>مثال واقعی:</strong> ${esc(it.example)}</div>` : ''}
    ${tipsHtml ? `<h2>نکات طلایی</h2>${tipsHtml}` : ''}
    ${it.warning ? `<div class="box warn"><strong>هشدار ایمنی:</strong> ${esc(it.warning)}</div>` : ''}
    ${it.specs ? `<p style="color:#00e5ff;"><strong>مشخصات:</strong> ${esc(it.specs)}</p>` : ''}
    ${faqHtml ? `<h2>سوالات پرتکرار</h2>${faqHtml}` : ''}
    ${relHtml ? `<h2>مطالب مرتبط</h2><div>${relHtml}</div>` : ''}
    <div class="actions">
      <a href="../index.html">بازگشت به صفحه اصلی دانشنامه</a>
      <a class="red" href="${esc(it.shopLink || 'https://virazhino.ir')}">فروشگاه ویراژینو</a>
    </div>
  </main>
</body>
</html>`;

  fs.writeFileSync(path.join(OUT_DIR, `${it.id}.html`), html, 'utf8');
}

const sitemapUrls = [
  `  <url>\n    <loc>${SITE_URL}/</loc>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>`,
  ...allItems.map(it =>
    `  <url>\n    <loc>${SITE_URL}/items/${encodeURIComponent(it.id)}.html</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`
  )
];

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls.join('\n')}\n</urlset>\n`;
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemapXml, 'utf8');

console.log(`Built ${allItems.length} static SEO pages in /items and updated sitemap.xml`);
