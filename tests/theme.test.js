import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const source = await readFile(new URL('../web/theme.js', import.meta.url), 'utf8');
function setup({ saved = null, dark = false, blocked = false } = {}) {
  const listeners = {}, media = { matches: dark, addEventListener: (_, fn) => { listeners.media = fn; } };
  const root = { dataset: {} }, meta = {}, values = new Map([['nedaam-theme', saved]]);
  const buttons = ['light', 'system', 'dark'].map(theme => ({
    dataset: { theme }, setAttribute(name, value) { this[name] = value; },
  }));
  const window = { matchMedia: () => media, addEventListener: (name, fn) => { listeners[name] = fn; } };
  runInNewContext(source, {
    window,
    document: {
      documentElement: root,
      querySelector: () => ({ setAttribute: (name, value) => { meta[name] = value; } }),
      querySelectorAll: () => buttons,
    },
    localStorage: {
      getItem(key) { if (blocked) throw new Error('blocked'); return values.get(key); },
      setItem(key, value) { if (blocked) throw new Error('blocked'); values.set(key, value); },
    },
  });
  return { theme: window.nedaamTheme, root, buttons, meta, values, listeners, media };
}

test('theme defaults to Auto and follows live system changes', () => {
  const app = setup({ dark: true });
  assert.equal(app.theme.get(), 'system');
  assert.equal(app.root.dataset.theme, 'dark');
  assert.equal(app.meta.content, '#14211c');
  app.media.matches = false;
  app.listeners.media();
  assert.equal(app.root.dataset.theme, 'light');
  assert.equal(app.meta.content, '#fcfcf8');
});

test('saved theme is restored before the application renders and overrides the OS', () => {
  for (const saved of ['light', 'dark']) {
    const app = setup({ saved, dark: saved !== 'dark' });
    assert.equal(app.root.dataset.theme, saved);
    app.media.matches = !app.media.matches;
    app.listeners.media();
    assert.equal(app.root.dataset.theme, saved);
    assert.equal(app.buttons.find(button => button['aria-pressed'] === 'true').dataset.theme, saved);
  }
});

test('switching persists one valid preference and updates selection', () => {
  const app = setup();
  app.theme.set('dark');
  assert.equal(app.values.get('nedaam-theme'), 'dark');
  assert.equal(app.root.dataset.theme, 'dark');
  assert.equal(app.buttons.filter(button => button['aria-pressed'] === 'true').length, 1);
  app.theme.set('invalid');
  assert.equal(app.theme.get(), 'dark');
  app.theme.set('system');
  assert.equal(app.root.dataset.theme, 'light');
});

test('unavailable storage does not break switching or the in-memory selection', () => {
  const app = setup({ blocked: true });
  app.theme.set('dark');
  assert.equal(app.theme.get(), 'dark');
  assert.equal(app.root.dataset.theme, 'dark');
  assert.equal(app.buttons[2]['aria-pressed'], 'true');
});

test('invalid saved preferences fall back to Auto', () => {
  const app = setup({ saved: 'garbage', dark: true });
  assert.equal(app.theme.get(), 'system');
  assert.equal(app.root.dataset.theme, 'dark');
});

test('theme changes, removal and clearing storage in another tab stay in sync', () => {
  const app = setup();
  app.listeners.storage({ key: 'nedaam-theme', newValue: 'dark' });
  assert.equal(app.root.dataset.theme, 'dark');
  app.listeners.storage({ key: 'nedaam-language', newValue: 'ml' });
  assert.equal(app.theme.get(), 'dark');
  app.listeners.storage({ key: 'nedaam-theme', newValue: null });
  assert.equal(app.theme.get(), 'system');
  app.theme.set('dark');
  app.listeners.storage({ key: null, newValue: null });
  assert.equal(app.root.dataset.theme, 'light');
});
