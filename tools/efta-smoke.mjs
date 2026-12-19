// Serve the repo root locally, then run node tools/efta-smoke.mjs http://localhost:8000
// Requires Playwright with Chromium and WebKit. No access to the live archive.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { readFileSync } from 'node:fs';

const base = new URL('/efta/', process.argv[2] || 'http://localhost:8000');
const catalog = JSON.parse(readFileSync(new URL('../efta/catalog.json', import.meta.url)));
const details = JSON.parse(readFileSync(new URL('../efta/details.json', import.meta.url)));
assert.equal(catalog.people.length, details.profiles.length);
assert.equal(catalog.legacy.length, 30);
for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
        const page = await browser.newPage({
            viewport: { width: 390, height: 844 },
            hasTouch: true,
            isMobile: true,
            reducedMotion: 'reduce',
        });
        page.setDefaultTimeout(5000);
        const errors = [];
        const requests = new Set();
        page.on('pageerror', (error) => errors.push(error.message));
        page.on('request', (req) => requests.add(new URL(req.url()).pathname));
        await page.route('**/*', (route) =>
            new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort()
        );
        const click = (selector) => page.locator(selector).first().click();
        const check = async (text) => page.getByText(text, { exact: true }).first().waitFor();
        const fits = async () =>
            assert(
                await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
                page.url()
            );

        await page.goto(base.href);
        await page.waitForSelector('.hero');
        assert(!requests.has('/efta/findings.json'));
        assert(!requests.has('/efta/messages.json'));
        await click('.hero a');
        await click('button[data-doc]');
        await page.waitForSelector('#reader mark');
        await click('[data-action=top]');
        await page.waitForSelector('#reader .transcript');
        await page.keyboard.press('Escape');
        await page.waitForSelector('#reader', { state: 'hidden' });
        await click('.back-link');
        await page.fill('input', 'EFTA00129111');
        await click('button[data-doc="EFTA00129111"]');
        await page.waitForSelector('#reader a[href$=".pdf"]');
        await click('[data-action=close]');
        await page.waitForSelector('#reader', { state: 'hidden' });
        await click('nav [href="#people"]');
        await check('57 people');
        await page.fill('input', 'maxwell');
        await click('.person');
        await check('Ghislaine Maxwell');
        await click('.back-link');
        await page.waitForSelector('input');
        assert.equal(await page.locator('input').inputValue(), 'maxwell');
        assert(!requests.has('/efta/findings.json'));

        await click('nav [href="#topics"]');
        await click('[href="#topic=Antarctica"]');
        await check('176 matches in 74 documents');
        await click('[data-action=sources]');
        await page.check('input[value=financial]');
        await check('Show 226 matches');
        await click('[type=submit]');
        await check('226 matches in 105 documents');
        await click('[data-action=sources]');
        await click('[data-action=reset]');
        await click('[type=submit]');
        await page.selectOption('[data-key=year]', '2015');
        await page.waitForSelector('.topic');
        await click('[data-action=more]');
        await page.waitForFunction(() => document.querySelectorAll('.topic').length === 45);
        await page.reload();
        await page.waitForFunction(() => document.querySelectorAll('.topic').length === 45);
        await click('nav [href="#messages"]');
        await page.fill('input', 'birthday');
        await check('10 matches');
        await click('.group');
        await check('Conversation');
        await click('.back-link');
        await check('10 matches');
        await click('.seg a:last-child');
        await page.waitForSelector('input[placeholder*=subjects]');
        await page.fill('input', '');
        await page.waitForSelector('.thread');
        await fits();

        for (const [index, target] of catalog.legacy.entries()) {
            await page.goto(base.href + '#p=' + (index + 1));
            await page.waitForFunction((hash) => location.hash === '#' + hash, target);
            await page.waitForSelector('main h1,main .slide');
            assert(!(await page.getByText('Archive unavailable').count()), target);
            await fits();
        }
        for (const width of [320, 430, 1280]) {
            await page.setViewportSize({ width, height: 800 });
            for (const section of ['home', 'people', 'topics', 'messages']) {
                await click('nav [href="#' + section + '"]');
                await page.waitForSelector('nav [href="#' + section + '"][aria-current]');
                await fits();
            }
        }
        await page.goto(base.href + 'messages.html');
        await page.waitForSelector('.msg');
        assert.deepEqual(errors, []);
        console.log(
            engine.name() +
                ': passed navigation, search, sources, filters, all legacy links and viewport checks'
        );
    } finally {
        await browser.close();
    }
}
