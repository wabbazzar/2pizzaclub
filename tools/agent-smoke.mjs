// Run against the private preview. The first answer on each viewport is real.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from 'playwright';

const base = new URL('/911/', process.argv[2]);
assert(base.protocol === 'https:' && base.hostname.endsWith('.ts.net'), 'Use a private preview');
const endpoint = new URL('/ask/', base).href;
const browser = await chromium.launch();
try {
    for (const [width, height] of [[390, 844], [1280, 900]]) {
        const page = await browser.newPage({
            viewport: { width, height }, reducedMotion: 'reduce', serviceWorkers: 'block',
            isMobile: width === 390, hasTouch: width === 390,
        });
        page.setDefaultTimeout(8000);
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.route('**/*', route =>
            new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort()
        );
        const fits = async () => assert(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            'Horizontal overflow at ' + width + 'px'
        );
        const status = page.locator('#reply-status');
        const passages = page.locator('#passages article:visible');
        const answer = passages.filter({ hasText: /two weeks/i }).first();
        const submit = async (question = 'When did Zim move?') => {
            await page.fill('#question', question);
            const [response] = await Promise.all([
                page.waitForResponse(r => r.url() === endpoint && r.request().method() === 'POST',
                    { timeout: 150000 }),
                page.click('#ask'),
            ]);
            assert.equal(response.request().postDataJSON().question, question);
            return response;
        };

        await page.goto(base.href);
        await page.locator('#assistant').waitFor();
        await page.locator('details[data-record]').first().waitFor();
        assert(await status.getAttribute('aria-live'));
        await fits();
        await page.click('#engine summary');
        assert.match(await page.locator('#engine').innerText(), /MiniLM/);
        await fits();
        await page.click('#engine summary');
        await page.selectOption('#scope', 'archive');
        await fits();
        if (process.env.PREVIEW_SHOTS) {
            await page.screenshot({ path: join(process.env.PREVIEW_SHOTS, 'start-' + width + '.png') });
        }
        if (width === 390) {
            const event = page.locator('#north-tower-studio');
            const title = await event.locator('.title').textContent();
            const text = await event.locator('.event').evaluate(el => el.lastChild.textContent);
            const response = await submit('what is the significance of this event: ' + title + ' ' + text);
            assert.equal(response.status(), 200);
            const note = page.locator('#passages > .questions:first-child');
            await note.waitFor();
            assert.equal(await note.locator('.lead').count(), 0);
            await note.locator('summary').first().click();
            assert.equal(await note.locator('p').first().textContent(), await event.locator('.questions p').first().textContent());
            assert.equal(await note.locator('a').first().getAttribute('href'), await event.locator('.questions a').first().getAttribute('href'));
            assert.doesNotMatch(await page.locator('#passages').textContent(), /BB-18|camouflage, not the cargo/);
            await fits();
            await page.click('#clear-answer');
        }
        const real = await submit();
        assert.equal(real.status(), 200);
        assert.equal(real.request().postDataJSON().events, undefined);
        await answer.waitFor();
        assert.match(await answer.locator('h3').innerText(), /^(Editorial account|Source quotation)$/);
        const links = await answer.locator('a').evaluateAll(items => items.map(a => a.href));
        assert(links.some(href => /(^|\.)vedp\.org$/.test(new URL(href).hostname)),
            'Missing Virginia citation on the timing passage');
        await fits();
        if (process.env.PREVIEW_SHOTS) {
            await page.locator('#assistant').evaluate(el => el.scrollIntoView({ block: 'start' }));
            await page.screenshot({ path: join(process.env.PREVIEW_SHOTS, 'agent-' + width + '.png') });
        }
        await page.click('#show-events');
        const rows = page.locator('details[data-record]:visible');
        await page.waitForFunction(() => Array.from(document.querySelectorAll('details[data-record]'))
            .filter(el => el.getClientRects().length).length === 2);
        const slugs = await rows.evaluateAll(items => items.map(row => row.id).sort());
        assert.deepEqual(slugs, ['zim-announcement', 'zim-relocation']);
        assert.deepEqual(await rows.evaluateAll(items => items.map(row => row.dataset.record)),
            ['2001-zim-001', '2001-zim-001']);

        // Isolate the UI states without asking the model to manufacture errors.
        await page.selectOption('#scope', 'visible');
        const replay = await real.json();
        const sequence = [
            { status: 200, json: { passages: [] } },
            { status: 503, json: { error: 'Temporarily unavailable' } },
            { status: 200, json: replay },
        ];
        await page.route(endpoint, route => route.fulfill(sequence.shift()));
        const scoped = async code => {
            const result = await submit();
            assert.equal(result.status(), code);
            assert.deepEqual(result.request().postDataJSON().events.sort(), slugs);
            await page.waitForFunction(() => !document.querySelector('#ask').disabled &&
                document.querySelector('#reply-status').innerText.trim().length > 0);
        };
        await scoped(200);
        await passages.first().waitFor({ state: 'hidden' });
        const empty = await status.innerText();
        await scoped(503);
        assert.notEqual(await status.innerText(), empty, 'Error must differ from no matches');
        assert.equal(await passages.count(), 0);
        await scoped(200);
        await answer.waitFor();
        assert.match(await answer.locator('h3').innerText(), /^(Editorial account|Source quotation)$/);
        await fits();
        assert.deepEqual(errors, []);
        console.log(width + '×' + height, 'live answer 200, Virginia citation, two Zim events, scoped empty, 503 and retry passed');
        await page.close();
    }
} finally {
    await browser.close();
}
