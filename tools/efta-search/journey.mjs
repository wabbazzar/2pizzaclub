// Pass --journey to check.mjs with the reviewed build directory. With a
// second (CDN release URL) argument, test the actual published Pages origin.
import assert from 'node:assert/strict';

export async function checkJourney({ page, name, origin, pointer, oracle, hosted }) {
    const edge = new URL(pointer.manifest).origin;
    const reads = [], errors = [], checks = [];
    const grape = oracle.answers.find(r => r.query === 'grape soda');
    const pizza = oracle.answers.find(r => r.query === 'pizza' && !r.forms);
    const alternate = pizza.first.find(([row]) =>
        pizza.hits.filter(hit => Math.floor(hit / 2 ** 27) === row)
            .every(hit => Math.floor(hit % 2 ** 27 / 2 ** 25) === 2));
    assert(alternate, 'Expected an alternate-only result on the first page');
    assert.equal(grape.count, 9);
    const phraseID = 'EFTA02647479';
    if (hosted) assert(/^https:\/\/[a-z0-9]+\.cloudfront\.net$/.test(edge));
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {
        const url = new URL(request.url());
        if (url.origin === edge) reads.push(url.pathname.split('/').pop());
        if (/grape|soda|pizza|ice\.wabbazzar/i.test((url.pathname + url.search).replace('/2pizzaclub', '')) ||
            request.postData()) errors.push('Unexpected query in request');
        if (![origin, edge, 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'].includes(url.origin)) {
            errors.push('Unexpected origin ' + url.origin);
        }
    });
    let partials = 0;
    page.on('response', response => {
        const url = new URL(response.url());
        if (url.pathname === '/efta/search-manifest.json') {
            checks.push(response.json().then(actual => actual.manifest === pointer.manifest &&
                actual.sha256 === pointer.sha256).catch(() => false));
        }
        if (url.origin === edge && response.request().headers().range) {
            if (response.status() !== 206 || !response.headers()['content-range']) errors.push('Invalid range');
            else partials++;
        }
    });
    if (!hosted) {
        await page.route('**/*', route => [origin, edge].includes(new URL(route.request().url()).origin)
            ? route.continue() : route.abort());
    }
    const exact = text => page.getByText(text, { exact: true }).first().waitFor();
    const results = page.locator('.record code');
    const search = page.locator('main input[type=search]');
    const display = new Intl.NumberFormat('en-US');
    const open = async (id, pattern) => {
        const button = page.locator('.record a[data-doc="' + id + '"]');
        await button.scrollIntoViewIfNeeded();
        await button.focus();
        const scroll = await page.evaluate(() => scrollY);
        await page.keyboard.press('Enter');
        const mark = page.locator('#reader mark');
        await mark.waitFor();
        assert(pattern.test(await mark.textContent()), 'Expected a source match');
        assert.equal(await page.locator('#reader code').textContent(), id);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        if (id === alternate[1]) await page.getByText(/^Alternate transcription/).first().waitFor();
        await page.keyboard.press('Escape');
        await page.waitForSelector('#reader', { state: 'hidden' });
        await page.waitForFunction(({ scroll, id }) =>
            document.activeElement.dataset.doc === id && Math.abs(scrollY - scroll) <= 1, { scroll, id });
    };

    await page.goto(origin + '/efta/#messages', { waitUntil: 'domcontentloaded' });
    await search.waitFor();
    assert.equal(await page.locator('[data-key=sender]').inputValue(), '');
    assert.equal(reads.length, 0);
    await search.fill(grape.query);
    await exact('9 records');
    await page.waitForFunction(() => document.querySelectorAll('.record:has(.preview mark)').length === 9);
    assert(await search.evaluate(input => input === document.activeElement));
    for (const passage of await page.locator('.preview').allTextContents()) {
        assert(/grape\W+soda/i.test(passage) && passage.length > grape.query.length);
    }
    assert((await page.locator('.preview mark').allTextContents()).every(text => /^grape\W+soda$/i.test(text)));
    assert.deepEqual(await results.allTextContents(), grape.first.map(row => row[1]));
    await open(phraseID, /grape\W+soda/i);
    assert(reads.includes('text.gz'));
    await search.fill('pizza');
    await page.keyboard.press('Enter');
    await exact(display.format(pizza.count) + ' records');
    assert.deepEqual(await results.allTextContents(), pizza.first.map(row => row[1]));
    await page.waitForFunction(() => document.querySelectorAll('.record:has(.preview mark)').length === 10);
    assert((await page.locator('.preview mark').allTextContents()).every(text => /^pizza$/i.test(text)));
    await open(alternate[1], /^pizza$/i);
    assert(checks.length >= 2 && (await Promise.all(checks)).every(Boolean), 'Unexpected release pointer');
    assert(partials > 0 && reads.includes('positions.gz'));
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ name, origin, edge, reads: reads.length, partials,
        count: grape.count, phraseID, alternate: alternate[1], restored: true }));
}
