const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'manifest.json'), 'utf8'));
const index = [];

for (const cat of manifest.categories) {
  const dirPath = path.join(ROOT, cat.dir);
  if (!fs.existsSync(dirPath)) continue;
  const files = fs.readdirSync(dirPath).filter(f => f.endsWith('.json')).sort();
  for (const file of files) {
    const items = JSON.parse(fs.readFileSync(path.join(dirPath, file), 'utf8'));
    for (const item of items) {
      index.push({
        id: item.id,
        c: cat.id,
        f: `${cat.dir}/${file}`,
        l: item.level || 'beginner',
        t: item.title,
        e: item.en || '',
        g: item.tags || []
      });
    }
  }
}

fs.writeFileSync(
  path.join(ROOT, 'data', 'search-index.json'),
  JSON.stringify(index),
  'utf8'
);
console.log(`🚀 search-index.json با ${index.length} مدخل ساخته شد.`);
