(function () {
  "use strict";

  if (window.__calmFeedBridge) return;
  window.__calmFeedBridge = true;

  const SOURCE = "calm-feed";
  // Public client id baked into x.com's own JavaScript. Not an account secret.
  // The logged-in session stays in the browser's cookies.
  const BEARER = "Bearer AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA";
  const LIST_PATH = "/i/api/1.1/mutes/keywords/list.json";
  const LIST_SIGN = "/1.1/mutes/keywords/list.json";
  const originalFetch = window.fetch.bind(window);
  let lastWords = null;

  function extractKeywords(data) {
    const lists = [];
    if (Array.isArray(data)) lists.push(data);
    if (data && Array.isArray(data.muted_keywords)) lists.push(data.muted_keywords);
    if (data && Array.isArray(data.keywords)) lists.push(data.keywords);
    if (!lists.length) return null;

    const words = [];
    const seen = new Set();
    for (const list of lists) {
      for (const item of list) {
        const word = typeof item === "string" ? item : item && (item.keyword || item.name);
        if (typeof word !== "string") continue;
        const trimmed = word.trim();
        const key = trimmed.toLocaleLowerCase();
        if (!trimmed || trimmed.length > 200 || seen.has(key)) continue;
        seen.add(key);
        words.push(trimmed);
      }
    }
    return words;
  }

  function publish(payload) {
    if (payload.ok && Array.isArray(payload.words)) lastWords = payload.words;
    window.postMessage(Object.assign({ source: SOURCE, type: "muted-words" }, payload), location.origin);
  }

  window.fetch = function (input, init) {
    return originalFetch(input, init).then(function (response) {
      try {
        const url = typeof input === "string" ? input : (input && input.url) || "";
        if (url.indexOf("/mutes/keywords/list") !== -1) {
          response.clone().json().then(function (data) {
            const words = extractKeywords(data);
            if (words) publish({ ok: true, words: words, via: "intercept" });
          }).catch(function () {});
        }
      } catch (err) {}
      return response;
    });
  };

  function csrf() {
    const match = document.cookie.match(/(?:^|; )ct0=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : "";
  }

  function transactionId(path, method) {
    const chunks = window.webpackChunk_twitter_responsive_web;
    if (!chunks || typeof chunks.push !== "function") {
      throw new Error("X has not finished loading");
    }
    let requireRef = null;
    chunks.push([[Math.floor(Math.random() * 1e9)], {}, function (req) {
      requireRef = req;
    }]);
    if (!requireRef || !requireRef.c) throw new Error("X request signing is unavailable");
    const modules = Object.keys(requireRef.c).map(function (key) { return requireRef.c[key]; });
    const cached = modules.find(function (mod) {
      return mod && mod.exports && typeof mod.exports.kc === "function";
    });
    if (!cached) throw new Error("X request signing is unavailable");
    return cached.exports.kc("https://x.com", path, method);
  }

  async function requestList(headers) {
    const response = await originalFetch(LIST_PATH, {
      credentials: "include",
      headers: headers,
      method: "GET",
    });
    if (!response.ok) {
      const error = new Error("X did not return muted words (" + response.status + "). Open Settings, Muted words, then sync again.");
      error.status = response.status;
      throw error;
    }
    const data = await response.json();
    const words = extractKeywords(data);
    if (!words) throw new Error("X returned a muted-word list Calm Timeline does not recognize");
    return words;
  }

  async function fetchList() {
    const token = csrf();
    if (!token) throw new Error("Log in to X, then sync again");
    const headers = {
      accept: "*/*",
      authorization: BEARER,
      "x-csrf-token": token,
      "x-twitter-active-user": "yes",
      "x-twitter-auth-type": "OAuth2Session",
      "x-twitter-client-language": document.documentElement.lang || "en",
    };
    try {
      return await requestList(headers);
    } catch (err) {
      if (!err || !err.status) throw err;
    }
    headers["x-client-transaction-id"] = await transactionId(LIST_SIGN, "GET");
    return requestList(headers);
  }

  window.addEventListener("message", function (event) {
    if (event.origin !== location.origin || event.source !== window) return;
    const data = event.data;
    if (!data || data.source !== SOURCE) return;
    if (data.type === "request-cached") {
      if (lastWords) publish({ ok: true, words: lastWords, via: "cache" });
      return;
    }
    if (data.type !== "sync-muted") return;
    fetchList().then(function (words) {
      publish({ ok: true, words: words, via: "api", requestId: data.requestId });
    }).catch(function (err) {
      publish({
        ok: false,
        error: err && err.message ? err.message : "Sync failed",
        requestId: data.requestId,
      });
    });
  });
})();
