(function () {
  "use strict";

  if (globalThis.__calmFeedContent) return;
  globalThis.__calmFeedContent = true;

  const SOURCE = "calm-feed";
  const RESERVED = new Set([
    "home", "explore", "search", "settings", "i", "compose", "notifications",
    "messages", "tos", "privacy", "share", "intent", "hashtag",
  ]);

  let settings = Object.assign({}, CALM_DEFAULTS);
  let allowHandles = new Set();
  let pendingHidden = 0;
  let pendingLog = [];
  let pendingTimer = 0;
  let scanTimer = 0;
  let settingsEpoch = "0";
  let hiddenTotal = 0;
  let lastSeen = 0;

  function filteringAllowed() {
    const path = location.pathname;
    return !(
      path.startsWith("/messages") ||
      path.startsWith("/settings") ||
      path.startsWith("/i/flow") ||
      path.startsWith("/i/jf") ||
      path.startsWith("/account")
    );
  }

  function rebuildAllow() {
    allowHandles = new Set();
    for (const item of CalmFilter.wordsFrom(settings.allowHandles)) {
      const handle = item.replace(/^@/, "").trim().toLocaleLowerCase();
      if (handle) allowHandles.add(handle);
    }
  }

  function sanitizeWords(words) {
    if (!Array.isArray(words) || words.length > 2000) return null;
    const clean = [];
    const seen = new Set();
    for (const word of words) {
      if (typeof word !== "string") return null;
      const trimmed = word.trim();
      const key = trimmed.toLocaleLowerCase();
      if (!trimmed || trimmed.length > 200 || seen.has(key)) continue;
      seen.add(key);
      clean.push(trimmed);
    }
    return clean;
  }

  function storeMuted(words) {
    const clean = sanitizeWords(words);
    if (!clean) return;
    settings.mutedWords = clean;
    settings.mutedSyncedAt = Date.now();
    settings.mutedSyncError = "";
    chrome.storage.local.set({
      mutedWords: clean,
      mutedSyncedAt: settings.mutedSyncedAt,
      mutedSyncError: "",
    });
  }

  function requestMutedWords() {
    return new Promise(function (resolve) {
      const requestId = Math.random().toString(36).slice(2);
      const timer = setTimeout(function () {
        finish({ ok: false, error: "X did not answer. Refresh the page and try again." });
      }, 8000);

      function onMessage(event) {
        if (event.origin !== location.origin) return;
        const data = event.data;
        if (!data || data.source !== SOURCE || data.type !== "muted-words") return;
        if (data.requestId !== requestId) return;
        if (data.ok) finish({ ok: true, words: data.words || [] });
        else finish({ ok: false, error: data.error || "Sync failed" });
      }

      function finish(result) {
        clearTimeout(timer);
        window.removeEventListener("message", onMessage);
        resolve(result);
      }

      window.addEventListener("message", onMessage);
      window.postMessage({ source: SOURCE, type: "sync-muted", requestId: requestId }, location.origin);
    });
  }

  async function syncMutedWords() {
    const result = await requestMutedWords();
    if (result.ok) {
      storeMuted(result.words);
      return { ok: true, count: settings.mutedWords.length };
    }
    settings.mutedSyncError = result.error;
    settings.mutedSyncAttemptAt = Date.now();
    chrome.storage.local.set({
      mutedSyncError: result.error,
      mutedSyncAttemptAt: settings.mutedSyncAttemptAt,
    });
    return result;
  }

  function maybeAutoSync() {
    if (!settings.useMutedWords) return;
    const age = Date.now() - (settings.mutedSyncedAt || 0);
    const sinceTry = Date.now() - (settings.mutedSyncAttemptAt || 0);
    if (age < 6 * 60 * 60 * 1000) return;
    if (settings.mutedSyncError && sinceTry < 30 * 60 * 1000) return;
    settings.mutedSyncAttemptAt = Date.now();
    chrome.storage.local.set({ mutedSyncAttemptAt: settings.mutedSyncAttemptAt });
    syncMutedWords();
  }

  function bump(count, entry) {
    pendingHidden += count;
    if (entry) pendingLog.push(entry);
    clearTimeout(pendingTimer);
    pendingTimer = setTimeout(function () {
      const hidden = pendingHidden;
      const entries = pendingLog;
      pendingHidden = 0;
      pendingLog = [];
      if (!hidden && !entries.length) return;
      try {
        const sent = chrome.runtime.sendMessage({ type: "stats-add", hidden: hidden, entries: entries });
        if (sent && typeof sent.catch === "function") sent.catch(function () {});
      } catch (err) {}
    }, 400);
  }

  function fallbackId(handle, text) {
    const raw = (handle || "") + "|" + (text || "").slice(0, 120);
    let hash = 0;
    for (let i = 0; i < raw.length; i += 1) hash = (hash * 31 + raw.charCodeAt(i)) >>> 0;
    return "x" + hash.toString(36);
  }

  function postLink(article) {
    function read(link) {
      const href = link.getAttribute("href") || "";
      const match = href.match(/\/([A-Za-z0-9_]{1,15})\/status\/(\d+)/);
      if (!match || RESERVED.has(match[1].toLowerCase())) return null;
      return {
        id: match[2],
        handle: match[1],
        url: "https://x.com/" + match[1] + "/status/" + match[2],
      };
    }
    const links = article.querySelectorAll('a[href*="/status/"]');
    for (const link of links) {
      if (link.closest("article") !== article) continue;
      const found = read(link);
      if (found) return found;
    }
    for (const link of links) {
      const found = read(link);
      if (found) return found;
    }
    return null;
  }

  function ownNodes(article, selector) {
    const nodes = [];
    for (const node of article.querySelectorAll(selector)) {
      if (node.closest("article") !== article) continue;
      nodes.push(node);
    }
    return nodes;
  }

  function nodeText(node) {
    const rendered = (node.innerText || "").trim();
    if (rendered) return rendered;
    return (node.textContent || "").trim();
  }

  function articleText(article) {
    const primary = ownNodes(article, '[data-testid="tweetText"]');
    if (primary.length) {
      return primary.map(nodeText).filter(function (text) {
        return text.trim();
      }).join("\n");
    }

    let best = "";
    const blocks = ownNodes(article, 'div[dir="auto"][lang], div[lang]');
    for (const node of blocks) {
      if (node.querySelector("article, button, time")) continue;
      const text = nodeText(node);
      if (text.length > best.length && text.length < 4000) best = text;
    }
    return best;
  }

  function findPosts() {
    const posts = [];
    const seen = new Set();
    const nodes = document.querySelectorAll('article, [role="article"]');
    for (const article of nodes) {
      if (seen.has(article)) continue;
      const promoted = article.closest('[data-testid="placementTracking"]');
      const status = article.querySelector('a[href*="/status/"]');
      if (!promoted && !status) continue;
      seen.add(article);
      posts.push(article);
    }
    return posts;
  }

  function authorHandle(article) {
    for (const link of article.querySelectorAll("a[href]")) {
      if (link.closest("article") !== article) continue;
      const href = link.getAttribute("href") || "";
      const match = href.match(/^\/([A-Za-z0-9_]{1,15})\/?$/);
      if (!match) continue;
      const handle = match[1].toLocaleLowerCase();
      if (RESERVED.has(handle)) continue;
      return handle;
    }
    return "";
  }

  function isPromoted(article) {
    if (article.closest('[data-testid="placementTracking"]')) return true;
    const socials = article.querySelectorAll('[data-testid="socialContext"]');
    for (const social of socials) {
      if (social.closest("article") !== article) continue;
      if (/promoted|^ad$/i.test((social.textContent || "").trim())) return true;
    }
    return false;
  }

  function rootFor(article) {
    if (article.parentElement && article.parentElement.closest("article")) return article;
    return article.closest('[data-testid="cellInnerDiv"]') || article;
  }

  function clearHide(root) {
    root.removeAttribute("data-calm-state");
    root.removeAttribute("data-calm-detail");
    root.style.removeProperty("display");
    root.style.removeProperty("height");
    root.style.removeProperty("min-height");
    root.style.removeProperty("max-height");
    root.style.removeProperty("margin");
    root.style.removeProperty("padding");
    root.style.removeProperty("overflow");
    const bar = root.querySelector(":scope > .calm-feed-bar");
    if (bar) bar.remove();
  }

  function applyHide(article, root, fingerprint, detail, source) {
    const fresh = root.dataset.calmState !== "hidden";
    root.dataset.calmState = "hidden";
    root.dataset.calmDetail = detail;
    root.style.setProperty("display", "none", "important");
    root.style.setProperty("height", "0", "important");
    root.style.setProperty("min-height", "0", "important");
    root.style.setProperty("max-height", "0", "important");
    root.style.setProperty("margin", "0", "important");
    root.style.setProperty("padding", "0", "important");
    root.style.setProperty("overflow", "hidden", "important");
    const bar = root.querySelector(":scope > .calm-feed-bar");
    if (bar) bar.remove();
    if (fresh && article.dataset.calmCounted !== fingerprint) {
      article.dataset.calmCounted = fingerprint;
      const link = postLink(article);
      const snippet = ((source && source.text) || "").replace(/\s+/g, " ").trim().slice(0, 180);
      const handle = (link && link.handle) || (source && source.handle) || "";
      bump(1, {
        id: link ? link.id : fallbackId(handle, snippet),
        url: link ? link.url : "",
        handle: handle,
        text: snippet,
        reason: detail || "Filtered",
      });
    }
  }

  function restoreAll() {
    for (const node of document.querySelectorAll('[data-calm-state="hidden"]')) clearHide(node);
  }

  function consider(article) {
    try {
      const rough = (article.textContent || "").replace(/\s+/g, " ").trim();
      if (article.dataset.calmRough === rough && article.dataset.calmEpoch === settingsEpoch) return;

      const text = articleText(article);
      const handle = authorHandle(article);
      const fingerprint = handle + "\n" + text;
      const root = rootFor(article);
      article.dataset.calmRough = rough;
      article.dataset.calmEpoch = settingsEpoch;
      root.dataset.calmFp = fingerprint;

      const decision = CalmFilter.analyze(text, Object.assign({}, settings, {
        skipSoft: Boolean(handle) && allowHandles.has(handle),
      }));
      const promoted = settings.hidePromoted && isPromoted(article);
      const hide = promoted || decision.hide;
      if (!hide) {
        clearHide(root);
        return;
      }
      const detail = promoted && !decision.hide ? "Promoted" : decision.detail;
      applyHide(
        article,
        root,
        fingerprint,
        detail || "Filtered",
        { handle: handle, text: text }
      );
    } catch (err) {}
  }

  function scan() {
    if (!settings.enabled || !filteringAllowed()) {
      lastSeen = 0;
      restoreAll();
      return;
    }
    const articles = findPosts();
    lastSeen = articles.length;
    for (const article of articles) consider(article);
    const chip = document.getElementById("calm-feed-count");
    if (chip) chip.remove();
  }

  function scheduleScan() {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scan, 80);
  }

  function watch() {
    const observer = new MutationObserver(scheduleScan);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    window.addEventListener("popstate", scheduleScan);
    setInterval(scheduleScan, 2000);
  }

  window.addEventListener("message", function (event) {
    if (event.origin !== location.origin) return;
    const data = event.data;
    if (!data || data.source !== SOURCE || data.type !== "muted-words") return;
    if (data.requestId || !data.ok) return;
    storeMuted(data.words || []);
  });

  chrome.runtime.onMessage.addListener(function (message, _sender, sendResponse) {
    if (!message) return;
    if (message.type === "status") {
      sendResponse({
        ok: true,
        enabled: !!settings.enabled,
        filtering: filteringAllowed(),
        seen: lastSeen,
        hiddenOnPage: document.querySelectorAll('[data-calm-state="hidden"]').length,
        hiddenTotal: hiddenTotal,
      });
      return;
    }
    if (message.type !== "sync-muted") return;
    syncMutedWords().then(sendResponse).catch(function (err) {
      sendResponse({ ok: false, error: err && err.message ? err.message : "Sync failed" });
    });
    return true;
  });

  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area !== "local") return;
    if (Object.prototype.hasOwnProperty.call(changes, "hiddenTotal")) {
      hiddenTotal = Number(changes.hiddenTotal.newValue) || 0;
    }
    const keys = Object.keys(changes).filter(function (key) {
      return key !== "hiddenTotal" && key !== "discardLog" && key !== "updateCheckedAt" && key !== "updateRemoteVersion" && key !== "updateDismissedVersion";
    });
    if (!keys.length) return;
    settingsEpoch = String(Number(settingsEpoch) + 1);
    for (const key of keys) settings[key] = changes[key].newValue;
    rebuildAllow();
    scheduleScan();
  });

  chrome.storage.local.get(CALM_DEFAULTS).then(function (stored) {
    settings = Object.assign({}, CALM_DEFAULTS, stored);
    hiddenTotal = Number(stored.hiddenTotal) || 0;
    rebuildAllow();
    watch();
    scan();
    window.postMessage({ source: SOURCE, type: "request-cached" }, location.origin);
    maybeAutoSync();
  });
})();
