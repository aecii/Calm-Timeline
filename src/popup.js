(function () {
  "use strict";

  const enabled = document.querySelector("#enabled");
  const count = document.querySelector("#count");
  const sessionCount = document.querySelector("#session");
  const muted = document.querySelector("#muted");
  const status = document.querySelector("#status");
  const live = document.querySelector("#live");
  const sync = document.querySelector("#sync");

  function onX(url) {
    return /^https:\/\/(x\.com|twitter\.com|mobile\.twitter\.com)\//.test(url || "");
  }

  async function askTab() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !tab.id || (tab.url && !onX(tab.url))) {
        live.textContent = "Open x.com, then click this icon again. It will say whether Calm Timeline is running.";
        return;
      }
      const report = await chrome.tabs.sendMessage(tab.id, { type: "status" });
      if (!report || !report.ok) {
        live.textContent = "This tab has not loaded Calm Timeline. On brave://extensions click Reload, then refresh x.com.";
        return;
      }
      if (!report.enabled) {
        live.textContent = "Calm Timeline is off.";
        return;
      }
      if (!report.filtering) {
        live.textContent = "Calm Timeline is on. This page is skipped.";
        return;
      }
      if (!report.seen) {
        live.textContent = "Calm Timeline is on. No posts are in view yet. Scroll the home timeline.";
        return;
      }
      live.textContent = "Calm Timeline is on. " + report.seen + " posts in view, " + report.hiddenOnPage + " folded on this page.";
    } catch (err) {
      live.textContent = "This tab has not loaded Calm Timeline. On brave://extensions click Reload, then refresh x.com.";
    }
  }

  function formatWhen(stamp) {
    if (!stamp) return "";
    return new Date(stamp).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function render(stored, session) {
    enabled.checked = stored.enabled !== false;
    const thrown = stored.hiddenTotal || 0;
    const sessionThrown = session.sessionHidden || 0;
    count.textContent = String(thrown);
    sessionCount.textContent = sessionThrown + " this session";
    if (stored.mutedSyncError) {
      muted.textContent = stored.mutedSyncError;
      return;
    }
    const words = Array.isArray(stored.mutedWords) ? stored.mutedWords.length : 0;
    const when = formatWhen(stored.mutedSyncedAt);
    muted.textContent = when
      ? words + " muted word" + (words === 1 ? "" : "s") + " · synced " + when
      : "Muted words not synced yet.";
  }

  async function refresh() {
    const stored = await chrome.storage.local.get(CALM_DEFAULTS);
    const session = await chrome.storage.session.get({ sessionHidden: 0 }).catch(function () {
      return { sessionHidden: 0 };
    });
    render(stored, session);
    askTab();
  }

  enabled.addEventListener("change", function () {
    chrome.storage.local.set({ enabled: enabled.checked });
  });

  document.querySelector("#options").addEventListener("click", function () {
    chrome.runtime.openOptionsPage();
  });

  document.querySelector("#log").addEventListener("click", function () {
    chrome.tabs.create({ url: chrome.runtime.getURL("src/log.html") });
  });

  sync.addEventListener("click", async function () {
    status.textContent = "Reading your muted words…";
    sync.disabled = true;
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const onXTab = tab && tab.url && onX(tab.url);
      if (!tab || !tab.id || (tab.url && !onXTab)) {
        status.textContent = "Open x.com first, then sync.";
        return;
      }
      const response = await chrome.tabs.sendMessage(tab.id, { type: "sync-muted" });
      if (response && response.ok) {
        status.textContent = "Synced " + response.count + " muted word" + (response.count === 1 ? "" : "s") + ".";
      } else {
        status.textContent = (response && response.error) || "Sync failed. Refresh x.com and try again.";
      }
    } catch (err) {
      status.textContent = "Refresh x.com, then sync again.";
    } finally {
      sync.disabled = false;
      refresh();
    }
  });

  chrome.storage.onChanged.addListener(refresh);
  refresh();
})();
