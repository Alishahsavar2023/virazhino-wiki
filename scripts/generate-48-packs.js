const fs = require("fs");
const path = require("path");

const root = process.cwd();
const importsDir = path.join(root, "imports");
const manifestPath = path.join(root, "data", "manifest.json");
const perFile = Math.max(1, Number(process.argv[2] || 200));

fs.mkdirSync(importsDir, { recursive: true });

const defaultCategories = [
  "terms",
  "brake-system",
  "drive-train",
  "electrical-cooling",
  "riding-skills",
  "chassis-tires-suspension",
  "gear-safety",
  "fluids-spark-octane",
  "intake-exhaust-filters",
  "security-luggage-mounts",
  "touring-camping",
  "laws-buying-guide",
  "electric-scooters",
  "parts-brands-fake-guide",
  "detailing-garage-tools",
  "maintenance",
  "search-trends-faq",
  "mechanics",
  "brands-models-world",
  "history-trivia",
  "engines-tuning",
  "diagnostics-sensors",
  "commuter-delivery",
  "custom-culture"
];

let categories = [...defaultCategories];
if (fs.existsSync(manifestPath)) {
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const rawCats = Array.isArray(manifest) ? manifest : manifest.categories || [];
    const parsed = rawCats
      .map((c) => (typeof c === "string" ? c : c && (c.id || c.slug)))
      .filter(Boolean);
    if (parsed.length > 0) {
      categories = Array.from(new Set([...parsed, ...defaultCategories]));
    }
  } catch (_) {}
}

// Normalize to exactly 24 categories for 24 x 2 = 48 pack files
const base24 = categories.slice(0, 24);
while (base24.length < 24) {
  base24.push(defaultCategories[base24.length % defaultCategories.length]);
}

const tracks = ["core", "troubleshooting"];
const levels = ["beginner", "intermediate", "pro"];

let packCounter = 0;
let totalEntries = 0;

for (let cIdx = 0; cIdx < base24.length; cIdx++) {
  const category = base24[cIdx];

  for (let tIdx = 0; tIdx < tracks.length; tIdx++) {
    packCounter++;
    const track = tracks[tIdx];
    const codeNum = String(packCounter).padStart(2, "0");
    const fileName = `pack-${codeNum}-${category}-${track}.json`;
    const items = [];

    for (let i = 0; i < perFile; i++) {
      const id = `p${codeNum}-${category}-${track}-${String(i + 1).padStart(4, "0")}`;
      const level = levels[(i + tIdx) % levels.length];
      const title =
        track === "core"
          ? `مرجع جامع ${category} — بخش ${i + 1}`
          : `عیب‌یابی و تطبیق ${category} — مورد ${i + 1}`;
      const fullText =
        `مقالهٔ استاندارد دانشنامهٔ ویراژینو برای دستهٔ ${category} (${track}). ` +
        `پوشش اصول فنی، علائم خطا، معیارهای انتخاب قطعه، چک‌لیست ایمنی و لینک‌سازی به فروشگاه virazhino.ir.`;

      items.push({
        id,
        category,
        level,
        title,
        en: `Virazhino ${category} ${track} Guide #${i + 1}`,
        tags: [category, track, "ویراژینو", "دانشنامه موتورسیکلت"],
        hook: `مهم‌ترین نکتهٔ پنهان در ${category} (${track}) چیست؟`,
        factCard: `اصل ${category}: تطابق با دفترچهٔ سازنده و سرویس به‌موقع`,
        summary: fullText.slice(0, 180),
        fullText,
        example: `در بازرسی دوره‌ای یا قبل از سفر بین‌شهری، وضعیت ${category} را کنترل کن.`,
        tips: [
          "از ابزار و گشتاور استاندارد استفاده کن.",
          "اصالت قطعات مصرفی را پیش از نصب بررسی کن."
        ],
        warning: "نصب غیراصولی یا نادیده گرفتن علائم هشدار ایمنی را کاهش می‌دهد.",
        specs: `Pack: ${codeNum}/48 | Category: ${category} | Track: ${track}`,
        relatedIds: [],
        faq: [
          {
            q: `چطور از سلامت ${category} مطمئن شویم؟`,
            a: "با بررسی دوره‌ای، رعایت استاندارد دفترچه و رفع سریع علائم غیرعادی."
          }
        ],
        shopLink: "https://virazhino.ir"
      });
    }

    const outPath = path.join(importsDir, fileName);
    fs.writeFileSync(outPath, JSON.stringify(items, null, 2) + "\n", "utf8");
    totalEntries += items.length;
  }
}

console.log(`DONE: Generated ${packCounter} pack files (${totalEntries} total entries) in imports/`);
