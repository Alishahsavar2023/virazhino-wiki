const fs = require("fs");
const path = require("path");

const root = process.cwd();
const dataDir = path.join(root, "data");
const outIndexPath = path.join(dataDir, "search-index.json");
const manifestPath = path.join(dataDir, "manifest.json");

function normalizeFa(input = "") {
  return String(input)
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/\u200c|\u200f|\u200e/g, " ")
    .replace(/[يی]/g, "ی")
    .replace(/[كک]/g, "ک")
    .replace(/[^\p{L}\p{N}\s./-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const SYNONYM_GROUPS = [
  [
    "روغن موتور",
    "روغن",
    "موتور",
    "ویسکوزیته",
    "10w40",
    "10w-40",
    "20w50",
    "20w-50",
    "jaso",
    "ma2",
    "ma",
    "api",
    "سنتتیک",
    "نیمه سنتتیک",
    "روانکار",
    "تعویض روغن"
  ],
  ["لنت", "ترمز", "دیسکی", "کفشکی", "abs", "کالیپر", "روغن ترمز", "افت ترمز"],
  ["شمع", "جرقه", "ایریدیوم", "کویل", "وایر", "اکتان", "احتراق"],
  ["زنجیر", "خورشیدی", "دنده", "کیت زنجیر", "انتقال قدرت", "درایو"],
  ["لاستیک", "تایر", "فیلتر هوا", "باطری", "باتری", "سوخت", "انژکتور", "کاربراتور"]
];

const NORMALIZED_GROUPS = SYNONYM_GROUPS.map((g) => g.map(normalizeFa));

function expandSynonyms(normText) {
  const extra = new Set();
  for (const group of NORMALIZED_GROUPS) {
    if (group.some((term) => term && normText.includes(term))) {
      for (const term of group) extra.add(term);
    }
  }
  return Array.from(extra).join(" ");
}

function walkShards(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkShards(full, acc);
    } else if (
      entry.name.endsWith(".json") &&
      !["manifest.json", "search-index.json"].includes(entry.name) &&
      !entry.name.endsWith(".bak")
    ) {
      acc.push(full);
    }
  }
  return acc;
}

function readManifestCategories() {
  const map = new Map();
  if (!fs.existsSync(manifestPath)) return map;
  try {
    const raw = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const list = Array.isArray(raw) ? raw : raw.categories || [];
    for (const c of list) {
      if (typeof c === "string") map.set(c, c);
      else if (c && (c.id || c.slug)) {
        const key = String(c.id || c.slug).trim();
        map.set(key, String(c.title || c.name || key).trim());
      }
    }
  } catch (_) {}
  return map;
}

const catTitles = readManifestCategories();
const shardFiles = walkShards(dataDir);
const byId = new Map();
const corrupt = [];

for (const file of shardFiles) {
  let arr;
  try {
    arr = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (err) {
    corrupt.push({ file: path.relative(root, file), error: err.message });
    continue;
  }
  if (!Array.isArray(arr)) continue;

  for (const item of arr) {
    if (!item || !item.id || !item.title) continue;
    const id = String(item.id).trim();
    const category = String(item.category || path.basename(path.dirname(file)) || "terms").trim();
    const categoryTitle = catTitles.get(category) || category;
    const tags = Array.isArray(item.tags)
      ? item.tags.map((t) => String(t).trim()).filter(Boolean)
      : [];
    const faqText = Array.isArray(item.faq)
      ? item.faq.map((f) => `${f?.q || ""} ${f?.a || ""}`).join(" ")
      : "";
    const tipsText = Array.isArray(item.tips) ? item.tips.join(" ") : String(item.tips || "");

    const summary = String(
      item.summary || item.hook || item.factCard || item.fullText || ""
    )
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 220);

    const rawBlob = [
      id,
      category,
      categoryTitle,
      item.level || "",
      item.title || "",
      item.en || "",
      tags.join(" "),
      item.hook || "",
      item.factCard || "",
      summary,
      item.fullText || "",
      item.example || "",
      tipsText,
      item.warning || "",
      item.specs || "",
      faqText
    ].join(" ");

    const normBlob = normalizeFa(rawBlob);
    const searchText = `${normBlob} ${expandSynonyms(normBlob)}`.trim();

    const record = {
      id,
      category,
      categoryTitle,
      level: String(item.level || "intermediate").trim(),
      title: String(item.title).trim(),
      en: item.en ? String(item.en).trim() : "",
      tags,
      summary,
      specs: item.specs ? String(item.specs).trim() : "",
      relatedIds: Array.isArray(item.relatedIds)
        ? item.relatedIds.map((r) => String(r).trim()).filter(Boolean)
        : [],
      shopLink: item.shopLink || "https://virazhino.ir",
      url: `items/${id}.html`,
      searchText
    };

    const prev = byId.get(id);
    if (!prev || record.searchText.length > prev.searchText.length) {
      byId.set(id, record);
    }
  }
}

const allIds = new Set(byId.keys());
const indexList = Array.from(byId.values()).map((entry) => ({
  ...entry,
  relatedIds: entry.relatedIds.filter((rid) => allIds.has(rid))
}));

fs.mkdirSync(dataDir, { recursive: true });
fs.writeFileSync(outIndexPath, JSON.stringify(indexList, null, 2) + "\n", "utf8");

console.log(
  JSON.stringify(
    {
      shardsScanned: shardFiles.length,
      corruptShardsCount: corrupt.length,
      corruptShards: corrupt,
      indexedEntries: indexList.length,
      output: "data/search-index.json"
    },
    null,
    2
  )
);
