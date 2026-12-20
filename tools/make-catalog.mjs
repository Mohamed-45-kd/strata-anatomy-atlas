// Builds api/_catalog.mjs from data/atlas.json: every structure name the 3D body has, by system.
// The AI tutor may only point at names in this list, so every lesson step lands on a real part.
// Run again after changing data/: node tools/make-catalog.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const atlas = JSON.parse(readFileSync(new URL('../data/atlas.json', import.meta.url)));
const skip = new Set(['skin', 'fascia']);
const names = {};
for (const [sys, list] of Object.entries(atlas.parts)) if (!skip.has(sys)) names[sys] = [...new Set(list.map(p => p[0]))].filter(n => !/^shorts$/i.test(n)).sort();
writeFileSync(new URL('../api/_catalog.mjs', import.meta.url), `// Made by tools/make-catalog.mjs. Do not edit by hand.\nexport const NAMES = ${JSON.stringify(names)};\n`);
console.log(Object.values(names).flat().length, 'names');
