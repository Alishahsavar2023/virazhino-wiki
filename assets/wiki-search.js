(function (root) {
  function normalizeFa(input) {
    return String(input || "")
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, "")
      .replace(/\u200c|\u200f|\u200e/g, " ")
      .replace(/[يی]/g, "ی")
      .replace(/[كک]/g, "ک")
      .replace(/[^\p{L}\p{N}\s./-]+/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function scoreItem(item, queryNorm, tokens) {
    if (!queryNorm) return 1;

    const title = normalizeFa(item.title);
    const tags = normalizeFa(Array.isArray(item.tags) ? item.tags.join(" ") : "");
    const cat = normalizeFa(item.category);
    const catTitle = normalizeFa(item.categoryTitle);
    const summary = normalizeFa(item.summary);
    const en = normalizeFa(item.en);
    const blob = item.searchText
      ? normalizeFa(item.searchText)
      : normalizeFa(`${title} ${tags} ${cat} ${catTitle} ${summary} ${en}`);

    let score = 0;

    if (title === queryNorm) score += 300;
    else if (title.includes(queryNorm)) score += 170;

    if (tags.includes(queryNorm)) score += 110;
    if (catTitle.includes(queryNorm) || cat.includes(queryNorm)) score += 75;
    if (summary.includes(queryNorm)) score += 65;
    if (en.includes(queryNorm)) score += 50;
    if (blob.includes(queryNorm)) score += 40;

    let matchedTokens = 0;
    for (const token of tokens) {
      let hit = false;
      if (title.includes(token)) {
        score += 36;
        hit = true;
      }
      if (tags.includes(token)) {
        score += 24;
        hit = true;
      }
      if (catTitle.includes(token) || cat.includes(token)) {
        score += 18;
        hit = true;
      }
      if (summary.includes(token)) {
        score += 12;
        hit = true;
      }
      if (!hit && blob.includes(token)) {
        score += 8;
        hit = true;
      }
      if (hit) matchedTokens++;
    }

    if (tokens.length > 1 && matchedTokens === tokens.length) {
      score += 70;
    }

    return score;
  }

  function searchWikiItems(items, options) {
    const opts = options || {};
    const query = opts.query || "";
    const category = opts.category || "all";
    const level = opts.level || "all";

    const queryNorm = normalizeFa(query);
    const tokens = queryNorm ? queryNorm.split(" ").filter(Boolean) : [];

    const filtered = (Array.isArray(items) ? items : []).filter((item) => {
      if (!item) return false;
      if (category && category !== "all" && item.category !== category) return false;
      if (level && level !== "all" && item.level !== level) return false;
      return true;
    });

    if (!queryNorm) return filtered;

    return filtered
      .map((item) => ({ item, score: scoreItem(item, queryNorm, tokens) }))
      .filter((row) => row.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((row) => row.item);
  }

  const api = {
    normalizeFa: normalizeFa,
    searchWikiItems: searchWikiItems
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.VirazhinoSearch = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
