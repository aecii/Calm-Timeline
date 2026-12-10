(function () {
  "use strict";

  const list = document.querySelector("#list");
  const empty = document.querySelector("#empty");
  const count = document.querySelector("#count");

  function when(stamp) {
    if (!stamp) return "";
    return new Date(stamp).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function render(entries) {
    const log = Array.isArray(entries) ? entries : [];
    list.replaceChildren();
    count.textContent = log.length ? log.length + " saved" : "";
    empty.hidden = log.length > 0;
    for (const entry of log) {
      if (!entry || typeof entry !== "object") continue;
      const item = document.createElement("li");
      const title = document.createElement("div");
      if (typeof entry.url === "string" && /^https:\/\/x\.com\/[A-Za-z0-9_]{1,15}\/status\/\d+$/.test(entry.url)) {
        const link = document.createElement("a");
        link.href = entry.url;
        link.target = "_blank";
        link.rel = "noreferrer";
        link.textContent = entry.handle ? "@" + entry.handle : "Open post";
        title.append(link);
      } else {
        title.textContent = entry.handle ? "@" + entry.handle : "Post";
      }
      const meta = document.createElement("div");
      meta.className = "log-meta";
      meta.textContent = [entry.reason || "Filtered", when(entry.at)].filter(Boolean).join(" · ");
      item.append(title, meta);
      if (entry.text) {
        const body = document.createElement("p");
        body.className = "log-text";
        body.textContent = entry.text;
        item.append(body);
      }
      list.append(item);
    }
  }

  function load() {
    chrome.storage.local.get({ discardLog: [] }).then(function (stored) {
      render(stored.discardLog);
    });
  }

  document.querySelector("#clear").addEventListener("click", function () {
    chrome.storage.local.set({ discardLog: [] });
  });

  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area === "local" && changes.discardLog) load();
  });

  load();
})();
