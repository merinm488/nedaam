import assert from 'node:assert/strict';

function hold(context, pattern) {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const ready = context.route(pattern, async route => { await gate; await route.continue().catch(() => {}); });
  return { ready, release };
}
const account = { member: { id: 'loading-test', name: 'Loading test' }, loginURL: '/auth/login', accountURL: '/auth/account', logoutURL: '/auth/logout' };
const fail = route => route.fulfill({ status: 503, json: { error: 'TEMPORARILY_UNAVAILABLE' } });

export async function checkLoading(browser, base) {
  const errors = [];
  async function context(options = {}) {
    const c = await browser.newContext(options);
    c.on('page', p => p.on('pageerror', error => errors.push(error.message)));
    return c;
  }

  // Actual home content and the finder work before either API has responded.
  for (const [lang, colorScheme, width] of [['en', 'light', 1440], ['ml', 'dark', 360]]) {
    const c = await context({ colorScheme, viewport: { width, height: 900 } });
    await c.addInitScript(language => { try { localStorage.setItem('nedaam-language', language); } catch {} }, lang);
    const catalogue = hold(c, '**/api/catalogue'), me = hold(c, '**/api/me');
    await Promise.all([catalogue.ready, me.ready]);
    try {
      const p = await c.newPage();
      // Do not spend the held API timeout waiting for remote images.
      await p.goto(base, { waitUntil: 'domcontentloaded' });
      await p.locator('.hero').waitFor();
      assert.equal(await p.locator('.category-tile').count(), 10);
      assert.equal(await p.locator('.catalogue-updated time').count(), 0, 'no invented update date before the catalogue arrives');
      assert.equal(await p.locator('.initial-loading,.home-main .data-loading,.login-panel').count(), 0);
      assert.equal(await p.locator('html').getAttribute('lang'), lang);
      assert.equal(await p.locator('html').getAttribute('data-theme'), colorScheme);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await p.evaluate(() => document.fonts.ready);
      const home = await p.locator('.hero').elementHandle();
      const notice = await p.locator('.site-notice').boundingBox();
      const tiles = await p.locator('.category-grid').boundingBox();
      assert.ok(notice.y >= tiles.y + tiles.height, 'footer follows real content, not an empty loading viewport');
      await p.screenshot({ path: `artifacts/screenshots/loading-home-${lang}.png`, fullPage: true });

      await p.locator('[data-action="finder"]').click();
      await p.locator('input[name="name"]').fill('My unsaved finder draft');
      const response = p.waitForResponse('**/api/catalogue');
      catalogue.release();
      await (await response).finished();
      await p.locator('.catalogue-updated time').waitFor();
      assert.equal(await p.locator('input[name="name"]').inputValue(), 'My unsaved finder draft');
      assert.equal(await p.locator('input[name="name"]').evaluate(el => el === document.activeElement), true);
      assert.equal(await home.evaluate(el => el.isConnected), true, 'catalogue completion does not replace the home DOM');
      await p.locator('[data-action="close-dialog"]').click();
      await p.locator('.account-menu summary').click();
      const theme = p.locator('[data-action="theme"][data-theme="dark"]');
      await theme.focus();
      me.release();
      await p.locator('.account-pending').waitFor({ state: 'detached' });
      assert.equal(await theme.evaluate(el => el === document.activeElement), true, 'account arrival does not steal dropdown focus');
      assert.equal(await p.locator('.account-menu').evaluate(el => el.open), true);
      assert.equal(await home.evaluate(el => el.isConnected), true);
      const loadedNotice = await p.locator('.site-notice').boundingBox();
      // Empty reserved em heights and actual text line boxes can round by a fraction of a pixel.
      for (const key of ['x', 'y', 'width', 'height']) assert.ok(Math.abs(loadedNotice[key] - notice[key]) < 1, 'API completion causes no visible home layout shift');
      await p.reload();
      await p.locator('.hero').waitFor();
      assert.equal(await p.locator('.initial-loading').count(), 0);
    } finally {
      catalogue.release(); me.release(); await c.close();
    }
  }

  // Only the results area waits. Live queries, focus and category choices survive.
  {
    const c = await context();
    const catalogue = hold(c, '**/api/catalogue');
    await catalogue.ready;
    await c.route('**/api/me', fail);
    try {
      const p = await c.newPage();
      await p.goto(base + '/#discover', { waitUntil: 'domcontentloaded' });
      await p.locator('.data-loading').waitFor();
      assert.equal(await p.locator('.skeleton-card').count(), 6);
      assert.equal(await p.locator('.empty-state').count(), 0, 'pending is not an empty catalogue');
      assert.doesNotMatch(await p.locator('.result-count').textContent(), /0 schemes/);
      await p.locator('[data-action="filter"][data-category="seniors"]').click();
      await p.locator('#search-input').fill('zzznomatchzzz');
      const search = await p.locator('#search-input').elementHandle();
      catalogue.release();
      await p.locator('.data-loading').waitFor({ state: 'detached' });
      assert.equal(await p.locator('.scheme-card').count(), 0, 'query entered during loading is applied on arrival');
      assert.equal(await p.locator('.empty-state').count(), 1);
      assert.equal(await search.evaluate(el => el.isConnected), true, 'catalogue arrival preserves the search input');
      assert.equal(await p.locator('#search-input').inputValue(), 'zzznomatchzzz');
      assert.equal(await p.locator('#search-input').evaluate(el => el === document.activeElement), true);
      assert.equal(await p.locator('.filter-option.selected').getAttribute('data-category'), 'seniors');
      await p.locator('#search-input').fill('');
      assert.ok(await p.locator('.scheme-card').count(), 'clearing restores public schemes even after account failure');
    } finally { catalogue.release(); await c.close(); }
  }

  // Private saved data must not delay public schemes or appear empty/signed out.
  {
    const c = await context();
    const catalogue = await (await c.request.get(base + '/api/catalogue')).json();
    const scheme = catalogue.schemes[0];
    if (scheme) {
      let release;
      const gate = new Promise(resolve => { release = resolve; });
      await c.route('**/api/me', route => route.fulfill({ json: account }));
      await c.route('**/api/saved', async route => {
        await gate;
        await route.fulfill({ json: { items: [{ schemeId: scheme.id, scheme, note: 'A private reminder', version: 1 }] } }).catch(() => {});
      });
      try {
        const p = await c.newPage();
        await p.goto(base + '/#saved');
        await p.locator('.data-loading').waitFor();
        assert.equal(await p.locator('.login-panel,.empty-state').count(), 0);
        await p.locator('nav [data-view="discover"]').click();
        await p.locator('.scheme-card h3 button').first().click();
        assert.equal(await p.locator('#private-note,.private-note-section').count(), 0, 'scheme notes are removed even while saved data loads');
        assert.equal(await p.locator('#dialog .bookmark-button').isDisabled(), true);
        await p.locator('#dialog').evaluate(el => { el.scrollTop = 250; });
        const scroll = await p.locator('#dialog').evaluate(el => el.scrollTop);
        release();
        await p.locator('#dialog .bookmark-button[aria-pressed="true"]:enabled').waitFor();
        assert.equal(await p.locator('#private-note,.private-note-section').count(), 0);
        assert.equal(await p.locator('#dialog').evaluate(el => el.scrollTop), scroll, 'account arrival does not reset reading position');
        assert.equal(await p.locator('#dialog .bookmark-button').getAttribute('aria-pressed'), 'true');
        assert.equal(await p.locator('#dialog .bookmark-button').isDisabled(), false);
        assert.equal(await p.evaluate(() => JSON.stringify({ ...localStorage }).includes('A private reminder')), false);
      } finally { release(); await c.close(); }
    } else await c.close();
  }

  // Failures are isolated, actionable, and retried without blanking the app.
  {
    const c = await context();
    let badCatalogue = true, badAccount = true, badSaved = true;
    await c.route('**/api/catalogue', route => badCatalogue ? fail(route) : route.continue());
    await c.route('**/api/me', route => badAccount ? fail(route) : route.fulfill({ json: account }));
    await c.route('**/api/saved', route => badSaved ? fail(route) : route.fulfill({ json: { items: [] } }));
    try {
      const p = await c.newPage();
      await p.goto(base);
      await p.locator('.hero').waitFor();
      assert.equal(await p.locator('.load-error').count(), 0);
      assert.equal(await p.locator('[data-view="privacy"]').count(), 0);
      await p.locator('nav [data-view="discover"]').click();
      await p.locator('.load-error [data-action="retry"]').waitFor();
      badCatalogue = false;
      await p.locator('[data-action="retry"]').click();
      await p.locator('.scheme-card').first().waitFor();
      await p.goto(base + '/#saved');
      await p.locator('#main [data-action="retry-account"]').waitFor();
      assert.equal(await p.locator('.login-panel').count(), 0);
      badAccount = false;
      await p.locator('#main [data-action="retry-account"]').click();
      await p.locator('#main [data-action="retry-saved"]').waitFor();
      badSaved = false;
      await p.locator('#main [data-action="retry-saved"]').click();
      await p.getByRole('heading', { name: 'Nothing saved. Plenty to discover.' }).waitFor();
    } finally { await c.close(); }
  }

  // A stalled request times out rather than leaving permanent placeholders.
  {
    const c = await context();
    await c.addInitScript(() => {
      const timeout = AbortSignal.timeout.bind(AbortSignal);
      AbortSignal.timeout = () => timeout(100);
    });
    const routes = [];
    await c.route('**/api/catalogue', route => { routes.push(route); });
    try {
      const p = await c.newPage();
      await p.goto(base + '/#discover');
      await p.locator('.load-error [data-action="retry"]').waitFor();
      assert.equal(await p.locator('.data-loading').count(), 0);
      await p.locator('.brand').click();
      await p.locator('.hero').waitFor();
    } finally {
      await Promise.all(routes.map(route => route.abort().catch(() => {})));
      await c.close();
    }
  }
  assert.deepEqual(errors, []);
}
