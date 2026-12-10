(function (root) {
  "use strict";

  function lexicons() {
    if (root.CalmLexicons) return root.CalmLexicons;
    if (typeof require === "function") {
      root.CalmLexicons = require("./lexicons.js");
      return root.CalmLexicons;
    }
    throw new Error("Calm Timeline word lists did not load");
  }

  function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function cleanTerm(value) {
    return String(value || "")
      .replace(/[’‘]/g, "'")
      .trim()
      .toLocaleLowerCase();
  }

  function termRegex(term) {
    const normalized = cleanTerm(term);
    if (!normalized || normalized.length > 200) return null;
    const escaped = escapeRegExp(normalized).replace(/\s+/g, "\\s+");
    const startsWord = /^[\p{L}\p{N}]/u.test(normalized);
    const endsWord = /[\p{L}\p{N}]$/u.test(normalized);
    if (startsWord && endsWord) {
      return new RegExp("(?:^|[^\\p{L}\\p{N}])(?:" + escaped + ")(?=$|[^\\p{L}\\p{N}])", "iu");
    }
    return new RegExp(escaped, "iu");
  }

  function compile(words) {
    const matchers = [];
    const seen = new Set();
    for (const word of words) {
      const display = String(word || "").trim();
      const key = cleanTerm(display);
      if (!key || seen.has(key)) continue;
      const re = termRegex(display);
      if (!re) continue;
      seen.add(key);
      matchers.push({ word: display, re: re });
    }
    return matchers;
  }

  const compiledCache = new Map();

  function compileCached(words) {
    const key = words.map(cleanTerm).join("\n");
    const cached = compiledCache.get(key);
    if (cached) return cached;
    const matchers = compile(words);
    compiledCache.set(key, matchers);
    if (compiledCache.size > 12) compiledCache.clear();
    return matchers;
  }

  function findMatches(matchers, text) {
    const hits = [];
    for (const matcher of matchers) {
      if (matcher.re.test(text)) hits.push(matcher.word);
    }
    return hits;
  }

  function wordsFrom(value) {
    if (Array.isArray(value)) {
      return value.map(function (item) { return String(item).trim(); }).filter(Boolean);
    }
    return String(value || "")
      .split(/[\r\n,]+/)
      .map(function (item) { return item.trim(); })
      .filter(Boolean);
  }

  function normalizeText(raw) {
    return String(raw || "")
      .replace(/[’‘]/g, "'")
      .replace(/https?:\/\/\S+/gi, " ")
      .replace(/#(?=\p{L}|\p{N})/gu, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function countEmoji(text, emoji) {
    let count = 0;
    for (const symbol of emoji) {
      let from = 0;
      while (from < text.length) {
        const at = text.indexOf(symbol, from);
        if (at === -1) break;
        count += 1;
        from = at + symbol.length;
      }
    }
    return count;
  }

  function capsScore(text) {
    const letters = text.match(/\p{L}/gu) || [];
    if (!letters.length) return 0;
    let upper = 0;
    for (const letter of letters) {
      const up = letter.toLocaleUpperCase();
      const low = letter.toLocaleLowerCase();
      if (letter === up && letter !== low) upper += 1;
    }
    const ratio = upper / letters.length;
    let score = 0;
    if (letters.length >= 40 && ratio >= 0.6) score += 2;
    if (letters.length >= 80 && ratio >= 0.75) score += 2;
    return score;
  }

  function bookBody(names) {
    return (names || [])
      .slice()
      .sort(function (a, b) { return b.length - a.length; })
      .map(function (name) { return escapeRegExp(name).replace(/\s+/g, "\\s+"); })
      .join("|");
  }

  function verseRegex(books) {
    const body = bookBody(books);
    if (!body) return null;
    const prefix = "(?:(?:1st|2nd|3rd|[1-3])\\.?\\s*)?(?:(?:first|second|third|i{1,3})\\s+)?";
    const tail = "\\.?\\s+\\d{1,3}\\s*[:.\\u2013\\u2014]\\s*\\d{1,3}(?=$|[^\\p{L}\\p{N}])";
    return new RegExp("(?:^|[^\\p{L}\\p{N}])(" + prefix + "(?:" + body + ")" + tail + ")", "giu");
  }

  function chapterRegex(books) {
    const body = bookBody(books);
    if (!body) return null;
    const tail = "\\.?\\s+\\d{1,3}(?=$|[^\\p{L}\\p{N}:.\\u2013\\u2014])";
    return new RegExp("(?:^|[^\\p{L}\\p{N}])((?:" + body + ")" + tail + ")", "giu");
  }

  function numberedChapterRegex(books) {
    const body = bookBody(books);
    if (!body) return null;
    const prefix = "(?:1st|2nd|3rd|[1-3])\\.?\\s*";
    const tail = "\\.?\\s+\\d{1,3}(?=$|[^\\p{L}\\p{N}:.\\u2013\\u2014])";
    return new RegExp("(?:^|[^\\p{L}\\p{N}])(" + prefix + "(?:" + body + ")" + tail + ")", "giu");
  }

  function findPattern(re, text) {
    if (!re) return [];
    re.lastIndex = 0;
    const hits = [];
    let match;
    while ((match = re.exec(text))) {
      const found = match[1].replace(/\s+/g, " ").trim();
      if (found) hits.push(found);
      if (match.index === re.lastIndex) re.lastIndex += 1;
      if (hits.length >= 8) break;
    }
    re.lastIndex = 0;
    return hits;
  }

  function uniqueHits(items) {
    const seen = new Set();
    const out = [];
    for (const item of items) {
      const key = item.toLocaleLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
    return out;
  }

  let prepared = null;

  function preparedLists() {
    if (prepared) return prepared;
    const lists = lexicons();
    prepared = {
      baitStrong: compile(lists.baitStrong),
      politicalStrong: compile(lists.politicalStrong),
      politicalWeak: compile(lists.politicalWeak),
      hostile: compile(lists.hostile),
      hostileStrong: compile(lists.hostileStrong),
      antiAiStrong: compile(lists.antiAiStrong),
      antiAiTopic: compile(lists.antiAiTopic),
      religiousStrong: compile(lists.religiousStrong || []),
      religiousWeak: compile(lists.religiousWeak || []),
      religiousVerse: verseRegex(lists.religiousBooks),
      religiousChapter: chapterRegex(lists.religiousChapters),
      religiousNumbered: numberedChapterRegex(lists.religiousNumbered),
      cultureSlogans: compile(lists.cultureSlogans || []),
      cultureGender: compile(lists.cultureGender || []),
      cultureRace: compile(lists.cultureRace || []),
      cultureAbortion: compile(lists.cultureAbortion || []),
      cultureConflict: compile(lists.cultureConflict || []),
      ethnicSlurs: compile(lists.ethnicSlurs || []),
      commissionStrong: compile(lists.commissionStrong || []),
      baitEmoji: lists.baitEmoji,
    };
    return prepared;
  }

  const BAIT_RULES = {
    lenient: { phrases: 2, score: 6 },
    balanced: { phrases: 1, score: 4 },
    strict: { phrases: 1, score: 3 },
  };

  const HOSTILITY_RULES = { lenient: 4, balanced: 3, strict: 2 };

  function sensitivityOf(value) {
    if (value === "lenient" || value === "strict") return value;
    return "balanced";
  }

  function phraseSkip(value) {
    const skipped = new Set();
    for (const word of wordsFrom(value)) {
      const key = cleanTerm(word);
      if (key) skipped.add(key);
    }
    return skipped;
  }

  function dropSkipped(hits, skipped) {
    if (!skipped || !skipped.size) return hits;
    const kept = [];
    for (const hit of hits) {
      if (!skipped.has(cleanTerm(hit))) kept.push(hit);
    }
    return kept;
  }

  function cultureHits(lists, cfg, text, skipped) {
    if (cfg.useCultureWar === false) return [];
    const parts = [];
    if (cfg.useCultureSlogans !== false) parts.push(lists.cultureSlogans);
    if (cfg.useCultureGender !== false) parts.push(lists.cultureGender);
    if (cfg.useCultureRace !== false) parts.push(lists.cultureRace);
    if (cfg.useCultureAbortion !== false) parts.push(lists.cultureAbortion);
    if (cfg.useCultureConflict !== false) parts.push(lists.cultureConflict);
    let hits = [];
    for (const part of parts) hits = hits.concat(findMatches(part, text));
    return dropSkipped(hits, skipped);
  }

  function analyze(text, settings) {
    const defaults = root.CALM_DEFAULTS || {};
    const cfg = Object.assign({}, defaults, settings || {});
    const level = sensitivityOf(cfg.sensitivity);
    const original = String(text || "");
    const normalized = normalizeText(original);
    const groups = { muted: [], custom: [], bait: [], political: [], hostile: [], antiAi: [], religious: [], culture: [], commissions: [], slurs: [] };

    if (!normalized) {
      return { hide: false, reason: "", detail: "", groups: groups };
    }

    const lists = preparedLists();
    const skipped = phraseSkip(cfg.skipPhrases);
    if (cfg.useMutedWords !== false) {
      groups.muted = findMatches(compileCached(wordsFrom(cfg.mutedWords)), normalized);
    }
    if (cfg.useCustomWords !== false) {
      groups.custom = findMatches(compileCached(wordsFrom(cfg.customWords)), normalized);
    }
    if (cfg.useEthnicSlurs !== false) {
      groups.slurs = findMatches(lists.ethnicSlurs, normalized);
    }

    const baitPhrases = dropSkipped(findMatches(lists.baitStrong, normalized), skipped);
    groups.bait = baitPhrases;
    const emojiHits = countEmoji(original, lists.baitEmoji);
    const bangs = (original.match(/!/g) || []).length;
    let baitScore = baitPhrases.length * 2;
    if (emojiHits >= 3) baitScore += 1;
    if (emojiHits >= 6) baitScore += 1;
    if (bangs >= 3) baitScore += 1;
    if (bangs >= 6) baitScore += 1;
    baitScore += capsScore(original);

    const politicalStrong = dropSkipped(findMatches(lists.politicalStrong, normalized), skipped);
    const politicalWeak = dropSkipped(findMatches(lists.politicalWeak, normalized), skipped);
    groups.political = politicalStrong.concat(politicalWeak);
    const politicalScore = politicalStrong.length * 2 + politicalWeak.length;

    const hostile = dropSkipped(findMatches(lists.hostile, normalized), skipped);
    const hostileStrong = dropSkipped(findMatches(lists.hostileStrong, normalized), skipped);
    groups.hostile = hostileStrong.concat(hostile);
    const hostileScore = hostile.length + hostileStrong.length * 2;

    const antiStrong = dropSkipped(findMatches(lists.antiAiStrong, normalized), skipped);
    const antiTopic = dropSkipped(findMatches(lists.antiAiTopic, normalized), skipped);
    groups.antiAi = antiStrong.concat(antiTopic);
    let antiHit = antiStrong.length > 0;
    if (!antiHit && antiTopic.length) {
      if (level === "lenient") antiHit = hostileScore >= 2;
      else antiHit = hostileScore >= 1;
    }

    let citations = uniqueHits(
      findPattern(lists.religiousVerse, normalized)
        .concat(findPattern(lists.religiousNumbered, normalized))
        .concat(findPattern(lists.religiousChapter, normalized))
    );
    let religiousStrong = findMatches(lists.religiousStrong, normalized);
    let religiousWeak = findMatches(lists.religiousWeak, normalized);
    if (cfg.useReligious === false || cfg.useReligiousQuotes === false) {
      citations = [];
      religiousStrong = [];
    }
    if (cfg.useReligious === false || cfg.useReligiousWords === false) {
      religiousWeak = [];
    }
    citations = dropSkipped(citations, skipped);
    religiousStrong = dropSkipped(religiousStrong, skipped);
    religiousWeak = dropSkipped(religiousWeak, skipped);
    groups.religious = citations.concat(religiousStrong, religiousWeak);
    let religiousHit = citations.length > 0 || religiousStrong.length > 0;
    if (!religiousHit) {
      if (level === "strict") religiousHit = religiousWeak.length >= 1;
      else if (level === "lenient") religiousHit = religiousWeak.length >= 3;
      else religiousHit = religiousWeak.length >= 2;
    }

    const culture = cultureHits(lists, cfg, normalized, skipped);
    groups.culture = culture;
    const cultureHit = culture.length > 0;

    let commissions = [];
    if (cfg.useCommissions !== false) {
      commissions = dropSkipped(findMatches(lists.commissionStrong, normalized), skipped);
    }
    groups.commissions = commissions;
    const commissionHit = commissions.length > 0;

    let reason = "";
    let detail = "";

    if (groups.muted.length) {
      reason = "muted";
      detail = "Muted word: " + groups.muted[0];
    } else if (groups.custom.length) {
      reason = "custom";
      detail = "Your word: " + groups.custom[0];
    } else if (groups.slurs.length) {
      reason = "ethnic-slur";
      detail = "Ethnic slur: " + groups.slurs[0];
    } else if (!cfg.skipSoft) {
      const baitRule = BAIT_RULES[level];
      const baitHit = baitPhrases.length >= baitRule.phrases || baitScore >= baitRule.score;
      let toneHit = false;
      if (level === "lenient") toneHit = politicalScore >= 2 && hostileScore >= 2;
      else if (level === "strict") toneHit = politicalScore >= 1 && hostileScore >= 1;
      else toneHit = (politicalScore >= 2 && hostileScore >= 1) || (politicalScore >= 1 && hostileScore >= 2);
      const hostilityHit = hostileScore >= HOSTILITY_RULES[level] || (
        level !== "lenient" && hostileStrong.length > 0
      );

      if (cfg.useAntiAi !== false && antiHit) {
        reason = "anti-ai";
        detail = antiStrong.length ? "Anti-AI: " + antiStrong[0] : "Anti-AI";
      } else if (cfg.useReligious !== false && religiousHit) {
        reason = "religious";
        if (citations.length) detail = "Religious: " + citations[0];
        else if (religiousStrong.length) detail = "Religious: " + religiousStrong[0];
        else detail = "Religious tone";
      } else if (cfg.useCultureWar !== false && cultureHit) {
        reason = "culture-war";
        detail = "Culture war: " + culture[0];
      } else if (cfg.useCommissions !== false && commissionHit) {
        reason = "commissions";
        detail = "Commissions: " + commissions[0];
      } else if (cfg.useBait !== false && baitHit) {
        reason = "bait";
        detail = baitPhrases.length ? "Engagement bait: " + baitPhrases[0] : "Engagement bait";
      } else if (cfg.usePoliticalTone !== false && toneHit) {
        reason = "political-tone";
        detail = "Political hostility";
      } else if (cfg.useHostility && hostilityHit) {
        reason = "hostility";
        detail = "Hostile tone";
      }
    }

    return {
      hide: Boolean(reason),
      reason: reason,
      detail: detail,
      groups: groups,
    };
  }

  const api = { analyze: analyze, normalizeText: normalizeText, wordsFrom: wordsFrom };
  root.CalmFilter = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
