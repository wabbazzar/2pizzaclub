// Check the drawings on loopback or alongside the private photo archive.
// Pass event IDs after the origin to run only those scenes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, webkit } from 'playwright';
import { sketches, covered } from '../911/studio/scenes.js';

const base = new URL('/911/', process.argv[2]);
const preview = base.hostname.endsWith('.ts.net') && base.protocol === 'https:';
assert(preview || ['localhost','127.0.0.1'].includes(base.hostname));
const events = JSON.parse(readFileSync(new URL('../911/events.json', import.meta.url)));
const ids = process.argv.length > 3 ? process.argv.slice(3) : Object.keys(sketches);
// Wording each scene has to keep in its questions.
const wording = {
    'bowman-speech':[/part 1 of 2/, /nine minutes’ notice/, /The archive now has that order/, /no explanation from them/, /does not necessarily represent/, /48 percent sided/, /911truth.org sponsored/, /Unverified claim/i],
    'building-7-collapse':[/did not enter free fall/, /fire did not cause the collapse of WTC 7/, /only two floors/, /could not have caused/, /Unverified claim/i, /source of the sulfur/],
    'clean-break':[/no saved copy of the page/, /Unverified claim/i, /photograph of the group from 1996/],
    'hijacking-order':[/What the records show/i, /Not in this archive/, /All he had to do to stop things was do nothing/, /highly unlikely/, /Unverified claim/i],
    'north-tower-studio':[/contents of the boxes remain unknown/, /Who checked deliveries/],
    'odigo-haaretz':[/declined to release the text/, /Unverified claim/i, /no published finding from the FBI inquiry/]
};

async function check(browser, id, width) {
    const {default:scene} = await import('../911/studio/scenes/' + id + '.js');
    const asked = covered(id).flatMap(name => events.find(e => e.id === name).questions);
    const end = String(scene.end);
    const page = await browser.newPage({
        viewport:{width, height:width===390 ? 844 : 900},
        isMobile:width===390, hasTouch:width===390, serviceWorkers:'block'
    });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route =>
        new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
    await page.goto(base.href + '#' + id);
    await page.click(`#${id}[open] .source .watch`);
    await page.waitForFunction(() => document.querySelector('#time')?.valueAsNumber>100);
    await page.click('#play');
    assert.equal(await page.getAttribute('#play','aria-label'),'Play');
    const checkFit = async () => assert(await page.evaluate(() =>
        document.documentElement.scrollWidth <= innerWidth));
    const pixels = () => page.evaluate(() => document.querySelector('canvas').toDataURL());
    const chapters = page.locator('#chapters button');
    assert.equal(await chapters.count(), scene.beats.length);
    const drawings = new Set();
    for (let i=0; i<scene.beats.length-1; i++) {
        await chapters.nth(i).click();
        assert.equal(await page.inputValue('#time'), String(scene.beats[i][3]));
        assert.equal(await page.locator('#story').innerText(), scene.beats[i][2]);
        assert.equal(await page.getAttribute('.citation','href'), '../#' + (scene.records?.[i] || id));
        await checkFit();
        drawings.add(await pixels());
    }
    assert.equal(drawings.size, scene.beats.length-1);
    const before = await pixels();
    for (const t of [end, '5200', '0', String(scene.beats.at(-2)[3])]) await page.fill('#time', t);
    assert.equal((await pixels())===before,true,'Rewinding must reproduce the same line');
    const rect = await page.locator('canvas').boundingBox();
    await page.mouse.move(rect.x+rect.width*.75,rect.y+60);
    await page.mouse.down();
    await page.mouse.move(rect.x+rect.width*.45,rect.y+60,{steps:6});
    await page.mouse.up();
    assert(Number(await page.inputValue('#time'))<scene.beats.at(-2)[3]-3000);
    const questions = page.locator('#questions');
    assert(await questions.isHidden());
    const heading = async () => (await page.locator('h1').boundingBox()).y;
    const top = await heading();
    await page.fill('#time',end);
    await questions.waitFor();
    // A scene with facts ends on its summary, and nothing above it moves.
    if (scene.groups) {
        assert.equal(await page.locator('#story').innerText(), scene.summary);
        assert.equal(await heading(), top);
        assert.doesNotMatch(await questions.innerText(), /\?/);
        assert.equal(await questions.locator('h3').count(), scene.groups.length);
    } else assert(await page.locator('#story').isHidden());
    assert.equal(await questions.locator('summary').count(),asked.length);
    for (const q of await questions.locator('summary').all()) await q.click();
    for (const phrase of wording[id]) assert.match(await questions.innerText(), phrase);
    const links = await questions.locator('a').evaluateAll(all => all.map(a => a.href));
    assert.equal(links.length, asked.reduce((n,q) => n+1+(q.also?.length || 0)+(q.lead ? 1 : 0), 0));
    for (const href of links.filter(href => href.startsWith(base.origin)))
        assert((await page.request.get(href)).ok(), href);
    // A term shows its meaning, opens it as a note, and leads back to the word.
    for (const word of await questions.locator('.term').all()) {
        const note = questions.locator('.note', {has:page.locator('#' + await word.getAttribute('aria-describedby'))});
        const focused = target => target.evaluate(node => node === document.activeElement);
        assert(await note.isHidden());
        await (width===390 ? word.tap() : word.click());
        assert(await note.isVisible() && await focused(note));
        assert.equal(await word.evaluate(node => getComputedStyle(node,'::after').display), 'none');
        assert.equal((await note.locator('span').innerText()).trim(), await word.getAttribute('data-meaning'));
        await checkFit();
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        assert(await note.isHidden() && await focused(word));
        assert.equal(await word.evaluate(node => getComputedStyle(node,'::after').display), 'block');
        await checkFit();
    }
    if (scene.photo?.open || preview && scene.photo) {
        await page.locator('figure img').waitFor();
        assert(await page.locator('figure img').evaluate(img => img.naturalWidth>0));
    } else assert(await page.locator('figure').isHidden());
    await checkFit();
    await page.getByRole('button',{name:'Replay'}).click();
    assert(Number(await page.inputValue('#time'))<2000);
    assert(await questions.isHidden());
    await page.goto(new URL(sketches[id].href+'#questions',base).href);
    await questions.waitFor();
    assert.equal(await page.inputValue('#time'),end);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto(new URL(sketches[id].href,base).href);
    await page.reload();
    await page.waitForSelector('button[aria-label="Replay"]');
    await page.click('.citation');
    await page.waitForSelector(`#${scene.records?.at(-1) || id}[open] .source .watch`);
    await checkFit();
    // Every other event the sketch covers links back to it.
    for (const name of covered(id).slice(1)) {
        await page.goto(base.href + '#' + name);
        const link = page.locator(`#${name}[open] .source .watch`);
        await link.waitFor();
        assert.equal(await link.getAttribute('href'), sketches[id].href);
    }
    assert.deepEqual(errors,[]);
    console.log(id,width,'drawing, chapters, drag, replay, questions, reduced motion and evidence link passed');
    await page.close();
}

