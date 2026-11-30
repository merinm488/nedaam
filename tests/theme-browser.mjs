import assert from 'node:assert/strict';

async function openAccount(page) {
  await page.locator('.app-bootstrap').waitFor({ state: 'hidden' });
  if (!await page.locator('.account-menu').evaluate(el => el.open)) await page.locator('.account-menu summary').click();
}
async function choose(page, theme) {
  await openAccount(page);
  await page.locator(`[data-action="theme"][data-theme="${theme}"]`).click();
  assert.equal(await page.locator('.account-menu').evaluate(el => el.open), true, 'switching keeps the dropdown open');
  assert.equal(await page.locator('.theme-switch [aria-pressed="true"]').getAttribute('data-theme'), theme);
}
async function resolved(page, theme) {
  await page.waitForFunction(value => document.documentElement.dataset.theme === value, theme);
  assert.equal(await page.locator('html').evaluate(el => getComputedStyle(el).colorScheme), theme);
  await page.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => {}))));
}
async function darkSurface(page, selector) {
  const rgb = await page.locator(selector).first().evaluate(el => getComputedStyle(el).backgroundColor);
  const channels = rgb.match(/[\d.]+/g).map(Number);
  assert.ok(channels.slice(0, 3).every(channel => channel < 80), `${selector} has a dark surface (${rgb})`);
  assert.ok(channels.length === 3 || channels[3] > 0, `${selector} is not transparent`);
}
async function readable(page, selector) {
  const ratio = await page.locator(selector).first().evaluate(el => {
    const rgb = color => color.match(/[\d.]+/g).map(Number);
    const luminance = channels => channels.slice(0, 3).map(c => c / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).reduce((sum, c, i) => sum + c * [.2126, .7152, .0722][i], 0);
    const foreground = luminance(rgb(getComputedStyle(el).color));
    let node = el, background;
    while (node) {
      background = rgb(getComputedStyle(node).backgroundColor);
      if (background.length === 3 || background[3] === 1) break;
      node = node.parentElement;
    }
    const back = luminance(background);
    return (Math.max(foreground, back) + .05) / (Math.min(foreground, back) + .05);
  });
  assert.ok(ratio >= 4.5, `${selector} contrast ${ratio.toFixed(2)} meets AA for normal text`);
}

