"use strict";

{
  const storageKey = "physics-test-theme";
  const themes = new Set(["green", "red", "sea"]);

  function readTheme() {
    try {
      return localStorage.getItem(storageKey);
    } catch {
      return document.documentElement.dataset.theme;
    }
  }

  function applyTheme(value) {
    const theme = themes.has(value) ? value : "green";
    document.documentElement.dataset.theme = theme;
    const picker = document.getElementById("theme");
    if (picker) picker.value = theme;
  }

  applyTheme(readTheme());
  document.addEventListener("DOMContentLoaded", () => {
    const picker = document.getElementById("theme");
    if (!picker) return;
    applyTheme(readTheme());
    picker.addEventListener("change", () => {
      applyTheme(picker.value);
      try {
        localStorage.setItem(storageKey, picker.value);
      } catch {
        // The palette still applies when storage is disabled.
      }
    });
  }, { once: true });
  window.addEventListener("pageshow", () => applyTheme(readTheme()));
  window.addEventListener("storage", event => {
    if (event.key === storageKey || event.key === null) applyTheme(readTheme());
  });
}
