const fs = require("fs");
const path = require("path");

const rootDir = path.join(__dirname, "..");
const indexPath = path.join(rootDir, "data", "search-index.json");
const outPath = path.join(rootDir, "sitemap.xml");
const baseUrl = "https://virazhino.ir/wiki/";

const items = JSON.parse(fs.readFileSync(indexPath, "utf8"));
const urls = [
  `  <url>\n    <loc>${baseUrl}</loc>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>`
];

for (const item of items) {
  const loc = `${baseUrl}#item=${encodeURIComponent(item.id)}`;
  urls.push(
    `  <url>\n    <loc>${loc}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`
  );
}

const xml =
  `<?xml version="1.0" encoding="UTF-8"?>\n` +
  `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  `${urls.join("\n")}\n` +
  `</urlset>\n`;

fs.writeFileSync(outPath, xml, "utf8");
console.log(`🗺️ sitemap.xml با ${items.length + 1} آدرس ساخته شد.`);
