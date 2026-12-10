(function () {
  "use strict";

  const fields = ["enabled", "useMutedWords", "useCustomWords", "useEthnicSlurs", "useBait", "usePoliticalTone", "useReligious", "useReligiousQuotes", "useReligiousWords", "useCultureWar", "useCultureSlogans", "useCultureGender", "useCultureRace", "useCultureAbortion", "useCultureConflict", "useCommissions", "useAntiAi", "useHostility", "hidePromoted"];
  const saved = document.querySelector("#saved");

  function formSettings() {
    const sensitivity = document.querySelector('input[name="sensitivity"]:checked');
    return {
      enabled: document.querySelector("#enabled").checked,
      useMutedWords: document.querySelector("#useMutedWords").checked,
      useCustomWords: document.querySelector("#useCustomWords").checked,
      useEthnicSlurs: document.querySelector("#useEthnicSlurs").checked,
      useBait: document.querySelector("#useBait").checked,
      usePoliticalTone: document.querySelector("#usePoliticalTone").checked,
      useReligious: document.querySelector("#useReligious").checked,
      useReligiousQuotes: document.querySelector("#useReligiousQuotes").checked,
      useReligiousWords: document.querySelector("#useReligiousWords").checked,
      useCultureWar: document.querySelector("#useCultureWar").checked,
      useCultureSlogans: document.querySelector("#useCultureSlogans").checked,
      useCultureGender: document.querySelector("#useCultureGender").checked,
      useCultureRace: document.querySelector("#useCultureRace").checked,
      useCultureAbortion: document.querySelector("#useCultureAbortion").checked,
      useCultureConflict: document.querySelector("#useCultureConflict").checked,
      useCommissions: document.querySelector("#useCommissions").checked,
      useAntiAi: document.querySelector("#useAntiAi").checked,
      useHostility: document.querySelector("#useHostility").checked,
      hidePromoted: document.querySelector("#hidePromoted").checked,
      sensitivity: sensitivity ? sensitivity.value : "balanced",
      customWords: document.querySelector("#customWords").value,
      skipPhrases: document.querySelector("#skipPhrases").value,
      allowHandles: document.querySelector("#allowHandles").value,
    };
  }

  function fill(stored) {
    for (const id of fields) {
      document.querySelector("#" + id).checked = Boolean(stored[id]);
    }
    const level = stored.sensitivity === "lenient" || stored.sensitivity === "strict" ? stored.sensitivity : "balanced";
    document.querySelector('input[name="sensitivity"][value="' + level + '"]').checked = true;
    document.querySelector("#customWords").value = stored.customWords || "";
    document.querySelector("#skipPhrases").value = stored.skipPhrases || "";
    document.querySelector("#allowHandles").value = stored.allowHandles || "";
  }

  function describe(result) {
    if (!result.hide) {
      const noted = []
        .concat(result.groups.political)
        .concat(result.groups.hostile)
        .concat(result.groups.antiAi)
        .concat(result.groups.religious)
        .concat(result.groups.culture)
        .concat(result.groups.commissions)
        .concat(result.groups.slurs)
        .concat(result.groups.bait);
      if (!noted.length) return "Would stay visible.";
      return "Would stay visible.\nNoticed: " + noted.join(", ");
    }
    const lines = ["Would fold · " + result.detail];
    if (result.groups.muted.length) lines.push("Muted: " + result.groups.muted.join(", "));
    if (result.groups.custom.length) lines.push("Your words: " + result.groups.custom.join(", "));
    if (result.groups.slurs.length) lines.push("Ethnic slurs: " + result.groups.slurs.join(", "));
    if (result.groups.antiAi.length) lines.push("Anti-AI: " + result.groups.antiAi.join(", "));
    if (result.groups.religious.length) lines.push("Religious: " + result.groups.religious.join(", "));
    if (result.groups.culture.length) lines.push("Culture war: " + result.groups.culture.join(", "));
    if (result.groups.commissions.length) lines.push("Commissions: " + result.groups.commissions.join(", "));
    if (result.groups.bait.length) lines.push("Bait: " + result.groups.bait.join(", "));
    if (result.groups.political.length) lines.push("Political: " + result.groups.political.join(", "));
    if (result.groups.hostile.length) lines.push("Hostile: " + result.groups.hostile.join(", "));
    return lines.join("\n");
  }

  function preview() {
    const stored = formSettings();
    chrome.storage.local.get({ mutedWords: [] }).then(function (extra) {
      const result = CalmFilter.analyze(document.querySelector("#sample").value, Object.assign({}, stored, {
        mutedWords: extra.mutedWords,
      }));
      document.querySelector("#result").textContent = describe(result);
    });
  }

  document.querySelector("#save").addEventListener("click", function () {
    chrome.storage.local.set(formSettings()).then(function () {
      saved.textContent = "Saved.";
    });
  });

  document.querySelector("#sample").addEventListener("input", preview);
  document.body.addEventListener("change", function (event) {
    if (event.target && event.target.id !== "sample") preview();
  });
  document.querySelector("#customWords").addEventListener("input", preview);
  document.querySelector("#skipPhrases").addEventListener("input", preview);

  chrome.storage.local.get(CALM_DEFAULTS).then(function (stored) {
    fill(Object.assign({}, CALM_DEFAULTS, stored));
    preview();
  });
})();
