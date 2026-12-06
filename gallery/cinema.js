// gallery/cinema.js
//
// "CINEMA" mode: plays every captured video back-to-back, full-screen,
// grouped by shared themes. Consumes the live data (gallery DOM + the
// DAG from dag.js) so newly ingested captures auto-appear in the
// play order without any manual list to maintain.

(function () {
    'use strict';

    // ---- mount the marquee button ----
    const intro = document.querySelector('.gallery-intro');
    if (!intro) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cinema-btn';
    btn.setAttribute('aria-label', 'Play all captures full-screen in cinema mode');
    btn.innerHTML = `
        <span class="cinema-btn-bulbs" aria-hidden="true"></span>
        <span class="cinema-btn-icon" aria-hidden="true">▶</span>
        <span class="cinema-btn-label">Cinema</span>
        <span class="cinema-btn-sub">play all · grouped by theme</span>
        <span class="cinema-btn-bulbs cinema-btn-bulbs-bottom" aria-hidden="true"></span>
    `;
    intro.appendChild(btn);

    // ---- curated selections (sources/captures/selections.json) ----
    // Hand-picked queues that play exactly their listed captures, in listed order,
    // independent of the theme filter. One button per selection mounts under the marquee.
    let selections = {};
    let activeSelection = null; // slug while a selection is playing
    const selectionsReady = fetch('../sources/captures/selections.json', { cache: 'no-cache' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => { selections = (j && j.selections) || {}; renderSelections(); })
        .catch(() => {});

    function renderSelections() {
        const slugs = Object.keys(selections).filter((s) => (selections[s].captures || []).length);
        if (!slugs.length) return;
        const el = document.createElement('div');
        el.className = 'cinema-selections';
        el.innerHTML = '<span class="cinema-selections-label">// selections</span>' + slugs.map((s) => {
            const n = selections[s].captures.length;
            return `<button class="cinema-selection" type="button" data-selection="${escAttr(s)}"><span class="cinema-selection-icon" aria-hidden="true">▶</span>${escHtml(s)}<span class="cinema-selection-count">${n} video${n === 1 ? '' : 's'}</span></button>`;
        }).join('');
        btn.insertAdjacentElement('afterend', el);
        el.querySelectorAll('.cinema-selection').forEach((b) => {
            b.addEventListener('click', () => launchCinema(null, b.dataset.selection));
        });
    }

    // gallery.js fires `gallery:rendered` once every item is in the DOM. Anything that
    // builds a play order from the DOM before that would miss the not-yet-rendered reels.
    function whenGalleryRendered() {
        if (window.__galleryRendered) return Promise.resolve();
        return Promise.race([
            new Promise((resolve) => document.addEventListener('gallery:rendered', resolve, { once: true })),
            new Promise((resolve) => setTimeout(resolve, 30000)),
        ]);
    }

    // ---- theme-picker state (shared across inline picker + bottom-sheet tab) ----
    // Three-state per chip: off → include → exclude → off.
    const includeThemes = new Set();
    const excludeThemes = new Set();
    const UNTAGGED = '(untagged)'; // synthetic chip so empty-themes captures are filterable

    // Expose picker state for the mobile bottom-sheet (gallery-nav.js).
    window.__cinemaThemes = {
        include: includeThemes,
        exclude: excludeThemes,
        UNTAGGED,
        // toggle returns the new state for callers that want to update UI
        toggle(theme) {
            if (includeThemes.has(theme)) {
                includeThemes.delete(theme);
                excludeThemes.add(theme);
            } else if (excludeThemes.has(theme)) {
                excludeThemes.delete(theme);
            } else {
                includeThemes.add(theme);
            }
            writeUrlState();
            updatePickerStates();
            updateCinemaButton();
            document.dispatchEvent(new CustomEvent('cinema:themes-changed'));
            return stateOf(theme);
        },
        stateOf,
        clear() {
            includeThemes.clear();
            excludeThemes.clear();
            writeUrlState();
            updatePickerStates();
            updateCinemaButton();
            document.dispatchEvent(new CustomEvent('cinema:themes-changed'));
        },
        // Lets the bottom-sheet build its chips with the same data + counts cinema uses.
        getIndex() { return buildThemesIndex(); },
    };

    function stateOf(theme) {
        if (includeThemes.has(theme)) return 'include';
        if (excludeThemes.has(theme)) return 'exclude';
        return 'off';
    }

    // DAG-readiness gate: dag.js fires `receipts:dag-ready` after every evidence
    // record is fetched. Until then, buildPlayOrder() has no themes and we'd
    // bucket everything as 'unsorted'.
    let dagReady = !!(window.RECEIPTS_DAG && window.RECEIPTS_DAG.nodes && window.RECEIPTS_DAG.nodes.some((n) => n.type === 'claim'));
    document.addEventListener('receipts:dag-ready', () => {
        dagReady = true;
        btn.classList.remove('cinema-btn-loading');
        renderThemePicker(); // re-render now that we know theme counts
        updateCinemaButton();
    });
    if (!dagReady) btn.classList.add('cinema-btn-loading');

    btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        await launchCinema();
    });

    // ---- inline theme picker (mounts under .cinema-btn) ----
    let pickerEl = null;
    let pickerPanel = null;

    function renderThemePicker() {
        if (!pickerEl) {
            pickerEl = document.createElement('div');
            pickerEl.className = 'cinema-theme-picker';
            pickerEl.innerHTML = `
                <button class="cinema-theme-picker-toggle" type="button" aria-expanded="false">// or pick themes ▾</button>
                <div class="cinema-theme-picker-panel" hidden>
                    <div class="cinema-theme-picker-chips"></div>
                    <div class="cinema-theme-picker-foot">
                        <span class="cinema-theme-picker-hint">tap once = include · tap twice = exclude · tap again = off</span>
                        <button class="cinema-theme-picker-clear" type="button" hidden>clear</button>
                    </div>
                </div>
            `;
            intro.appendChild(pickerEl);
            pickerPanel = pickerEl.querySelector('.cinema-theme-picker-panel');
            const toggleBtn = pickerEl.querySelector('.cinema-theme-picker-toggle');
            toggleBtn.addEventListener('click', () => {
                const open = pickerPanel.hasAttribute('hidden');
                if (open) {
                    pickerPanel.removeAttribute('hidden');
                    toggleBtn.setAttribute('aria-expanded', 'true');
                    toggleBtn.textContent = '// or pick themes ▴';
                } else {
                    pickerPanel.setAttribute('hidden', '');
                    toggleBtn.setAttribute('aria-expanded', 'false');
                    toggleBtn.textContent = '// or pick themes ▾';
                }
            });
            pickerEl.querySelector('.cinema-theme-picker-clear').addEventListener('click', () => {
                window.__cinemaThemes.clear();
            });
        }
        const chipsContainer = pickerEl.querySelector('.cinema-theme-picker-chips');
        const index = buildThemesIndex();
        if (!index.length) {
            chipsContainer.innerHTML = '<span class="cinema-theme-picker-empty">no themes yet — try the marquee button</span>';
            return;
        }
        chipsContainer.innerHTML = index.map(([t, n]) => chipHtml(t, n)).join('');
        chipsContainer.querySelectorAll('.theme-chip').forEach((el) => {
            el.addEventListener('click', () => window.__cinemaThemes.toggle(el.dataset.theme));
        });
        // Auto-open picker if URL boots with a theme filter, so users see the active state.
        if ((includeThemes.size > 0 || excludeThemes.size > 0) && pickerPanel.hasAttribute('hidden')) {
            pickerEl.querySelector('.cinema-theme-picker-toggle').click();
        }
        updatePickerStates();
    }

    function chipHtml(theme, count) {
        const label = theme === UNTAGGED ? `${theme}` : theme;
        return `<button class="theme-chip" type="button" data-theme="${escAttr(theme)}" data-state="off" aria-pressed="false">${escHtml(label)} · ${count}</button>`;
    }

    function updatePickerStates() {
        document.querySelectorAll('.cinema-theme-picker .theme-chip, .mnav-cinema-themes .theme-chip').forEach((el) => {
            const s = stateOf(el.dataset.theme);
            el.dataset.state = s;
            el.classList.toggle('is-active', s === 'include');
            el.setAttribute('aria-pressed', s === 'include' ? 'true' : 'false');
        });
        // show/hide the inline "clear" button
        if (pickerEl) {
            const clearBtn = pickerEl.querySelector('.cinema-theme-picker-clear');
            if (clearBtn) clearBtn.hidden = includeThemes.size === 0 && excludeThemes.size === 0;
        }
    }

    function updateCinemaButton() {
        const label = btn.querySelector('.cinema-btn-label');
        const sub = btn.querySelector('.cinema-btn-sub');
        if (!label || !sub) return;
        const hasFilter = includeThemes.size > 0 || excludeThemes.size > 0;
        if (!hasFilter) {
            label.textContent = 'Cinema';
            sub.textContent = 'play all · grouped by theme';
            btn.disabled = false;
            btn.removeAttribute('title');
            btn.classList.remove('cinema-btn-disabled');
            return;
        }
        const order = buildPlayOrder({ include: includeThemes, exclude: excludeThemes });
        if (order.length === 0) {
            label.textContent = 'Cinema';
            sub.textContent = 'no captures match — clear filters';
            btn.disabled = true;
            btn.setAttribute('title', 'no captures match — clear filters');
            btn.classList.add('cinema-btn-disabled');
        } else {
            label.textContent = 'Cinema';
            sub.textContent = `${order.length} video${order.length === 1 ? '' : 's'} queued`;
            btn.disabled = false;
            btn.removeAttribute('title');
            btn.classList.remove('cinema-btn-disabled');
        }
    }

    // ---- URL state read/write ----
    // ?cinema=1                              — play all (existing)
    // ?cinema=<capture-id>                   — start at that capture (existing)
    // ?cinema=1&themes=epstein,israel        — include OR
    // ?cinema=1&exclude=epstein              — exclude
    // ?cinema=1&selection=<slug>             — play a curated selection (see selections.json)
    // ?themes=… alone (no cinema=) is also honored so the picker can deep-link without
    // auto-launching the overlay (matches landing-on-the-gallery-with-a-filter behavior).
    function readUrlState() {
        const url = new URL(window.location.href);
        const themesParam = url.searchParams.get('themes');
        const excludeParam = url.searchParams.get('exclude');
        if (themesParam) {
            for (const t of themesParam.split(',').map((s) => s.trim()).filter(Boolean)) includeThemes.add(t);
        }
        if (excludeParam) {
            for (const t of excludeParam.split(',').map((s) => s.trim()).filter(Boolean)) excludeThemes.add(t);
        }
    }

    function writeUrlState() {
        const url = new URL(window.location.href);
        if (includeThemes.size > 0) url.searchParams.set('themes', [...includeThemes].sort().join(','));
        else url.searchParams.delete('themes');
        if (excludeThemes.size > 0) url.searchParams.set('exclude', [...excludeThemes].sort().join(','));
        else url.searchParams.delete('exclude');
        window.history.replaceState({}, '', url.toString());
    }

    // Build [theme, count] sorted by count desc, name asc. Includes a synthetic
    // (untagged) bucket if any capture has zero themes so it can be filtered too.
    function buildThemesIndex() {
        const items = Array.from(document.querySelectorAll('.gallery-item'));
        const themesByCapture = computeThemesByCapture();
        const counts = new Map();
        let untaggedCount = 0;
        for (const it of items) {
            const id = it.dataset.captureId;
            const themes = themesByCapture.get(id) || [];
            if (themes.length === 0) {
                untaggedCount++;
                continue;
            }
            for (const t of themes) counts.set(t, (counts.get(t) || 0) + 1);
        }
        const arr = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
        if (untaggedCount > 0) arr.push([UNTAGGED, untaggedCount]);
        return arr;
    }

    async function launchCinema(startCaptureId, selection) {
        if (selection && selections[selection]) await whenGalleryRendered();
        if (!dagReady) {
            btn.classList.add('cinema-btn-loading');
            await Promise.race([
                new Promise((resolve) => document.addEventListener('receipts:dag-ready', resolve, { once: true })),
                new Promise((resolve) => setTimeout(resolve, 8000))
            ]);
            btn.classList.remove('cinema-btn-loading');
        }
        activeSelection = (selection && selections[selection]) ? selection : null;
        const order = activeSelection
            ? buildSelectionOrder(activeSelection)
            : buildPlayOrder({ include: includeThemes, exclude: excludeThemes });
        if (!order.length) { activeSelection = null; return; }
        let startIdx = 0;
        if (startCaptureId) {
            const found = order.findIndex((e) => e.id === startCaptureId);
            if (found >= 0) startIdx = found;
        }
        startCinema(order, startIdx);
    }

    // ---- deep-link auto-launch: ?cinema=1 starts at the first item,
    //                             ?cinema=<capture-id> starts at that capture,
    //                             &selection=<slug> plays that curated queue.
    //
    // Waits for the full gallery DOM (gallery:rendered) and the selections file;
    // launchCinema() then waits for the DAG (themes). Launching off a partial DOM
    // used to start the wrong reel when the target hadn't rendered yet.
    readUrlState();
    const urlParams = new URLSearchParams(window.location.search);
    const cinemaParam = urlParams.get('cinema');
    if (cinemaParam) {
        Promise.all([whenGalleryRendered(), selectionsReady]).then(() =>
            launchCinema(cinemaParam !== '1' ? cinemaParam : null, urlParams.get('selection')));
    }

    // Even without auto-launch, render the picker once the gallery+DAG are ready so
    // the chip strip reflects current counts. MutationObserver covers async ingest.
    function tryRenderPicker() {
        if (!dagReady) return;
        if (document.querySelectorAll('.gallery-item').length === 0) return;
        renderThemePicker();
        updateCinemaButton();
    }
    tryRenderPicker();
    const galleryList = document.getElementById('gallery-list');
    if (galleryList) {
        new MutationObserver(() => tryRenderPicker()).observe(galleryList, { childList: true });
    }

    // ---- build play order from live data ----
    // Source of truth: the rendered gallery items (so we play what the reader can see).
    // Theme data: pulled from window.RECEIPTS_DAG (built at runtime by dag.js, includes
    // every capture's evidence_records[] → themes[]). New ingests show up automatically.
    //
    // Ordering strategy: greedy chain by theme overlap. Start with the capture whose
    // primary theme has the largest group, then at each step pick the unplayed capture
    // with the largest shared-themes set with the just-played one (Jaccard-style tie-break
    // by posted date). This yields smooth thematic transitions instead of hard cuts.
    // Defensive: cinema groups by subject, not by record state. If a meta-tag
    // (record-state signal like 'contested' or vacuous like 'evidence') ever
    // sneaks into a record's themes[] array, drop it here so it can't drive
    // grouping. Source-of-truth for the project taxonomy is sources/SCHEMA.md;
    // the rule for inclusion in this set is: would this tag tell a viewer what
    // the reel is ABOUT? If no, it's meta — strip it.
    const META_TAGS = new Set(['contested', 'evidence', 'alt-theory', 'documents']);

    function computeThemesByCapture() {
        const dag = window.RECEIPTS_DAG;
        const themesByCapture = new Map();
        if (dag && dag.nodes) {
            const claimById = new Map();
            for (const n of dag.nodes) {
                if (n.type === 'claim') claimById.set(n.id, n);
            }
            for (const n of dag.nodes) {
                if (n.type !== 'capture') continue;
                const themes = new Set();
                for (const eid of (n.evidence_records || [])) {
                    const claim = claimById.get(`claim:${eid}`);
                    if (claim && claim.themes) {
                        for (const t of claim.themes) {
                            if (!META_TAGS.has(t)) themes.add(t);
                        }
                    }
                }
                const captureId = n.id.replace(/^capture:/, '');
                themesByCapture.set(captureId, Array.from(themes).sort());
            }
        }
        return themesByCapture;
    }

    // ---- A/B/C "substance" weight per capture ----
    // The editorial pass decomposes each reel into Group A (verifiable / primary-sourced),
    // Group B (real but disputed), and Group C (invented / unsupported), recorded on the
    // capture as `editorial_split: {a, b, c}` (see meta.json). A theme-filtered cinema ranks
    // by `a + b` — the count of substantive (verifiable OR real-but-disputed) claims, NOT
    // normalized — so the densest, most-receipt-heavy reels lead and the thin / mostly-
    // invented ones trail. Group C (invented) doesn't count toward the rank.
    //
    // Fallback (a capture missing editorial_split, e.g. mid-backfill): approximate a+b from
    // the count of records it spawned, and the verified-claim tie-break from their status.
    function computeCaptureStats() {
        const dag = window.RECEIPTS_DAG;
        const stats = new Map();
        if (!dag || !dag.nodes) return stats;
        const claimById = new Map();
        for (const n of dag.nodes) if (n.type === 'claim') claimById.set(n.id, n);
        for (const n of dag.nodes) {
            if (n.type !== 'capture') continue;
            const captureId = n.id.replace(/^capture:/, '');
            const es = n.editorial_split;
            const total = es ? (es.a || 0) + (es.b || 0) + (es.c || 0) : 0;
            if (es && total > 0) {
                // substantive = a + b (the rank); weight = a (verifiable-claim tie-break)
                stats.set(captureId, { substantive: (es.a || 0) + (es.b || 0), weight: es.a || 0 });
                continue;
            }
            // fallback: records spawned = a+b proxy; verified = a proxy
            let nRec = 0, nClean = 0;
            for (const eid of (n.evidence_records || [])) {
                const claim = claimById.get(`claim:${eid}`);
                if (!claim) continue;
                nRec++;
                if (!claim.status || claim.status === 'verified') nClean++;
            }
            stats.set(captureId, { substantive: nRec, weight: nClean });
        }
        return stats;
    }

    // One playable entry per rendered gallery item.
    function collectEntries() {
        const items = Array.from(document.querySelectorAll('.gallery-item'));
        const themesByCapture = computeThemesByCapture();
        const statsByCapture = computeCaptureStats();

        return items.map((it) => {
            const id = it.dataset.captureId;
            const themes = themesByCapture.get(id) || [];
            const st = statsByCapture.get(id) || { substantive: 0, weight: 0 };
            // every <source> in order: the release URL first, the local reel.webm as fallback
            const videos = Array.from(it.querySelectorAll('video source')).map((s) => s.getAttribute('src')).filter(Boolean);
            const video = videos[0] || it.querySelector('video')?.getAttribute('src');
            const handle = it.querySelector('.gallery-handle')?.textContent?.trim() || id;
            const posted = readPostedDate(it);
            return { id, themes, themeSet: new Set(themes), primary: themes[0] || 'unsorted', video, videos, handle, posted, substantive: st.substantive, weight: st.weight };
        }).filter((e) => e.video);
    }

    // A selection plays exactly its listed captures, in listed order, labeled with its slug.
    function buildSelectionOrder(slug) {
        const byId = new Map(collectEntries().map((e) => [e.id, e]));
        return (selections[slug].captures || [])
            .map((id) => byId.get(id))
            .filter(Boolean)
            .map((e) => ({ ...e, primary: slug }));
    }

    function buildPlayOrder(filter) {
        const include = (filter && filter.include) || null;
        const exclude = (filter && filter.exclude) || null;
        const filterActive = (include && include.size > 0) || (exclude && exclude.size > 0);

        let entries = collectEntries();

        // ---- filter: include = OR (matches timeline themes.js semantics),
        //              exclude = NONE-OF (any match drops the capture).
        // (untagged) is treated as a virtual theme so it can participate in both sides:
        //   - include = [(untagged)]   keeps only captures with zero themes
        //   - exclude = [(untagged)]   drops captures with zero themes
        // When include is non-empty and DOES NOT contain (untagged), zero-theme captures
        // are dropped (they have nothing to OR against).
        if ((include && include.size > 0) || (exclude && exclude.size > 0)) {
            entries = entries.filter((e) => {
                const isUntagged = e.themes.length === 0;
                if (include && include.size > 0) {
                    let matched = false;
                    if (isUntagged && include.has(UNTAGGED)) matched = true;
                    else if (!isUntagged) {
                        for (const t of e.themeSet) if (include.has(t)) { matched = true; break; }
                    }
                    if (!matched) return false;
                }
                if (exclude && exclude.size > 0) {
                    if (isUntagged && exclude.has(UNTAGGED)) return false;
                    if (!isUntagged) {
                        for (const t of e.themeSet) if (exclude.has(t)) return false;
                    }
                }
                return true;
            });
        }

        if (entries.length === 0) return [];

        // ---- theme-filtered cinema: order by A+B (substantive-claim count) descending, so
        // the densest, most-receipt-heavy reels lead. Not normalized — Group C (invented)
        // doesn't count, but a reel isn't penalized for the ratio of A to B.
        // Tie-break: more verifiable (Group A) claims, then earliest posted.
        if (filterActive) {
            // Label each reel with the theme being filtered on — not the alphabetically
            // first tag. A september-11 cut must read "september-11", not "cia"/"body-count"
            // (themes[] arrives alphabetical, so themes[0] would otherwise win the label).
            const freq = new Map();
            for (const e of entries) for (const t of e.themes) freq.set(t, (freq.get(t) || 0) + 1);
            const moreFrequent = (t, best) => !best || (freq.get(t) || 0) > (freq.get(best) || 0);
            const inc = include && include.size > 0 ? include : null;
            for (const e of entries) {
                let label = null;
                // prefer an active include theme the reel actually carries (most frequent wins)
                if (inc) for (const t of e.themes) if (inc.has(t) && moreFrequent(t, label)) label = t;
                // exclude-only / untagged: fall back to the most salient theme in the cut
                if (!label) for (const t of e.themes) if (moreFrequent(t, label)) label = t;
                e.primary = label || e.primary;
            }
            return entries.slice().sort((a, b) =>
                (b.substantive - a.substantive) ||
                (b.weight - a.weight) ||
                (a.posted || '').localeCompare(b.posted || '') ||
                a.id.localeCompare(b.id)
            );
        }

        // Rank each capture's themes by global frequency (most-shared first).
        const themeFreq = new Map();
        for (const e of entries) for (const t of e.themes) themeFreq.set(t, (themeFreq.get(t) || 0) + 1);
        for (const e of entries) {
            e.themes.sort((a, b) => (themeFreq.get(b) || 0) - (themeFreq.get(a) || 0) || a.localeCompare(b));
            e.primary = e.themes[0] || 'unsorted';
        }

        // Seed: pick the entry whose primary theme has the largest cohort.
        // Tie-break: earliest posted date inside that cohort.
        const primaryCount = new Map();
        for (const e of entries) primaryCount.set(e.primary, (primaryCount.get(e.primary) || 0) + 1);
        const remaining = entries.slice();
        remaining.sort((a, b) => {
            const ca = primaryCount.get(a.primary) || 0, cb = primaryCount.get(b.primary) || 0;
            if (ca !== cb) return cb - ca;
            if (a.primary !== b.primary) return a.primary.localeCompare(b.primary);
            return (a.posted || '').localeCompare(b.posted || '');
        });

        const ordered = [];
        let cur = remaining.shift();
        ordered.push(cur);
        while (remaining.length) {
            // Score: shared theme count, then Jaccard ratio, then matching-primary boost,
            // then frequency of shared themes (rarer overlap counts more), then posted-date proximity.
            let bestIdx = 0, bestScore = -Infinity;
            for (let i = 0; i < remaining.length; i++) {
                const cand = remaining[i];
                let shared = 0, sharedFreq = 0;
                for (const t of cand.themeSet) if (cur.themeSet.has(t)) { shared++; sharedFreq += 1 / Math.max(1, themeFreq.get(t) || 1); }
                const union = new Set([...cur.themeSet, ...cand.themeSet]).size || 1;
                const jaccard = shared / union;
                const primaryBoost = (cand.primary === cur.primary) ? 0.5 : 0;
                const score = shared * 100 + jaccard * 20 + primaryBoost + sharedFreq;
                if (score > bestScore) { bestScore = score; bestIdx = i; }
            }
            cur = remaining.splice(bestIdx, 1)[0];
            ordered.push(cur);
        }

        return ordered;
    }

    function readPostedDate(item) {
        const dl = item.querySelector('.gallery-meta');
        if (!dl) return '';
        for (const dt of dl.querySelectorAll('dt')) {
            if (dt.textContent.trim().toLowerCase() === 'posted') {
                return dt.nextElementSibling?.textContent?.trim() || '';
            }
        }
        return '';
    }

    // ---- cinema overlay + playback ----
    let overlay = null;
    let video = null;
    let order = [];
    let idx = 0;
    // Web Audio chain deliberately removed.
    //
    // Earlier versions of this file ran the cinema <video> through a DynamicsCompressor +
    // high-shelf + WaveShaper to "tame" peak clipping. Quantitative A/B on five of the
    // hottest captures (DYKm84QhHM6, DSvKzhhFCTr, DYaHLXji1vS, DWyiPW5jM0b, DWxV_gPD_DH)
    // showed the chain was *introducing* the artifact it was meant to fix — harsh
    // sample-to-sample jumps went from 1-11 on bypass to 32-96 through the chain, and
    // longest flat-runs (the square-wave signature of clipping) more than doubled. The
    // waveshaper's tanh saturation was manufacturing flat-tops at its own knee.
    //
    // The webm files are normalized at ingest by tools/normalize-audio.mjs: loudnorm
    // (-16 LUFS, TP=-3 soft target, linear=true) chained with alimiter at -1.5 dBTP
    // hard ceiling. The alimiter is what guarantees TP cap survives opus encoding —
    // without it, loudnorm-alone reliably overshoots by 1-2 dB on hot sources (13/41
    // files of the back catalog were above -1.5 dBTP under the old loudnorm-only path).
    // With the new chain, every file measures ≤ -1.5 dBTP post-encoding, so default
    // <video> playback is already clean. Don't re-add processing the data says hurts.
    function ensureAudioChain() { /* no-op — see comment above */ }

    function startCinema(playOrder, startIdx) {
        order = playOrder;
        idx = startIdx || 0;
        buildOverlay();
        // try real Fullscreen API; if it fails (some browsers block on autoplay), fall back to fixed overlay only
        const target = document.documentElement;
        if (target.requestFullscreen) target.requestFullscreen().catch(() => {});
        document.body.classList.add('cinema-on');
        playAt(idx);
    }

    function buildOverlay() {
        if (overlay) return;
        overlay = document.createElement('div');
        overlay.className = 'cinema-overlay';
        overlay.innerHTML = `
            <video class="cinema-video" playsinline autoplay></video>
            <div class="cinema-speed-indicator" aria-hidden="true"></div>
            <button class="cinema-unmute" type="button" hidden>🔇 tap for sound</button>
            <div class="cinema-chrome">
                <button class="cinema-exit" type="button" aria-label="Exit cinema">✕</button>
                <button class="cinema-share" type="button" aria-label="Copy a direct link to this cinema clip">🔗 share</button>
                <div class="cinema-meta">
                    <span class="cinema-handle"></span>
                    <span class="cinema-theme"></span>
                    <span class="cinema-counter"></span>
                </div>
                <div class="cinema-controls">
                    <button class="cinema-prev" type="button" aria-label="Previous">◀ prev</button>
                    <button class="cinema-next" type="button" aria-label="Next">next ▶</button>
                </div>
                <button class="cinema-play" type="button" aria-label="Play / pause">⏸</button>
                <div class="cinema-progress">
                    <span class="cinema-time cinema-time-cur">0:00</span>
                    <div class="cinema-scrub" role="slider" tabindex="0" aria-label="Seek"
                         aria-valuemin="0" aria-valuemax="0" aria-valuenow="0">
                        <div class="cinema-scrub-buffered"></div>
                        <div class="cinema-scrub-played"></div>
                        <div class="cinema-scrub-thumb"></div>
                    </div>
                    <span class="cinema-time cinema-time-dur">0:00</span>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
        video = overlay.querySelector('video');
        ensureAudioChain();
        video.addEventListener('ended', () => playAt(idx + 1));
        video.addEventListener('error', onVideoError);
        overlay.querySelector('.cinema-exit').addEventListener('click', exitCinema);
        overlay.querySelector('.cinema-prev').addEventListener('click', () => playAt(idx - 1));
        overlay.querySelector('.cinema-next').addEventListener('click', () => playAt(idx + 1));
        overlay.querySelector('.cinema-share').addEventListener('click', shareCurrent);
        // any tap or click in the overlay is a user gesture → restore sound after a muted autoplay
        overlay.addEventListener('pointerup', unmuteFromGesture, true);
        overlay.addEventListener('click', unmuteFromGesture, true);
        const playBtn = overlay.querySelector('.cinema-play');
        playBtn.addEventListener('click', (e) => { e.stopPropagation(); togglePlay(); });
        const syncPlayBtn = () => { playBtn.textContent = video.paused ? '▶' : '⏸'; };
        video.addEventListener('play',  syncPlayBtn);
        video.addEventListener('pause', syncPlayBtn);
        syncPlayBtn();
        wireScrubber();
        document.addEventListener('keydown', cinemaKey);
        document.addEventListener('fullscreenchange', () => {
            if (!document.fullscreenElement && overlay) exitCinema();
        });
        wireGestures();
        wireIdleHide();
    }

    // ---- scrubber: click/drag the seek line to jump within the current reel ----
    // Lives on the chrome layer (fades with tap-to-hide). Drives video.currentTime
    // directly; timeupdate feeds the fill back so the bar stays in sync during normal
    // playback and during a hold-FF. Pointer-capture keeps the drag alive if the finger
    // slides off the track.
    function wireScrubber() {
        const scrub = overlay.querySelector('.cinema-scrub');
        const played = overlay.querySelector('.cinema-scrub-played');
        const buffered = overlay.querySelector('.cinema-scrub-buffered');
        const thumb = overlay.querySelector('.cinema-scrub-thumb');
        const curLabel = overlay.querySelector('.cinema-time-cur');
        const durLabel = overlay.querySelector('.cinema-time-dur');
        if (!scrub) return;
        let dragging = false;

        const dur = () => (isFinite(video.duration) ? video.duration : 0);

        function paint(frac) {
            const pct = Math.max(0, Math.min(1, frac)) * 100;
            played.style.width = pct + '%';
            thumb.style.left = pct + '%';
        }

        function refresh() {
            const d = dur();
            const frac = d ? video.currentTime / d : 0;
            if (!dragging) paint(frac);
            curLabel.textContent = fmtTime(video.currentTime);
            durLabel.textContent = d ? fmtTime(d) : '0:00';
            scrub.setAttribute('aria-valuemax', String(Math.floor(d)));
            scrub.setAttribute('aria-valuenow', String(Math.floor(video.currentTime)));
            // buffered fill (best-effort; some browsers report empty ranges mid-load)
            try {
                if (d && video.buffered.length) {
                    buffered.style.width = (video.buffered.end(video.buffered.length - 1) / d) * 100 + '%';
                }
            } catch (_) {}
        }

        function fracFromEvent(e) {
            const r = scrub.getBoundingClientRect();
            return r.width ? (e.clientX - r.left) / r.width : 0;
        }

        function seekTo(frac) {
            const d = dur();
            if (!d) return;
            const f = Math.max(0, Math.min(1, frac));
            video.currentTime = f * d;
            paint(f);
            curLabel.textContent = fmtTime(f * d);
        }

        scrub.addEventListener('pointerdown', (e) => {
            e.stopPropagation();
            dragging = true;
            scrub.classList.add('is-dragging');
            try { scrub.setPointerCapture(e.pointerId); } catch (_) {}
            seekTo(fracFromEvent(e));
        });
        scrub.addEventListener('pointermove', (e) => {
            if (!dragging) return;
            seekTo(fracFromEvent(e));
        });
        const endDrag = (e) => {
            if (!dragging) return;
            dragging = false;
            scrub.classList.remove('is-dragging');
            try { scrub.releasePointerCapture(e.pointerId); } catch (_) {}
        };
        scrub.addEventListener('pointerup', endDrag);
        scrub.addEventListener('pointercancel', endDrag);

        // Keyboard seek while the slider is focused. stopPropagation so the global
        // Arrow keys (prev/next reel) don't also fire.
        scrub.addEventListener('keydown', (e) => {
            const d = dur();
            if (!d) return;
            let handled = true;
            if (e.key === 'ArrowRight') video.currentTime = Math.min(d, video.currentTime + 5);
            else if (e.key === 'ArrowLeft') video.currentTime = Math.max(0, video.currentTime - 5);
            else if (e.key === 'Home') video.currentTime = 0;
            else if (e.key === 'End') video.currentTime = d;
            else handled = false;
            if (handled) { e.preventDefault(); e.stopPropagation(); refresh(); }
        });

        video.addEventListener('timeupdate', refresh);
        video.addEventListener('durationchange', refresh);
        video.addEventListener('loadedmetadata', refresh);
        video.addEventListener('progress', refresh);
        // zero the bar the instant a new reel starts loading
        video.addEventListener('loadstart', () => { dragging = false; paint(0); buffered.style.width = '0'; curLabel.textContent = '0:00'; });
    }

    function fmtTime(s) {
        if (!isFinite(s) || s < 0) s = 0;
        const m = Math.floor(s / 60);
        const sec = Math.floor(s % 60);
        return m + ':' + (sec < 10 ? '0' : '') + sec;
    }

    // ---- gestures: tap = toggle chrome, press-hold = 2x FF, hold+swipe-down = lock FF ----
    const FF_SPEED = 2;
    const HOLD_MS = 220;      // ms before hold-FF kicks in (separates tap from hold)
    const LOCK_SWIPE_PX = 35; // swipe-down distance to lock FF
    let chromeHidden = false;
    let ffActive = false;     // currently fast-forwarding via active press
    let ffLocked = false;     // FF locked-on by swipe-down
    let holdTimer = null;
    let holdStartY = 0;
    let pointerDownAt = 0;
    let pointerDownPos = { x: 0, y: 0 };

    function wireGestures() {
        // Only attach to the video. Controls (.cinema-chrome > *) sit above and handle their own clicks.
        video.addEventListener('pointerdown', onPointerDown);
        video.addEventListener('pointermove', onPointerMove);
        video.addEventListener('pointerup', onPointerUp);
        video.addEventListener('pointercancel', cancelHold);
        // Prevent the native double-tap-to-zoom + context menu so gestures stay clean
        video.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    function onPointerDown(e) {
        if (e.button !== undefined && e.button !== 0) return;
        pointerDownAt = performance.now();
        pointerDownPos = { x: e.clientX, y: e.clientY };
        holdStartY = e.clientY;
        try { video.setPointerCapture(e.pointerId); } catch (_) {}
        holdTimer = setTimeout(() => {
            // long-hold reached: start FF (unless already locked)
            if (!ffLocked) {
                ffActive = true;
                video.playbackRate = FF_SPEED;
                showSpeedIndicator(`${FF_SPEED}x`, 'hold');
            }
        }, HOLD_MS);
    }

    function onPointerMove(e) {
        if (!ffActive || ffLocked) return;
        const dy = e.clientY - holdStartY;
        if (dy >= LOCK_SWIPE_PX) {
            ffLocked = true;
            // lock takes over from active-press; clear ffActive so a subsequent tap
            // hits the unlock branch instead of the "release-ends-FF" branch.
            ffActive = false;
            hideSpeedIndicator();
        }
    }

    function onPointerUp(e) {
        const dt = performance.now() - pointerDownAt;
        const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
        clearTimeout(holdTimer); holdTimer = null;
        try { video.releasePointerCapture(e.pointerId); } catch (_) {}

        const wasFF = ffActive;
        // If FF was active (long hold) and we're NOT locked, releasing ends FF.
        if (wasFF && !ffLocked) {
            ffActive = false;
            video.playbackRate = 1;
            hideSpeedIndicator();
        }

        // A "tap" is a short release that didn't drag much and didn't trigger long-hold FF.
        if (!wasFF && dt < HOLD_MS && moved < 12) {
            if (ffLocked) {
                // tap while FF-locked = unlock + reset speed
                ffLocked = false;
                video.playbackRate = 1;
                hideSpeedIndicator();
            } else {
                // plain tap: toggle chrome visibility
                toggleChrome();
            }
        }
    }

    function togglePlay() {
        if (!video) return;
        if (video.paused) {
            video.play().catch(() => {});
        } else {
            video.pause();
        }
    }

    function cancelHold() {
        clearTimeout(holdTimer); holdTimer = null;
        if (ffActive && !ffLocked) {
            ffActive = false;
            video.playbackRate = 1;
            hideSpeedIndicator();
        }
    }

    let revealedAt = 0;   // last tap-reveal; see the click guard in wireIdleHide
    function toggleChrome() {
        setChrome(!chromeHidden);
        if (!chromeHidden) { revealedAt = performance.now(); armIdle(); }
    }
    function setChrome(hidden) {
        chromeHidden = hidden;
        overlay.classList.toggle('chrome-hidden', chromeHidden);
    }

    // ---- idle auto-hide: while playing, chrome fades after IDLE_MS on its own. Mouse:
    // any move brings it back. Touch: tap brings it back (toggleChrome above). Any press
    // on a control restarts the countdown. Paused = chrome stays up.
    const IDLE_MS = 2500;
    let idleTimer = null;
    const canHover = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);

    function wireIdleHide() {
        // A touch tap reveals the chrome on pointerup, then the browser fires its click
        // at whatever is now under the finger — usually the center ⏸. Swallow that click
        // so tapping a hidden screen only reveals, never also pauses/skips.
        overlay.addEventListener('click', (e) => {
            if (performance.now() - revealedAt < 400 && e.target.closest('.cinema-chrome')) {
                e.stopPropagation(); e.preventDefault();
            }
        }, true);
        overlay.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') wakeChrome(); });
        overlay.addEventListener('pointerdown', () => { if (!chromeHidden) armIdle(); });
        video.addEventListener('play', armIdle);
        video.addEventListener('pause', wakeChrome);
        armIdle();
    }
    function wakeChrome() {
        if (chromeHidden) setChrome(false);
        armIdle();
    }
    function armIdle() {
        clearTimeout(idleTimer);
        if (!video || video.paused) return;
        idleTimer = setTimeout(() => {
            if (!overlay || !video || video.paused) return;
            if (overlay.querySelector('.cinema-scrub.is-dragging')) { armIdle(); return; }
            // don't yank a control out from under the cursor (the big center ⏸ excepted —
            // the cursor is usually still parked on it after clicking play). Mouse only:
            // touch browsers leave :hover stuck on the last-tapped element.
            if (canHover && overlay.querySelector('.cinema-exit:hover, .cinema-share:hover, .cinema-controls:hover, .cinema-progress:hover')) { armIdle(); return; }
            setChrome(true);
        }, IDLE_MS);
    }

    function showSpeedIndicator(text, variant) {
        const el = overlay.querySelector('.cinema-speed-indicator');
        if (!el) return;
        el.textContent = text;
        el.dataset.variant = variant;
        el.classList.add('on');
    }
    function hideSpeedIndicator() {
        const el = overlay.querySelector('.cinema-speed-indicator');
        if (!el) return;
        el.classList.remove('on');
    }

    // ---- shareable deep link ----
    // Round-trips the current capture id PLUS the active theme filter so the
    // recipient lands on the same subset playlist at the same starting reel.
    function shareCurrent() {
        const cur = order[idx];
        if (!cur) return;
        let link;
        // Single-theme cut → copy the pre-rendered share page (tools/share-pages.mjs):
        // it carries a per-collection og:image so the link unfurls with a custom card,
        // then redirects into /gallery/?cinema=1&themes=<theme>. Mixed include/exclude
        // filters fall back to the raw cinema deeplink (default site og-image).
        const singleTheme = includeThemes.size === 1 && excludeThemes.size === 0 && !includeThemes.has(UNTAGGED);
        if (activeSelection) {
            const url = new URL(window.location.href);
            url.search = ''; url.hash = '';
            url.searchParams.set('cinema', cur.id);
            url.searchParams.set('selection', activeSelection);
            link = url.toString();
        } else if (singleTheme) {
            const slug = [...includeThemes][0];
            link = `${window.location.origin}/gallery/share/${encodeURIComponent(slug)}/`;
        } else {
            const url = new URL(window.location.href);
            url.search = ''; url.hash = '';
            url.searchParams.set('cinema', cur.id);
            if (includeThemes.size > 0) url.searchParams.set('themes', [...includeThemes].sort().join(','));
            if (excludeThemes.size > 0) url.searchParams.set('exclude', [...excludeThemes].sort().join(','));
            link = url.toString();
        }
        const finish = (msg) => {
            const sb = overlay.querySelector('.cinema-share');
            if (!sb) return;
            const orig = sb.textContent;
            sb.textContent = msg;
            setTimeout(() => { sb.textContent = orig; }, 1400);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(link).then(() => finish('✓ link copied'), () => finish('copy failed'));
        } else {
            // fallback: legacy execCommand path
            const ta = document.createElement('textarea');
            ta.value = link; document.body.appendChild(ta); ta.select();
            try { document.execCommand('copy'); finish('✓ link copied'); } catch (_) { finish('copy failed'); }
            ta.remove();
        }
    }

    function playAt(i) {
        if (i < 0 || i >= order.length) {
            exitCinema();
            return;
        }
        idx = i;
        const cur = order[idx];
        overlay.querySelector('.cinema-handle').textContent = cur.handle;
        overlay.querySelector('.cinema-theme').textContent = cur.primary;
        overlay.querySelector('.cinema-counter').textContent = `${idx + 1} / ${order.length}`;
        srcTry = 0;
        video.src = cur.video;
        startPlayback();
    }

    // A reel that fails to load tries its next <source> (local reel.webm) before skipping.
    let srcTry = 0;
    function onVideoError() {
        const cur = order[idx];
        const alts = (cur && cur.videos) || [];
        if (srcTry + 1 < alts.length) {
            srcTry++;
            video.src = alts[srcTry];
            startPlayback();
        } else {
            playAt(idx + 1);
        }
    }

    function startPlayback() {
        // honor an FF-lock across reel transitions; otherwise normal speed
        video.playbackRate = ffLocked ? FF_SPEED : 1;
        const p = video.play();
        if (p && p.catch) p.catch((err) => {
            // Opened from a link with no tap yet: browsers block autoplay with sound.
            // Play muted instead and offer sound on the first tap.
            if (err && err.name === 'NotAllowedError' && !video.muted) {
                video.muted = true;
                setSoundPrompt(true);
                video.play().catch(() => {/* still blocked; user can hit play */});
            }
        });
    }

    function setSoundPrompt(on) {
        const el = overlay && overlay.querySelector('.cinema-unmute');
        if (el) el.hidden = !on;
    }
    function unmuteFromGesture() {
        if (!video || !video.muted) return;
        video.muted = false;
        setSoundPrompt(false);
        if (video.paused) video.play().catch(() => {});
    }

    function exitCinema() {
        document.removeEventListener('keydown', cinemaKey);
        clearTimeout(holdTimer); holdTimer = null;
        clearTimeout(idleTimer); idleTimer = null;
        ffActive = false; ffLocked = false; chromeHidden = false;
        if (video) { try { video.pause(); video.playbackRate = 1; video.removeAttribute('src'); video.load(); } catch (e) {} }
        if (overlay) { overlay.remove(); overlay = null; video = null; }
        document.body.classList.remove('cinema-on');
        activeSelection = null;
        if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    }

    function cinemaKey(e) {
        if (e.key !== 'Escape') unmuteFromGesture();
        if (e.key === 'Escape') exitCinema();
        else if (e.key === 'ArrowRight') playAt(idx + 1);
        else if (e.key === 'ArrowLeft') playAt(idx - 1);
        else if (e.key === ' ') {
            e.preventDefault();
            if (video.paused) video.play(); else video.pause();
        }
    }

    function escHtml(s) {
        return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }
    function escAttr(s) { return escHtml(s); }
})();
