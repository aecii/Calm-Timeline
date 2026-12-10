importScripts("defaults.js");

const UPDATE_URL = "https://raw.githubusercontent.com/aecii/Calm-Timeline/main/manifest.json";
const UPDATE_INTERVAL_MS = 12 * 60 * 60 * 1000;

function versionParts(value) {
  const match = String(value || "").match(/^(\d{1,4})\.(\d{1,4})\.(\d{1,4})$/);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function versionNewer(remote, local) {
  const next = versionParts(remote);
  const current = versionParts(local);
  if (!next || !current) return false;
  for (let i = 0; i < 3; i += 1) {
    if (next[i] > current[i]) return true;
    if (next[i] < current[i]) return false;
  }
  return false;
}

function checkForUpdate(force) {
  return chrome.storage.local.get({
    updateCheckedAt: 0,
    updateRemoteVersion: "",
  }).then(function (stored) {
    const now = Date.now();
    if (!force && stored.updateCheckedAt && now - stored.updateCheckedAt < UPDATE_INTERVAL_MS) {
      return stored;
    }
    return fetch(UPDATE_URL, { cache: "no-store" }).then(function (response) {
      if (!response.ok) throw new Error("status");
      return response.json();
    }).then(function (remote) {
      const remoteVersion = remote && typeof remote.version === "string" ? remote.version : "";
      const available = versionNewer(remoteVersion, chrome.runtime.getManifest().version);
      const next = {
        updateCheckedAt: now,
        updateRemoteVersion: available ? remoteVersion : "",
      };
      return chrome.storage.local.set(next).then(function () {
        return Object.assign({}, stored, next);
      });
    }).catch(function () {
      return chrome.storage.local.set({
        updateCheckedAt: now - UPDATE_INTERVAL_MS + 60 * 60 * 1000,
      }).then(function () {
        return stored;
      });
    });
  });
}

chrome.runtime.onInstalled.addListener(async function () {
  const stored = await chrome.storage.local.get(null);
  const missing = {};
  for (const key of Object.keys(CALM_DEFAULTS)) {
    if (!Object.prototype.hasOwnProperty.call(stored, key)) missing[key] = CALM_DEFAULTS[key];
  }
  if (Object.keys(missing).length) await chrome.storage.local.set(missing);
  chrome.alarms.create("calm-update", { periodInMinutes: 720 });
  checkForUpdate(true);
});

chrome.alarms.onAlarm.addListener(function (alarm) {
  if (alarm && alarm.name === "calm-update") checkForUpdate(true);
});

chrome.alarms.create("calm-update", { periodInMinutes: 720 });
checkForUpdate(false);

const LOG_LIMIT = 200;
let writeChain = Promise.resolve();

function cleanEntry(entry) {
  if (!entry || typeof entry !== "object") return null;
  const id = typeof entry.id === "string" ? entry.id.trim().slice(0, 40) : "";
  if (!id) return null;
  const url = typeof entry.url === "string" ? entry.url.trim() : "";
  const safeUrl = /^https:\/\/x\.com\/[A-Za-z0-9_]{1,15}\/status\/\d+$/.test(url) ? url : "";
  const handle = typeof entry.handle === "string" ? entry.handle.replace(/[^\w]/g, "").slice(0, 15) : "";
  const text = typeof entry.text === "string" ? entry.text.replace(/\s+/g, " ").trim().slice(0, 180) : "";
  const reason = typeof entry.reason === "string" && entry.reason.trim()
    ? entry.reason.trim().slice(0, 120)
    : "Filtered";
  return { id: id, url: safeUrl, handle: handle, text: text, reason: reason, at: Date.now() };
}

function saveDiscarded(entries) {
  const clean = [];
  const batch = Array.isArray(entries) ? entries.slice(0, 50) : [];
  for (const entry of batch) {
    const item = cleanEntry(entry);
    if (item) clean.push(item);
  }
  if (!clean.length) return Promise.resolve();
  writeChain = writeChain.then(function () {
    return chrome.storage.local.get({ discardLog: [] }).then(function (stored) {
      const log = Array.isArray(stored.discardLog) ? stored.discardLog.slice() : [];
      for (const entry of clean) {
        const existing = log.findIndex(function (item) { return item && item.id === entry.id; });
        if (existing !== -1) log.splice(existing, 1);
        log.unshift(entry);
      }
      return chrome.storage.local.set({ discardLog: log.slice(0, LOG_LIMIT) });
    });
  }).catch(function () {});
  return writeChain;
}

chrome.runtime.onMessage.addListener(function (message, _sender, sendResponse) {
  if (message && message.type === "check-update") {
    checkForUpdate(false).then(function () {
      sendResponse({ ok: true });
    });
    return true;
  }
  if (!message || message.type !== "stats-add") return;
  const hidden = Math.max(0, Number(message.hidden) || 0);
  const logged = saveDiscarded(message.entries);
  const counted = hidden
    ? Promise.all([
      chrome.storage.local.get({ hiddenTotal: 0 }),
      chrome.storage.session.get({ sessionHidden: 0 }),
    ]).then(function (current) {
      const total = (current[0].hiddenTotal || 0) + hidden;
      const sessionTotal = (current[1].sessionHidden || 0) + hidden;
      return Promise.all([
        chrome.storage.local.set({ hiddenTotal: total }),
        chrome.storage.session.set({ sessionHidden: sessionTotal }),
      ]).then(function () {
        return sessionTotal;
      });
    })
    : Promise.resolve(0);
  Promise.all([logged, counted]).then(function (result) {
    const sessionTotal = result[1];
    if (hidden) {
      const text = sessionTotal > 0 ? String(Math.min(sessionTotal, 999)) : "";
      chrome.action.setBadgeBackgroundColor({ color: "#1F6B4A" });
      chrome.action.setBadgeText({ text: text });
    }
    sendResponse({ ok: true });
  }).catch(function () {
    sendResponse({ ok: false });
  });
  return true;
});
