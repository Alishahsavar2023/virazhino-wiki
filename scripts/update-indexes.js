const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const MANIFEST_PATH = path.join(DATA_DIR, 'manifest.json');
const INDEX_PATH = path.join(DATA_DIR, 'search-index.json');

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

// 1. Backup existing files
if (fs.existsSync(MANIFEST_PATH)) {
  fs.copyFileSync(MANIFEST_PATH, `${MANIFEST_PATH}.bak`);
}
if (fs.existsSync(INDEX_PATH)) {
  fs.copyFileSync(INDEX_PATH, `${INDEX_PATH}.bak`);
}

// 2. Load or initialize manifest.json
const manifest = readJsonSafe(MANIFEST_PATH, {
  site: {
    name: 'دانشنامه جامع موتورسواری ویراژینو',
    domain: 'https://virazhino.ir'
  },
  totalTargetItems: 24000,
  groups: [],
  categories: []
});

manifest.groups = Array.isArray(manifest.groups) ? manifest.groups : [];
manifest.categories = Array.isArray(manifest.categories) ? manifest.categories : [];

if (!manifest.groups.some(g => g.id === 'systems')) {
  manifest.groups.push({ id: 'systems', title: 'سیستم‌های فنی و ایمنی' });
}

if (!manifest.categories.some(c => c.id === 'brakes')) {
  manifest.categories.push({
    id: 'brakes',
    group: 'systems',
    title: 'سیستم ترمز و هیدرولیک',
    dir: 'data/brakes'
  });
}

fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

// 3. Collect all shard items for search-index.json
function collectShards(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectShards(full));
    else if (entry.name.endsWith('.json') && !['manifest.json', 'search-index.json'].includes(entry.name)) {
      out.push({ full, rel: full.slice(ROOT.length + 1).replace(/\\/g, '/') });
    }
  }
  return out;
}

const catTitleMap = new Map(manifest.categories.map(c => [c.id, c.title]));
const existingIndex = readJsonSafe(INDEX_PATH, []);
const byId = new Map(existingIndex.map(row => [row.id, row]));

for (const shard of collectShards(DATA_DIR)) {
  const items = readJsonSafe(shard.full, []);
  if (!Array.isArray(items)) continue;
  for (const it of items) {
    if (!it || !it.id || !it.title) continue;
    const prev = byId.get(it.id) || {};
    byId.set(it.id, {
      id: it.id,
      t: it.title,
      e: it.en || prev.e || '',
      c: catTitleMap.get(it.category) || prev.c || it.category || 'عمومی',
      l: it.level || prev.l || 'beginner',
      f: shard.rel,
      g: Array.isArray(it.tags) ? it.tags : (prev.g || [])
    });
  }
}

const finalIndex = Array.from(byId.values());
fs.writeFileSync(INDEX_PATH, JSON.stringify(finalIndex, null, 2) + '\n', 'utf8');

console.log(`Updated manifest.json and search-index.json (${finalIndex.length} total indexed items).`);
