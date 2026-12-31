const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const root = process.cwd();
const dataDir = path.join(root, "data");
const manifestPath = path.join(dataDir, "manifest.json");

const allowedCategories = new Set();
if (fs.existsSync(manifestPath)) {
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const cats = Array.isArray(manifest) ? manifest : manifest.categories || [];
    for (const c of cats) {
      if (typeof c === "string") allowedCategories.add(c);
      else if (c && (c.id || c.slug)) allowedCategories.add(c.id || c.slug);
    }
  } catch (err) {
    console.error("manifest.json parse error:", err.message);
  }
}

const shardFiles = [];
function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (
      entry.name.endsWith(".json") &&
      !["manifest.json", "search-index.json"].includes(entry.name) &&
      !entry.name.endsWith(".bak")
    ) {
      shardFiles.push(full);
    }
  }
}
walk(dataDir);

const allIds = new Set();
const duplicateIds = [];
const corruptFiles = [];
const unknownCategories = new Set();
const parsedShards = [];
let totalEntries = 0;

for (const file of shardFiles) {
  let items;
  try {
    items = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (err) {
    corruptFiles.push({ file: path.relative(root, file), error: err.message });
    continue;
  }
  if (!Array.isArray(items)) continue;

  parsedShards.push({ file, items });

  for (const item of items) {
    totalEntries++;
    if (!item || !item.id) continue;
    const id = String(item.id).trim();
    if (allIds.has(id)) duplicateIds.push({ id, file: path.relative(root, file) });
    else allIds.add(id);

    if (item.category && allowedCategories.size > 0 && !allowedCategories.has(item.category)) {
      unknownCategories.add(item.category);
    }
  }
}

// Clean dangling relatedIds inside valid shard files
let prunedRelatedIds = 0;
for (const { file, items } of parsedShards) {
  let modified = false;
  for (const item of items) {
    if (item && Array.isArray(item.relatedIds)) {
      const before = item.relatedIds.length;
      item.relatedIds = item.relatedIds.filter((rid) => allIds.has(String(rid).trim()));
      if (item.relatedIds.length !== before) {
        prunedRelatedIds += before - item.relatedIds.length;
        modified = true;
      }
    }
  }
  if (modified) {
    fs.writeFileSync(file, JSON.stringify(items, null, 2) + "\n", "utf8");
  }
}

console.log(
  JSON.stringify(
    {
      shardFilesCount: shardFiles.length,
      totalEntries,
      uniqueIds: allIds.size,
      duplicateIdsCount: duplicateIds.length,
      prunedRelatedIds,
      corruptFilesCount: corruptFiles.length,
      unknownCategories: Array.from(unknownCategories),
      corruptFiles,
      duplicateIds: duplicateIds.slice(0, 20)
    },
    null,
    2
  )
);

if (corruptFiles.length > 0) {
  console.error("Fix corrupt shard files before running build.");
  process.exit(1);
}

for (const scriptName of ["update-indexes.js", "build-pages.js"]) {
  const sp = path.join(root, "scripts", scriptName);
  if (fs.existsSync(sp)) {
    execSync(`node "${sp}"`, { stdio: "inherit" });
  }
}
