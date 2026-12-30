import { writeFile } from 'node:fs/promises';
import { readContent } from './content-source.mjs';
import { validateContent } from './validate-content.mjs';

const content = await readContent();
const result = validateContent(content);
const output = '/* Generated from content/*.json. Run: node scripts/build-content.mjs */\nwindow.ZH_CONTENT = ' + JSON.stringify(content) + ';\n';
await writeFile(new URL('../content.js', import.meta.url), output);
console.log('built content.js:', result.personas + ' personas,', result.rounds + ' rounds,', result.branches + ' choices');
