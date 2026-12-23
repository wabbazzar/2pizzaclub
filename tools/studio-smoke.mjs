// Check the standalone drawing on loopback or alongside the private photo archive.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = new URL('/911/', process.argv[2]);
const preview = base.hostname.endsWith('.ts.net') && base.protocol === 'https:';
assert(preview || ['localhost','127.0.0.1'].includes(base.hostname));
const browser = await chromium.launch();
try {
    for (const width of [390,1280]) {
        const page = await browser.newPage({
            viewport:{width, height:width===390 ? 844 : 900},
            isMobile:width===390, hasTouch:width===390, serviceWorkers:'block'
        });
        page.setDefaultTimeout(6000);
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.route('**/*', route =>
            new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
        await page.goto(base.href);
        await page.click('.heading .watch');
        await page.waitForFunction(() => document.querySelector('#time')?.valueAsNumber>100);
        await page.click('#play');
        assert.equal(await page.getAttribute('#play','aria-label'),'Play');
        const checkFit = async () => assert(await page.evaluate(() =>
            document.documentElement.scrollWidth <= innerWidth));
        const pixels = () => page.evaluate(() => document.querySelector('canvas').toDataURL());
        const drawings = new Set();
        for (const label of ['Skyline','Balcony','Studio']) {
            await page.getByRole('button',{name:new RegExp(label)}).click();
            await checkFit();
            drawings.add(await pixels());
        }
        assert.equal(drawings.size,3);
        const before = await pixels();
        await page.fill('#time','5200');
        await page.fill('#time','12700');
        assert.equal((await pixels())===before,true,'Rewinding must reproduce the same line');
        const rect = await page.locator('canvas').boundingBox();
        await page.mouse.move(rect.x+rect.width*.75,rect.y+60);
        await page.mouse.down();
        await page.mouse.move(rect.x+rect.width*.45,rect.y+60,{steps:6});
        await page.mouse.up();
        assert(Number(await page.inputValue('#time'))<9000);
        const questions = page.locator('#questions');
        assert(await questions.isHidden());
        await page.fill('#time','16000');
        await questions.waitFor();
        assert.equal(await questions.locator('summary').count(),3);
        for (const q of await questions.locator('summary').all()) await q.click();
        assert.match(await questions.innerText(), /contents of the boxes remain unknown/);
        assert.match(await questions.innerText(), /Who checked deliveries/);
        assert.equal(await questions.locator('a').count(),4);
        if (preview) {
            await page.locator('figure img').waitFor();
            assert(await page.locator('figure img').evaluate(img => img.naturalWidth>0));
        }
        await checkFit();
        await page.getByRole('button',{name:'Replay'}).click();
        assert(Number(await page.inputValue('#time'))<2000);
        assert(await questions.isHidden());
        await page.goto(new URL('studio/#questions',base).href);
        await questions.waitFor();
        assert.equal(await page.inputValue('#time'),'16000');
        await page.emulateMedia({reducedMotion:'reduce'});
        await page.reload();
        await page.waitForSelector('button[aria-label="Replay"]');
        await page.click('.citation');
        await page.waitForSelector('#north-tower-studio[open] .source .watch');
        await checkFit();
        assert.deepEqual(errors,[]);
        console.log(width,'drawing, chapters, drag, replay, reduced motion and evidence link passed');
        await page.close();
    }
} finally {
    await browser.close();
}
