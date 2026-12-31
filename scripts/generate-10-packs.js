const fs = require("fs");
const path = require("path");

const root = process.cwd();
const importsDir = path.join(root, "imports");
const perPack = Math.max(1, Number(process.argv[2] || 250));

fs.mkdirSync(importsDir, { recursive: true });

const packs = [
  { file: "pack-01-terms-mechanics.json", cats: ["terms", "mechanics"] },
  { file: "pack-02-brakes-chassis.json", cats: ["brake-system", "chassis-tires-suspension"] },
  { file: "pack-03-drivetrain-fluids.json", cats: ["drive-train", "fluids-spark-octane"] },
  { file: "pack-04-electrical-intake.json", cats: ["electrical-cooling", "intake-exhaust-filters"] },
  { file: "pack-05-skills-gear.json", cats: ["riding-skills", "gear-safety"] },
  { file: "pack-06-maintenance-tools.json", cats: ["maintenance", "detailing-garage-tools"] },
  { file: "pack-07-luggage-touring.json", cats: ["security-luggage-mounts", "touring-camping"] },
  { file: "pack-08-buying-ev.json", cats: ["laws-buying-guide", "electric-scooters"] },
  { file: "pack-09-parts-brands.json", cats: ["parts-brands-fake-guide", "brands-models-world"] },
  { file: "pack-10-faq-history.json", cats: ["search-trends-faq", "history-trivia"] }
];

const levels = ["beginner", "intermediate", "pro"];

function buildEntry(packIdx, i, category) {
  const code = `p${String(packIdx + 1).padStart(2, "0")}-${category}-${String(i + 1).padStart(4, "0")}`;
  const level = levels[i % levels.length];
  const title = `راهنمای تخصصی ${category} — بخش ${i + 1}`;
  const fullText =
    `مرجع فنی دسته ${category} برای موتورسیکلت‌های شهری و جاده‌ای. ` +
    `بررسی علائم فرسودگی، اصول انتخاب قطعهٔ سازگار با دفترچهٔ سازنده، تنظیمات ایمنی و کنترل دوره‌ای پیش از سفر.`;

  return {
    id: code,
    category,
    level,
    title,
    en: `Virazhino ${category} Technical Guide #${i + 1}`,
    tags: [category, "ویراژینو", "دانشنامه موتورسیکلت", "سئو"],
    hook: `مهم‌ترین خطای رایج در ${category} در سواری روزمره چیست؟`,
    factCard: `اصل کلیدی ${category}: تطابق با دفترچهٔ سازنده و بازرسی منظم`,
    summary: fullText.slice(0, 180),
    fullText,
    example: `در سرویس دوره‌ای یا پیش از سفر بین‌شهری، وضعیت مرتبط با ${category} را کنترل کن.`,
    tips: [
      "از ابزار و مشخصات اعلامی سازنده استفاده کن.",
      "نتیجهٔ سرویس و کیلومتر را ثبت کن."
    ],
    warning: "نصب غیراصولی یا استفاده از قطعهٔ نامعتبر می‌تواند ایمنی را کاهش دهد.",
    specs: `Category: ${category} | Pack: ${packIdx + 1}/10`,
    relatedIds: [],
    faq: [
      {
        q: `آیا بررسی ${category} در سرویس دوره‌ای ضروری است؟`,
        a: "بله؛ پیشگیری همیشه کم‌هزینه‌تر و ایمن‌تر از تعمیر اضطراری است."
      }
    ],
    shopLink: "https://virazhino.ir"
  };
}

let totalGenerated = 0;

packs.forEach((pack, pIdx) => {
  const items = [];
  for (let i = 0; i < perPack; i++) {
    const cat = pack.cats[i % pack.cats.length];
    items.push(buildEntry(pIdx, i, cat));
  }
  const outPath = path.join(importsDir, pack.file);
  fs.writeFileSync(outPath, JSON.stringify(items, null, 2) + "\n", "utf8");
  totalGenerated += items.length;
  console.log(`Generated ${pack.file} (${items.length} items)`);
});

console.log(`DONE: 10 files, ${totalGenerated} total entries in imports/`);
