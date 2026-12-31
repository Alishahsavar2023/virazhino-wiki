const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const root = process.cwd();
const inputArg = process.argv[2] || "imports/raw-source.json";
const shardSize = Math.max(1, Number(process.argv[3] || 30));
const inputPath = path.join(root, inputArg);

if (!fs.existsSync(inputPath)) {
  console.error("Input file not found:", inputPath);
  process.exit(1);
}

let raw;
try {
  raw = JSON.parse(fs.readFileSync(inputPath, "utf8"));
} catch (err) {
  console.error("Invalid JSON in input file:", err.message);
  process.exit(1);
}

if (!Array.isArray(raw)) {
  console.error("Raw source must be a JSON array.");
  process.exit(1);
}

const existingIds = new Set();
const corruptFiles = [];

function collectIds(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectIds(full);
    } else if (
      entry.name.endsWith(".json") &&
      !["manifest.json", "search-index.json"].includes(entry.name)
    ) {
      try {
        const data = JSON.parse(fs.readFileSync(full, "utf8"));
        if (Array.isArray(data)) {
          data.forEach((item) => item && item.id && existingIds.add(String(item.id).trim()));
        }
      } catch (err) {
        corruptFiles.push({ file: path.relative(root, full), error: err.message });
      }
    }
  }
}

collectIds(path.join(root, "data"));

const candidates = [];
let skippedMissingOrDuplicate = 0;

for (const item of raw) {
  if (!item || !item.id || !item.category || !item.title || !item.fullText) {
    skippedMissingOrDuplicate++;
    continue;
  }
  const id = String(item.id).trim();
  if (existingIds.has(id)) {
    skippedMissingOrDuplicate++;
    continue;
  }
  existingIds.add(id);

  const fullText = String(item.fullText).trim();
  candidates.push({
    id,
    category: String(item.category).trim(),
    level: item.level || "intermediate",
    title: String(item.title).trim(),
    en: item.en ? String(item.en).trim() : "",
    tags: Array.isArray(item.tags) ? item.tags.map((t) => String(t).trim()).filter(Boolean) : [],
    hook: item.hook ? String(item.hook).trim() : "",
    factCard: item.factCard ? String(item.factCard).trim() : "",
    summary: item.summary ? String(item.summary).trim() : fullText.slice(0, 180).trim(),
    fullText,
    example: item.example ? String(item.example).trim() : "",
    tips: Array.isArray(item.tips) ? item.tips : [],
    warning: item.warning ? String(item.warning).trim() : "",
    specs: item.specs ? String(item.specs).trim() : "",
    relatedIds: Array.isArray(item.relatedIds) ? item.relatedIds.map((r) => String(r).trim()) : [],
    faq: Array.isArray(item.faq) ? item.faq : [],
    shopLink: item.shopLink || "https://virazhino.ir"
  });
}

// Prune dangling relatedIds that do not resolve to any known entry
let prunedRelatedCount = 0;
const grouped = new Map();

for (const entry of candidates) {
  const validRelated = entry.relatedIds.filter((rid) => existingIds.has(rid));
  prunedRelatedCount += entry.relatedIds.length - validRelated.length;
  entry.relatedIds = validRelated;

  if (!grouped.has(entry.category)) grouped.set(entry.category, []);
  grouped.get(entry.category).push(entry);
}

let createdFiles = 0;
for (const [category, items] of grouped.entries()) {
  const catDir = path.join(root, "data", category);
  fs.mkdirSync(catDir, { recursive: true });

  const existingFiles = fs.readdirSync(catDir).filter((f) => f.endsWith(".json")).length;

  for (let i = 0; i < items.length; i += shardSize) {
    const chunk = items.slice(i, i + shardSize);
    const shardIndex = String(existingFiles + Math.floor(i / shardSize) + 1).padStart(2, "0");
    const outFile = path.join(catDir, `${category}-bulk-${shardIndex}.json`);
    fs.writeFileSync(outFile, JSON.stringify(chunk, null, 2) + "\n", "utf8");
    createdFiles++;
  }
}

console.log(
  JSON.stringify(
    {
      importedEntries: candidates.length,
      skippedMissingOrDuplicate,
      prunedRelatedCount,
      createdShardFiles: createdFiles,
      corruptShardFiles: corruptFiles
    },
    null,
    2
  )
);

for (const scriptName of ["update-indexes.js", "build-pages.js"]) {
  const scriptPath = path.join(root, "scripts", scriptName);
  if (fs.existsSync(scriptPath)) {
    execSync(`node "${scriptPath}"`, { stdio: "inherit" });
  }
}
