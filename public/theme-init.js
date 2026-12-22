(function () {
  try {
    var pref = window.localStorage.getItem('travel-companion-theme') || 'system';
    var isDark =
      pref === 'dark' ||
      (pref === 'system' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (isDark) {
      document.documentElement.classList.add('dark');
    }
  } catch (_err) {
    // Storage unavailable; fall back to light default
  }
})();