export async function checkThemes(browser, base) {
  const context = await browser.newContext({ colorScheme: 'light', viewport: { width: 1440, height: 1000 } });
  const errors = [], page = await context.newPage();
  context.on('page', p => p.on('pageerror', e => errors.push(e.message)));
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.goto(base);
    await page.locator('.hero').waitFor();
    await resolved(page, 'light');
    await openAccount(page);
    assert.deepEqual(await page.locator('.theme-switch button').evaluateAll(buttons => buttons.map(b => b.dataset.theme)), ['light', 'system', 'dark']);
    assert.equal(await page.getByRole('group', { name: 'Theme', exact: true }).count(), 1);
    assert.equal(await page.locator('.theme-switch [aria-pressed="true"]').getAttribute('data-theme'), 'system');

    // Each icon is a native, labelled keyboard-operable toggle.
    await page.getByRole('button', { name: 'Dark theme', exact: true }).focus();
    await page.keyboard.press('Space');
    await resolved(page, 'dark');
    assert.equal(await page.getByRole('button', { name: 'Dark theme', exact: true }).evaluate(el => el === document.activeElement), true);
    assert.equal(await page.locator('.account-menu').evaluate(el => el.open), true);
    for (const selector of ['html', '.header', '.account-dropdown', '.category-tile', 'footer']) await darkSurface(page, selector);
    assert.equal(await page.locator('.hero-image').evaluate(image=>getComputedStyle(image).filter),'none','the supplied illustration keeps its original colours in dark mode');
    for (const selector of ['h1', '.hero-description', '.button.primary', '.site-notice p', '.site-disclaimer', '.theme-row']) await readable(page, selector);
    await page.screenshot({ path: 'artifacts/screenshots/theme-dark-desktop.png', fullPage: true });
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.account-menu summary').evaluate(el => el === document.activeElement), true);
    assert.equal(await page.evaluate(() => localStorage.getItem('nedaam-theme')), 'dark');
    await page.reload();
    await page.locator('.hero').waitFor();
    await resolved(page, 'dark');

    const other = await context.newPage();
    await other.goto(base);
    await other.locator('.hero').waitFor();
    await resolved(other, 'dark');
    await choose(page, 'light');
    await resolved(other, 'light');
    await page.emulateMedia({ colorScheme: 'dark' });
    await resolved(page, 'light'); // Explicit preference wins.
    await choose(page, 'system');
    await resolved(page, 'dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await resolved(page, 'light');
    await page.emulateMedia({ colorScheme: 'dark' });
    await resolved(page, 'dark');
    await choose(page, 'dark');
    await other.close();

    await page.locator('nav [data-view="discover"]').click();
    await page.locator('.scheme-card').first().waitFor();
    for (const selector of ['.scheme-card', '.search-box', '.filter-row select']) await darkSurface(page, selector);
    for (const selector of ['.scheme-card h3', '.card-summary', '.card-meta', '.source-badge', '.tags span']) await readable(page, selector);
    await page.locator('.scheme-card h3 button').first().click();
    await darkSurface(page, '#dialog');
    await darkSurface(page, '.criteria-section .source-excerpt');
    await readable(page, '.scheme-detail section > p');
    await page.screenshot({ path: 'artifacts/screenshots/theme-dark-detail.png', fullPage: true });
    await page.locator('[data-action="close-dialog"]').click();
    await page.locator('footer [data-view="sources"]').click();
    await darkSurface(page, '.source-row');
    await readable(page, '.source-row h3');
    await readable(page, '.source-host');
    assert.equal(await page.locator('.manual-refresh,.crawl-report,.results-notice').count(), 0);

    await page.locator('.brand').click();
    await page.locator('[data-action="finder"]').click();
    await darkSurface(page, '.finder-choice');
    await darkSurface(page, '.field input');
    await page.locator('input[name="interest"][value="seniors"]').check();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await darkSurface(page, '.field select');
    await page.locator('input[name="age"]').fill('68');
    await page.getByRole('button', { name: 'Show relevant benefits' }).click();
    await darkSurface(page, '.family-bar');
    assert.equal(await page.locator('#main .results-notice').count(), 0);
    await readable(page, '.match-info .status');

    for (const width of [390, 360]) {
      await page.setViewportSize({ width, height: 844 });
      await page.locator('.brand').click();
      for (const lang of ['en', 'ml']) {
        await openAccount(page);
        if (await page.locator('html').getAttribute('lang') !== lang) await page.locator('[data-action="language"]').click();
        await resolved(page, 'dark');
        const bounds = await page.locator('.account-dropdown').boundingBox();
        assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width, 'theme menu fits on mobile in both languages');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        for (const button of await page.locator('.theme-switch button').all()) {
          assert.ok(await button.getAttribute('aria-label'));
          assert.ok((await button.boundingBox()).width >= 24);
        }
        await page.screenshot({ path: `artifacts/screenshots/theme-dark-${lang}-${width}.png`, fullPage: true });
      }
    }
    await page.goto(base + '/missing-theme-test');
    await resolved(page, 'dark');
    await darkSurface(page, 'html');
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.locator('html').evaluate(el => getComputedStyle(el).colorScheme), 'light', 'printing remains light');
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }

  // Slow/failed app loading must not delay restoring the saved color scheme.
  const early = await browser.newContext({ colorScheme: 'light' });
  try {
    await early.addInitScript(() => localStorage.setItem('nedaam-theme', 'dark'));
    const p = await early.newPage();
    await p.route('**/app.js', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
    await p.goto(base);
    await resolved(p, 'dark');
    await darkSurface(p, 'html');
    assert.equal(await p.locator('.app-bootstrap').count(), 1);
  } finally {
    await early.close();
  }
}
