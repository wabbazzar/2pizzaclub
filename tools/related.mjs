// Rank candidate evidence by its best matching sentence, offline, as in rag.js.
// Scores select reading material only. They never establish support for an answer.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { env, pipeline } from '@huggingface/transformers';

env.allowRemoteModels = false;
env.localModelPath = fileURLToPath(new URL('../models/', import.meta.url));
const model = await pipeline('feature-extraction', 'all-MiniLM-L6-v2', {dtype: 'q8'});
const {units} = JSON.parse(readFileSync(new URL('../rag-index.json', import.meta.url)));
const query = readFileSync(0, 'utf8').trim();
if (!query) throw Error('Expected a question on stdin');
const {data} = await model([query], {pooling:'mean', normalize:true});
const best = new Map();
for (const {id, vec} of units) {
    const dot = vec.reduce((sum, v, i) => sum + v * data[i], 0);
    const score = dot / (Math.hypot(...vec) || 1);
    best.set(id, Math.max(score, best.get(id) ?? -1));
}
console.log(JSON.stringify([...best.keys()].sort((a, b) => best.get(b) - best.get(a)).slice(0, 6)));
