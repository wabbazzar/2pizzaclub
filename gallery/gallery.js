(function () {
    'use strict';

    async function loadJSON(url) {
        const r = await fetch(url, { cache: 'no-cache' });
        if (!r.ok) throw new Error(`${url} -> ${r.status}`);
        return r.json();
    }
    async function loadText(url) {
        const r = await fetch(url, { cache: 'no-cache' });
        if (!r.ok) throw new Error(`${url} -> ${r.status}`);
        return r.text();
    }
    function esc(s) {
        return String(s).replace(/[&<>"']/g, (c) => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[c]));
    }

    // bundle.json (tools/build-bundle.mjs) inlines every record + capture meta, so the
    // gallery renders from one request; anything missing from it falls back to its file.
    let bundle = null;

    async function loadEvidenceForCapture(captureId, evidenceIds) {
        return Promise.all((evidenceIds || []).map(async (id) => {
            try {
                const rec = (bundle && bundle.records && bundle.records[`${id}.json`]) || await loadJSON(`../sources/evidence/${id}.json`);
                return { id: rec.id, anchor: rec.anchor, year: rec.year, claim: rec.claim };
            } catch (e) {
                return { id, anchor: null, year: null, claim: null, error: String(e) };
            }
        }));
    }
    function evidenceLabel(rec) {
        const claim = (rec.claim || '').replace(/\s+/g, ' ').trim();
        const year = rec.year ? `${rec.year} · ` : '';
        const headline = claim.length > 90 ? claim.slice(0, 90).replace(/[\s,;:—-]+$/, '') + '…' : claim;
        return `${year}${headline}`;
    }

    function renderTags(tags) {
        if (!tags || !tags.length) return '';
        return `<div class="gallery-tags">${tags.map(t => `<span class="gallery-tag">${esc(t)}</span>`).join('')}</div>`;
    }

    // Audit trail: the primary DOJ documents this capture cross-references.
    // Thumbnails are the actual PDF page-1 renders; each links to the self-hosted
    // PDF (redactions intact) under /efta/docs/.
    function renderSourceDocs(meta, captureDir) {
        const docs = meta.source_documents;
        if (!docs || !docs.length) return '';
        const items = docs.map((d) => {
            const thumb = `${captureDir}/pdfs/${d.bates}.webp`;
            const pdf = `../efta/docs/${d.bates}.pdf`;
            return `<a class="srcdoc" href="${esc(pdf)}" target="_blank" rel="noopener" title="${esc(d.desc || d.bates)}">
                <img class="srcdoc-thumb" src="${esc(thumb)}" alt="${esc(d.bates)}" loading="lazy">
                <span class="srcdoc-cap"><span class="srcdoc-bates">${esc(d.bates)} ↗</span><span class="srcdoc-ds">${esc(d.dataset || '')}</span></span>
                <span class="srcdoc-desc">${esc(d.desc || '')}</span>
            </a>`;
        }).join('');
        return `<p class="gallery-section-h">Source documents · DOJ EFTA release (audit trail)</p>
            <div class="srcdoc-grid">${items}</div>`;
    }

    function renderEvidence(records) {
        if (!records.length) return '<p class="gallery-section-h">No evidence records linked.</p>';
        const items = records.map(r => {
            if (r.error || !r.anchor) {
                return `<li><span style="color:var(--accent)">${esc(r.id)} — load failed</span></li>`;
            }
            const label = evidenceLabel(r);
            return `<li><a href="../#${esc(r.anchor)}" title="${esc(r.claim || r.id)}">${esc(label)}</a></li>`;
        }).join('');
        return `<p class="gallery-section-h">Resulting evidence on the timeline</p><ol class="gallery-evidence">${items}</ol>`;
    }

    // Delivery videos stream from the `media` GitHub release (tools/publish-media.mjs),
    // not from Pages: 167 reels pushed the Pages site past its 1 GB limit. The local
    // reel.webm stays as a second <source> for local dev and any reel not yet published.
    const MEDIA_BASE = 'https://github.com/wabbazzar/2pizzaclub/releases/download/media';

    function renderMediaCell(meta) {
        const captureDir = `../sources/captures/${meta.id}`;
        const remote = `${MEDIA_BASE}/${encodeURIComponent(meta.id)}.webm`;
        const local = `${captureDir}/reel.webm`;
        const poster = `${captureDir}/frames/f001.webp`;
        return `<div class="gallery-item-media">
            <video controls preload="none" poster="${esc(poster)}" playsinline>
                <source src="${esc(remote)}" type="video/webm">
                <source src="${esc(local)}" type="video/webm">
                Your browser cannot play this video. Download: <a href="${esc(remote)}">${esc(meta.id)}.webm</a>
            </video>
        </div>`;
    }

    function renderMetaList(meta) {
        const rows = [];
        const post = (k, v) => v && rows.push(`<dt>${k}</dt><dd>${v}</dd>`);
        post('platform', esc(meta.platform || ''));
        const who = meta.handle || meta.author_display_name || '';
        post('handle', who ? `<a class="gallery-handle" href="${esc(meta.url)}" target="_blank" rel="noopener">${esc(who)}</a>` : '');
        post('posted', esc(meta.posted_at || ''));
        if (meta.engagement) {
            const e = meta.engagement;
            const bits = [];
            if (e.likes != null) bits.push(`${e.likes.toLocaleString()} likes`);
            if (e.comments != null) bits.push(`${e.comments.toLocaleString()} comments`);
            if (bits.length) post('engagement', esc(bits.join(' · ')));
        }
        post('audio', esc(meta.audio_track_actual || meta.audio_track || meta.audio_track_advertised || meta.audio_track_advertised_by_platform || ''));
        return `<dl class="gallery-meta">${rows.join('')}</dl>`;
    }

    async function renderItem(captureId) {
        const captureDir = `../sources/captures/${captureId}`;
        const meta = (bundle && bundle.captures && bundle.captures[captureId]) || await loadJSON(`${captureDir}/meta.json`);

        const [transcript, evidenceRecs] = await Promise.all([
            loadText(`${captureDir}/transcript.txt`).catch(() => ''),
            loadEvidenceForCapture(captureId, meta.evidence_records),
        ]);

        const overlay = meta.video_overlay_text_persistent || meta.video_overlay_text_observed;
        const overlayHtml = overlay ? `<div class="gallery-overlay-text">overlay: ${esc(overlay)}</div>` : '';

        const notesParts = [];
        if (meta.audio_content_summary) notesParts.push(`<div class="gallery-notes"><strong>what the audio claims, and what's verified</strong>${esc(meta.audio_content_summary)}</div>`);
        if (meta.implied_frame) notesParts.push(`<div class="gallery-notes"><strong>the case it's making</strong>${esc(meta.implied_frame)}</div>`);

        const transcriptHtml = transcript ? `
            <button class="gallery-transcript-toggle" type="button" aria-expanded="false">▾ show transcript</button>
            <pre class="gallery-transcript">${esc(transcript)}</pre>
        ` : '';

        const isOriginal = meta.origin === '2pizza-original';
        const originBadge = isOriginal ? '<span class="gallery-origin">★ 2PIZZA ORIGINAL</span>' : '';

        return `<article class="gallery-item${isOriginal ? ' is-original' : ''}" data-capture-id="${esc(captureId)}">
            ${renderMediaCell(meta)}
            <div class="gallery-item-body">
                <div class="gallery-item-head">
                    ${originBadge}
                    <span class="filemark">// FILE — ${esc(meta.id)}</span>
                    <a class="gallery-handle" href="${esc(meta.url)}" target="_blank" rel="noopener">${esc(meta.handle || meta.author_display_name || '')}</a>
                </div>
                ${meta.caption ? `<p class="gallery-caption">${esc(meta.caption)}</p>` : ''}
                ${overlayHtml}
                ${renderMetaList(meta)}
                ${renderTags(meta.tags || meta.hashtags)}
                ${transcriptHtml}
                ${renderEvidence(evidenceRecs)}
                ${renderSourceDocs(meta, captureDir)}
                ${notesParts.join('')}
            </div>
        </article>`;
    }

    function wireTranscriptToggles(root) {
        root.querySelectorAll('.gallery-transcript-toggle').forEach((btn) => {
            const pre = btn.nextElementSibling;
            btn.addEventListener('click', () => {
                const open = pre.classList.toggle('is-open');
                btn.setAttribute('aria-expanded', open ? 'true' : 'false');
                btn.textContent = open ? '▴ hide transcript' : '▾ show transcript';
            });
        });
    }

    async function main() {
        const list = document.getElementById('gallery-list');
        const empty = document.getElementById('gallery-empty');
        let manifest;
        try {
            manifest = await loadJSON('../sources/captures/manifest.json');
        } catch (e) {
            empty.textContent = 'Could not load gallery manifest.';
            return;
        }
        // 2pizzaclub originals (our own produced reels) load first, badged, from a
        // separate list so the ingest pipeline skips them and the shared manifest stays clean.
        let originals = [];
        try {
            const o = await loadJSON('../sources/captures/originals.json');
            originals = o.originals || [];
        } catch (e) { /* no originals file is fine */ }

        const seen = new Set();
        const ids = [...originals, ...(manifest.captures || [])].filter((id) => {
            if (seen.has(id)) return false;
            seen.add(id);
            return true;
        });
        if (!ids.length) {
            empty.textContent = 'No captures filed yet.';
            return;
        }
        try { bundle = await loadJSON('../bundle.json'); } catch (e) { /* per-file fallback */ }
        empty.remove();
        // Fetch every item in parallel, append in manifest order as each one resolves.
        // (A serial walk took ~65s for 166 captures — long enough to break ?cinema= deep links.)
        const pending = ids.map((id) => renderItem(id).then((html) => ({ html }), (e) => ({ e })));
        for (let i = 0; i < ids.length; i++) {
            const r = await pending[i];
            if (r.html) {
                const wrap = document.createElement('div');
                wrap.innerHTML = r.html;
                const node = wrap.firstElementChild;
                list.appendChild(node);
                wireTranscriptToggles(node);
            } else {
                const err = document.createElement('p');
                err.className = 'placeholder';
                err.textContent = `Could not load capture "${ids[i]}": ${r.e.message}`;
                list.appendChild(err);
            }
        }
        // cinema.js waits on this before honoring a ?cinema= deep link.
        window.__galleryRendered = true;
        document.dispatchEvent(new CustomEvent('gallery:rendered'));
    }

    main();
})();
