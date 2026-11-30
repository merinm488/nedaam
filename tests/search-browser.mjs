import assert from 'node:assert/strict';
import { bilingualCatalogue } from './pension-fixtures.js';
import { searchSchemes } from '../web/lib/search.js';
import { messages } from '../web/i18n.js';

export async function checkSearch(browser, base) {
  const catalogue = bilingualCatalogue();
  for (const width of [1440, 390, 360]) {
    for (const lang of ['en', 'ml']) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: lang === 'ml' ? 'dark' : 'light' });
      const errors = [];
      try {
        await context.addInitScript(language => localStorage.setItem('nedaam-language', language), lang);
        await context.route('**/api/catalogue', route => route.fulfill({ json: catalogue }));
        const page = await context.newPage();
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(base + '/#discover');
        await page.locator('.scheme-card').first().waitFor();
        const input = page.locator('#search-input');
        const original = await input.elementHandle();
        assert.equal(await page.locator('.filter-help,.search-box button').count(), 0, 'no sidebar disclaimer or Search button');
        assert.equal(await page.locator('.filter-panel').getByText(messages[lang].disclaimer, { exact: true }).count(), 0);
        assert.equal(await page.locator('footer').getByText(messages[lang].disclaimer, { exact: true }).count(), 1, 'footer disclaimer is unchanged');

        async function results(query, schemes = catalogue.schemes) {
          const expected = searchSchemes(schemes, query);
          assert.deepEqual(await page.locator('#search-results .scheme-card h3 button').evaluateAll(items => items.map(el => el.dataset.id)), [...expected.exact, ...expected.related].map(scheme => scheme.id));
          assert.equal(await page.locator('.result-count').textContent(), `${expected.exact.length} ${messages[lang].schemeCount}`);
          assert.equal(await input.inputValue(), query);
          assert.equal(await input.evaluate(el => el === document.activeElement), true, 'search updates retain keyboard focus');
          assert.equal(await page.locator('.related-title').count(), expected.related.length ? 1 : 0);
        }
        async function clearCross() {
          await input.focus();
          const bounds = await input.boundingBox();
          // Click the real native type="search" cancel control, not a synthetic input event.
          await input.click({ position: { x: bounds.width - 9, y: bounds.height / 2 } });
          assert.equal(await input.inputValue(), '', 'native cross clears the input');
        }

        await input.focus();
        let query = '';
        for (const letter of 'widow') {
          await input.pressSequentially(letter);
          query += letter;
          await results(query);
        }
        assert.equal(await original.evaluate(el => el.isConnected), true, 'typing never replaces the input element');
        await input.press('ArrowLeft');
        await input.pressSequentially('x');
        await results('widoxw');
        assert.equal(await input.evaluate(el => el.selectionStart), 5, 'editing in the middle retains caret position');
        await input.press('Backspace');
        await results('widow');
        await input.press('Enter');
        await results('widow');
        assert.equal(await original.evaluate(el => el.isConnected), true, 'Enter does not reload the page');
        await clearCross();
        await results('');

        await input.fill('zzznomatchzzz');
        await results('zzznomatchzzz');
        assert.equal(await page.locator('#search-results .empty-state').count(), 1);
        await clearCross();
        await results('');
        assert.equal(await page.locator('#search-results .empty-state').count(), 0);
        await input.fill('pension nonexistentword');
        await results('pension nonexistentword');
        assert.ok(await page.locator('.related-title').count(), 'related suggestions are also updated live');
        await clearCross();
        await results('');

        await input.fill('വിധവ');
        await results('വിധവ');
        await input.press('ControlOrMeta+A');
        await input.press('Backspace');
        await results('');
        await input.fill('pension');
        await input.evaluate(el => { el.value = ''; el.dispatchEvent(new Event('search')); });
        await results('');
        await input.fill('   ');
        await results('   ');
        await input.fill('');

        // Search and clear should respect independently selected category/scope/department filters.
        await page.locator('[data-action="filter"][data-category="women"]').click();
        await page.locator('#scope-filter').selectOption('state');
        const women = catalogue.schemes.filter(s => s.categories.includes('women') && s.scope === 'state');
        assert.ok(women.length);
        await page.locator('#department-filter').selectOption(women[0].department);
        const filtered = women.filter(s => s.department === women[0].department);
        await input.fill('zzznomatchzzz');
        await results('zzznomatchzzz', filtered);
        await clearCross();
        await results('', filtered);
        assert.equal(await page.locator('.filter-option.selected').getAttribute('data-category'), 'women');
        assert.equal(await page.locator('#scope-filter').inputValue(), 'state');
        assert.equal(await page.locator('#department-filter').inputValue(), women[0].department);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Discover fits the viewport');
        assert.deepEqual(errors, []);
      } finally {
        await context.close();
      }
    }
  }
}
