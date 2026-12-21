// Serve the repo root locally, then run node tools/efta-smoke.mjs http://localhost:8000
// Requires Playwright with Chromium and WebKit. No access to the live archive.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fixture } from './efta-search/fixture.mjs';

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
        await click('.scopes a[href^="#home"]');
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
        await click('.scopes a[href^="#messages&"]');
        await check('10 matches');
        await click('.group');
        await check('Conversation');
        await click('.back-link');
        await check('10 matches');
        await click('.seg a:last-child');
        await page.waitForSelector('.scopes a:last-child.on');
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
        await checkRecords(page, engine.name(), requests, fits);
        assert.deepEqual(errors, []);
        console.log(
            engine.name() +
                ': passed navigation, search, sources, filters, all legacy links and viewport checks'
        );
    } finally {
        await browser.close();
    }
}

async function checkRecords(page, engine, requests, fits) {
    const files = fixture();
    const pointer = {
        manifest: base.origin + '/fixture-v1/manifest.json',
        sha256: createHash('sha256').update(files.get('manifest.json')).digest('hex'),
    };
    const reads = [];
    let fault;
    await page.route(pointer.manifest.replace('manifest.json', '**'), async route => {
        const request = route.request();
        const url = new URL(request.url());
        const name = url.pathname.split('/').pop();
        reads.push(name);
        const bytes = files.get(name);
        assert(bytes && !url.search && !request.postData());
        const range = /^bytes=(\d+)-(\d+)$/.exec(request.headers().range);
        if (fault === name) return route.fulfill({ status: 429, body: '' });
        if (!range) {
            assert(['manifest.json', 'dir.gz', 'hotdir.gz'].includes(name));
            return route.fulfill({ body: bytes });
        }
        const [, start, end] = range.map(Number);
        return route.fulfill({
            status: 206,
            headers: { 'Content-Range': 'bytes ' + start + '-' + end + '/' + bytes.length },
            body: bytes.subarray(start, end + 1),
        });
    });
    const pointerURL = new URL('search-manifest.json', base).href;
    await page.route(pointerURL, route =>
        fault === 'pointer' ? route.fulfill({ status: 404, body: '' }) : route.fulfill({ json: pointer }));
    const text = value => page.getByText(value, { exact: true }).first().waitFor();
    const click = selector => page.locator(selector).first().click();
    const query = async value => {
        await page.fill('main input[type=search]', value);
        await page.keyboard.press('Enter');
    };
    const close = async () => {
        await page.keyboard.press('Escape');
        await page.waitForSelector('#reader', { state: 'hidden' });
    };
    const shot = async (width, suffix) => {
        await fits();
        if (process.env.EFTA_REVIEW_DIR) await page.screenshot({
            path: process.env.EFTA_REVIEW_DIR + '/' + engine + '-' + width + '-' + suffix + '.png',
        });
    };

    assert(!requests.has('/efta/search-manifest.json'));
    await page.goto(base.href + '#messages&sources=financial');
    assert.equal(await page.locator('[data-key=sender]').inputValue(), '');
    assert(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches));
    await page.setViewportSize({ width: 390, height: 844 });
    await shot(390, 'messages');
    const search = page.locator('main input[type=search]');
    const ready = () => page.waitForFunction(() => document.querySelector('.record') &&
        !document.querySelector('.preview[aria-busy]'));
    await search.pressSequentially('grape soda', { delay: 25 });
    assert(!requests.has('/efta/search-manifest.json'));
    await text('9 records');
    assert.equal(new URL(page.url()).hash, '#records&q=grape+soda');
    assert.equal(await page.locator('#sections a').count(), 4);
    assert.equal(await page.locator('#sections [aria-current]').getAttribute('href'), '#home');
    await ready();
    assert.equal(await page.locator('.record:has(mark)').count(), 9);
    assert.equal(await page.locator('.preview').last().textContent(), 'pizza and grape soda');
    assert(reads.includes('text.gz'));
    assert.equal(reads.filter(name => name === 'textdir.gz').length, 1);
    assert(await search.evaluate(input => input === document.activeElement));
    const beforeDraft = reads.length;
    await search.fill('draft');
    await text('Searching all records…');
    assert.equal(await page.locator('.record').count(), 0);
    assert.equal(reads.length, beforeDraft);
    await search.fill('grape soda');
    await search.blur();
    await text('EFTA02647479');
    await ready();
    for (const width of [320, 390, 430, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        await shot(width, 'results');
        const button = page.locator('.record a').last();
        await button.evaluate(el => el.scrollIntoView({ block: 'center' }));
        await button.focus();
        const scroll = await page.evaluate(() => scrollY);
        if (width === 390) {
            await page.waitForFunction(y => history.state.scroll === y, scroll);
            await page.reload();
            await text('9 records');
            await page.waitForFunction(y => document.activeElement === [...document.querySelectorAll('.record a')].at(-1)
                && Math.abs(scrollY - y) <= 1, scroll);
        }
        await page.keyboard.press('Enter');
        await page.waitForSelector('#reader mark');
        assert.equal(await page.locator('#reader mark').textContent(), 'grape soda');
        await shot(width, 'reader');
        await close();
        await page.waitForFunction(y => document.activeElement === [...document.querySelectorAll('.record a')].at(-1)
            && Math.abs(scrollY - y) <= 1, scroll);
        await page.evaluate(() => window.scrollTo(0, 0));
    }
    await page.goto(base.href + '#messages&q=grape+soda');
    await page.waitForURL('**/#records&q=grape+soda');
    await text('9 records');
    await ready();
    const deepLink = await page.locator('.record a').last().getAttribute('href');
    await page.goto(base.href + deepLink);
    await page.waitForSelector('#reader mark');
    assert.equal(await page.locator('#reader code').textContent(), 'SAMPLE7');
    assert((await page.title()).includes('SAMPLE7'));
    await close();
    assert.equal(await page.evaluate(() => document.activeElement.dataset.doc), 'SAMPLE7');
    await click('.scopes a[href^="#messages&"]');
    await text('0 matches');
    assert.equal(await search.inputValue(), 'grape soda');
    assert.equal(await page.locator('[data-key=sender]').inputValue(), '');
    await click('.scopes a:last-child');
    await text('0 email threads');
    await click('[data-action=erase]');
    await page.waitForSelector('.thread');
    assert.equal(await search.inputValue(), '');
    await search.fill('zzqnomatch3754109');
    await text('No records match this phrase');
    await page.goBack();
    await page.waitForSelector('.thread');
    await click('nav [href="#home"]');
    await page.waitForSelector(".hero");
    await query('pizza');
    await text('11 records');
    await ready();
    assert.equal(await page.locator('.preview').first().locator('mark').count(), 2);
    assert.equal(await page.locator('.preview b').count(), 0);
    assert((await page.locator('.preview').first().textContent()).startsWith('<b>'));
    await click('[data-key=forms]');
    await text('12 records');
    await click('.record-pages a');
    await text('Page 2 of 2');
    await page.reload();
    await text('Page 2 of 2');
    assert(await page.locator('[data-key=forms]').isChecked());
    await click('[data-key=forms]');
    await text('11 records');
    await click('.record a');
    await text('Alternate transcription');
    assert.equal(await page.locator('#reader b').count(), 0);
    assert((await page.locator('#reader .passage p').textContent()).startsWith('<b>'));
    await click('[data-action=next-match]');
    await text('Match 2 of 2');
    assert(await page.locator('[data-action=prior-match]').evaluate(b => b === document.activeElement));
    await page.reload();
    await text('Match 2 of 2');
    await click('[data-action=prior-match]');
    await text('Match 1 of 2');
    await page.goBack();
    await page.waitForSelector('#reader', { state: 'hidden' });
    await query('empty_001');
    await text('1 record');
    await ready();
    assert.equal(await page.locator('.record code mark').textContent(), 'EMPTY_001');
    await click('.record a');
    await text('Document ID match');
    await text('Only the document ID is available for this record.');
    await close();
    await query('deposition deja');
    await page.waitForSelector('.preview mark');
    assert.equal(await page.locator('.preview mark').textContent(), 'Dépôsition, déjà');
    await query('EFTA02647479');
    await page.waitForSelector('.record code mark');
    assert.equal(await page.locator('.preview').textContent(), 'grape soda');
    fault = 'pointer';
    await query('pizza');
    await text('Record search unavailable');
    fault = null;
    await click('[data-action=retry]');
    await text('11 records');
    await page.context().setOffline(true);
    await query('grape soda');
    await text('You’re offline. Reconnect and try again.');
    await page.context().setOffline(false);
    fault = 'positions.gz';
    await page.reload();
    await text('Access is limited. Wait a few minutes and try again.');
    fault = 'text.gz';
    await click('[data-action=retry]');
    await text('9 records');
    await ready();
    assert.equal(await page.locator('.record').count(), 9);
    await text('Preview unavailable. Open this record to retry.');
    await click('.record a');
    await text('Passage unavailable');
    fault = null;
    await click('[data-action=retry-source]');
    await page.waitForSelector('#reader mark');
    await close();
    assert(![...requests].some(url => /grape|soda|pizza|ice\.wabbazzar/i.test(url)));
    console.log(engine, 'record journey, keyboard, focus, scroll, plural, page, reader, retries and isolation passed');
}
