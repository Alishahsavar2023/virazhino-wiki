const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'manifest.json'), 'utf8'));
const seenIds = new Set();
let totalItems = 0;
let errors = 0;

for (const cat of manifest.categories) {
  const dirPath = path.join(ROOT, cat.dir);
  if (!fs.existsSync(dirPath)) {
    console.log(`[SKIP] پوشه هنوز ساخته نشده: ${cat.dir}`);
    continue;
  }
  const files = fs.readdirSync(dirPath).filter(f => f.endsWith('.json')).sort();
  for (const file of files) {
    const fullPath = path.join(dirPath, file);
    let items;
    try {
      items = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    } catch (e) {
      console.error(`[ERROR] JSON خراب در ${cat.dir}/${file}: ${e.message}`);
      errors++;
      continue;
    }
    if (!Array.isArray(items)) {
      console.error(`[ERROR] فایل باید آرایه باشد: ${cat.dir}/${file}`);
      errors++;
      continue;
    }
    items.forEach((item, idx) => {
      totalItems++;
      if (!item.id || !item.title || !item.summary || !item.fullText) {
        console.error(`[ERROR] فیلد اجباری خالی در ${cat.dir}/${file} ردیف ${idx + 1}`);
        errors++;
      }
      if (seenIds.has(item.id)) {
        console.error(`[DUPLICATE] آی‌دی تکراری: ${item.id} در ${cat.dir}/${file}`);
        errors++;
      }
      seenIds.add(item.id);
    });
  }
}

console.log(`\n✅ بررسی تمام شد. مجموع مدخل‌ها: ${totalItems} | خطاها: ${errors}`);
if (errors > 0) process.exit(1);
