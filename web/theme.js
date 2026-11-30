// Loaded synchronously before styles: restore the theme without a light flash.
// Kept external so the app's self-only Content Security Policy remains intact.
(() => {
  const key = 'nedaam-theme';
  const choices = ['light', 'system', 'dark'];
  const normalize = value => choices.includes(value) ? value : 'system';
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  let preference = 'system';
  try { preference = normalize(localStorage.getItem(key)); } catch {}

  function apply() {
    const dark = preference === 'dark' || (preference === 'system' && system.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#14211c' : '#fcfcf8');
    document.querySelectorAll('[data-action="theme"]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.theme === preference));
    });
  }

  window.nedaamTheme = Object.freeze({
    get: () => preference,
    set(value) {
      if (!choices.includes(value)) return;
      preference = value;
      // An unavailable store must not prevent changing the theme in this tab.
      try { localStorage.setItem(key, value); } catch {}
      apply();
    },
  });
  system.addEventListener('change', apply);
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    preference = normalize(event.newValue);
    apply();
  });
  apply();
})();
