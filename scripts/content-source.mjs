import { readFile } from 'node:fs/promises';

export async function readContent() {
  const readJson = async (name) => JSON.parse(await readFile(new URL('../content/' + name, import.meta.url), 'utf8'));
  const [cast, functionMap, rounds] = await Promise.all([
    readJson('persona-cards.json'),
    readJson('function-map.json'),
    readJson('rounds.json'),
  ]);
  return { version: 2, cast, functionMap, rounds };
}