// What a visitor gets at a public address, where only free pictures ship.
async function open(browser, id, width) {
    const {default:scene} = await import('../911/studio/scenes/' + id + '.js');
    const page = await browser.newPage({viewport:{width, height:width===390 ? 844 : 900}, serviceWorkers:'block'});
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => r.status()<400 || errors.push(r.status() + ' ' + r.url()));
    await page.goto(new URL(sketches[id].href+'#questions', 'http://public.test:' + base.port + '/911/').href);
    await page.locator('#questions').waitFor();
    if (scene.photo?.open) {
        await page.locator('figure img').waitFor();
        assert(await page.locator('figure img').evaluate(img => img.naturalWidth>0));
    } else assert(await page.locator('figure').isHidden());
    // A drawing traced from a picture never appears without its credit.
    if (scene.photo?.traced && !scene.photo.open)
        assert.equal(await page.locator('.credit').innerText(), scene.photo.credit);
    else assert(await page.locator('.credit').isHidden());
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    console.log(id, width, 'public view passed');
    await page.close();
}

// WebKit, the engine in Safari, once drew the first playback at the wrong size.
// A moment has to look the same then as it does after more drawing.
async function steady(browser, id) {
    const page = await browser.newPage({viewport:{width:390, height:844}, deviceScaleFactor:3, serviceWorkers:'block'});
    page.setDefaultTimeout(8000);
    await page.route('**/*', route =>
        new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
    await page.goto(new URL(sketches[id].href, base).href);
    await page.waitForFunction(() => document.querySelector('#time')?.valueAsNumber>800);
    await page.click('#play');
    const chapters = page.locator('#chapters button');
    const ink = async i => {
        await chapters.nth(i).click();
        // Let the frame reach the screen, which is where it went wrong.
        await page.waitForTimeout(150);
        return page.evaluate(() => {
            const small = document.createElement('canvas').getContext('2d');
            small.canvas.width = 148;
            small.canvas.height = 112;
            small.drawImage(document.querySelector('canvas'), 0, 0, 148, 112);
            return [...small.getImageData(0, 0, 148, 112).data].filter((_,i) => i%4===3);
        });
    };
    const first = await ink(0);
    assert(first.some(Boolean), 'Nothing drawn: ' + id);
    await ink(1);
    await ink(2);
    const again = await ink(0);
    const change = first.reduce((sum,value,i) => sum+Math.abs(value-again[i]), 0)/first.length;
    assert(change<1, id + ' changes size after the first playback in WebKit: ' + change.toFixed(1));
    console.log(id,'first playback in WebKit passed');
    await page.close();
}

const [browser, safari] = await Promise.all([
    chromium.launch({args:['--host-resolver-rules=MAP public.test 127.0.0.1']}), webkit.launch()]);
try {
    for (const id of ids) await Promise.all([
        ...[390,1280].flatMap(width => [check(browser, id, width), ...(preview ? [] : [open(browser, id, width)])]),
        steady(safari, id)]);
} finally {
    await Promise.all([browser.close(), safari.close()]);
}
