// Run with the repo served locally. No external requests or model required.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const base = new URL('/911/', process.argv[2] || 'http://127.0.0.1:8744');
assert(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Use a loopback server');
const events = JSON.parse(readFileSync(new URL('../911/events.json', import.meta.url)));
const zim = events.filter(e => e.record === '2001-zim-001');
assert(zim.length > 0 && zim.length < events.length);

const browser = await chromium.launch();
try {
    for (const [width, height] of [[390, 844], [1280, 900]]) {
        const page = await browser.newPage({
            viewport: { width, height }, reducedMotion: 'reduce', serviceWorkers: 'block',
            isMobile: width === 390, hasTouch: width === 390,
        });
        page.setDefaultTimeout(5000);
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.route('**/*', route =>
            new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort()
        );

        const rows = page.locator('details[data-record]:visible');
        const checkRows = async expected => {
            await page.waitForFunction(count =>
                Array.from(document.querySelectorAll('details[data-record]'))
                    .filter(el => el.getClientRects().length).length === count, expected.length);
            const ids = await rows.evaluateAll(items => items.map(el => el.dataset.record));
            assert.deepEqual(ids.sort(), expected.map(e => e.record).sort());
        };
        const fits = async () => assert(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            'Horizontal overflow at ' + width + 'px, ' + page.url()
        );

        await page.goto(base.href);
        await checkRows(events);
        await fits();
        assert(await page.locator('#status').getAttribute('aria-live'));
        assert.equal(await page.locator('#order').inputValue(), 'event');
        await page.click('#period button[value="day"]');
        await checkRows(events.filter(e => e.date.startsWith('2001-09-11')));
        await page.click('#period button[value=""]');
        await page.selectOption('#track', { label: zim[0].track });
        await checkRows(events.filter(e => e.track === zim[0].track));
        await page.click('#reset');
        await checkRows(events);

        await page.selectOption('#order', 'source');
        await page.fill('#until', '2001-12-31');
        await checkRows(events.filter(e => e.published && e.published.slice(0, 4) <= '2001'));
        await page.reload();
        await checkRows(events.filter(e => e.published && e.published.slice(0, 4) <= '2001'));
        assert.equal(await page.locator('#order').inputValue(), 'source');
        assert.equal(await page.locator('#until').inputValue(), '2001-12-31');
        await page.click('#reset');
        await page.fill('#query', 'Zim');
        await checkRows(zim);
        await page.fill('#query', 'nonexistent-xqz-45872');
        await checkRows([]);
        assert((await page.locator('#status').innerText()).trim());
        await page.click('#reset');
        await checkRows(events);

        await page.goto(base.href + '?records=2001-zim-001');
        await checkRows(zim);
        assert.deepEqual(await rows.evaluateAll(items => items.map(row => row.id)), ["zim-announcement", "zim-relocation"]);
        const first = rows.first();
        const summary = first.locator('summary');
        for (let i = 0; i < 25 && !await summary.evaluate(el => el === document.activeElement); i++) {
            await page.keyboard.press('Tab');
        }
        assert(await summary.evaluate(el => {
            const style = getComputedStyle(el);
            return el.matches(':focus-visible') && (
                (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) ||
                style.boxShadow !== 'none'
            );
        }), 'Expected visible keyboard focus on the event');
        await page.keyboard.press('Enter');
        await first.locator('a[href*="vedp.org/"]').first().waitFor();
        const clip = first.locator('img[src*="2001-zim-001-01.png"]');
        await clip.scrollIntoViewIfNeeded();
        assert(await clip.evaluate(async img => { await img.decode(); return img.naturalWidth > 0; }));
        await fits();
        await page.click('#reset');
        await checkRows(events);

        await page.route('**/911/events.json*', route => route.fulfill({ status: 500, body: '{}' }));
        await page.goto(base.href);
        await page.locator('#status').filter({ hasText: /could not load/i }).waitFor();
        await checkRows([]);
        await fits();
        assert.deepEqual(errors, []);
        console.log(width + '×' + height, events.length + ' events, filters, reload, keyboard, clip and failure passed');
        await page.close();
    }
} finally {
    await browser.close();
}
