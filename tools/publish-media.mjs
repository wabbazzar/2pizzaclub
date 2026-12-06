#!/usr/bin/env node
// tools/publish-media.mjs
//
// Publish delivery videos to the `media` GitHub release, where the gallery and
// cinema stream them from. reel.webm is gitignored (local-only, derived from
// reel.orig.mkv): 167 reels made the Pages site 2.7 GB, past the 1 GB Pages limit,
// and deploys started timing out. Each capture's reel.webm becomes the release
// asset <capture-id>.webm, served at
//   https://github.com/wabbazzar/2pizzaclub/releases/download/media/<id>.webm
// (gallery/gallery.js MEDIA_BASE).
//
// Usage:
//   node tools/publish-media.mjs <id> [<id>...]   # upload (replace) these captures
//   node tools/publish-media.mjs --missing         # upload any capture whose asset is absent or a different size
//   node tools/publish-media.mjs --dry-run ...     # report plan, upload nothing
//
// ingest-reel.mjs and normalize-captures.mjs call publishMedia() after deriving a
// delivery file, so a new or rebuilt reel is live without a separate step.
// Needs an authenticated `gh` CLI with write access to the repo.

import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

export const MEDIA_REPO = "wabbazzar/2pizzaclub";
export const MEDIA_TAG = "media";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CAPS_DIR = `${ROOT}/sources/captures`;

function gh(args, opts = {}) {
    const r = spawnSync("gh", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, ...opts });
    if (r.status !== 0) throw new Error(`gh ${args.slice(0, 3).join(" ")} failed: ${(r.stderr || "").trim().slice(0, 300)}`);
    return r.stdout;
}

// name -> size for every asset already on the release
export function listMediaAssets() {
    const out = gh(["release", "view", MEDIA_TAG, "--repo", MEDIA_REPO, "--json", "assets"]);
    return new Map(JSON.parse(out).assets.map((a) => [a.name, a.size]));
}

// Upload each capture's reel.webm as <id>.webm, replacing any existing asset.
export function publishMedia(ids, { log = console.log } = {}) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "publish-media-"));
    const done = [];
    try {
        for (const id of ids) {
            const src = `${CAPS_DIR}/${id}/reel.webm`;
            if (!fs.existsSync(src)) throw new Error(`${id}: no ${src}`);
            // gh names the asset after the file, so upload through a link named <id>.webm
            const link = path.join(tmp, `${id}.webm`);
            fs.symlinkSync(src, link);
            gh(["release", "upload", MEDIA_TAG, link, "--repo", MEDIA_REPO, "--clobber"], { stdio: ["ignore", "pipe", "pipe"] });
            log(`     media: ${id}.webm → release ${MEDIA_TAG} (${(fs.statSync(src).size / 1e6).toFixed(1)} MB)`);
            done.push(id);
        }
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    return done;
}

// ---------- CLI ----------
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const args = process.argv.slice(2);
    const dryRun = args.includes("--dry-run");
    let ids = args.filter((a) => !a.startsWith("--"));

    if (args.includes("--missing")) {
        const manifest = JSON.parse(fs.readFileSync(`${CAPS_DIR}/manifest.json`, "utf8"));
        let originals = [];
        try { originals = JSON.parse(fs.readFileSync(`${CAPS_DIR}/originals.json`, "utf8")).originals || []; } catch { /* none */ }
        const assets = listMediaAssets();
        const all = [...new Set([...originals, ...(manifest.captures || [])])];
        const noLocal = all.filter((id) => !fs.existsSync(`${CAPS_DIR}/${id}/reel.webm`));
        if (noLocal.length) console.warn(`  no local reel.webm (skipped): ${noLocal.join(", ")}`);
        ids = all.filter((id) => {
            const f = `${CAPS_DIR}/${id}/reel.webm`;
            return fs.existsSync(f) && assets.get(`${id}.webm`) !== fs.statSync(f).size;
        });
    }

    console.log(`==== publish ${ids.length} reel(s) to ${MEDIA_REPO} release "${MEDIA_TAG}" (dry-run=${dryRun}) ====`);
    if (dryRun) {
        for (const id of ids) console.log(`  ${id}`);
    } else {
        let failed = 0;
        for (const id of ids) {
            try { publishMedia([id]); }
            catch (e) { failed++; console.warn(`  ${id}: FAILED — ${e.message}`); }
        }
        console.log(`==== done: ${ids.length - failed} uploaded, ${failed} failed ====`);
        if (failed) process.exit(1);
    }
}
