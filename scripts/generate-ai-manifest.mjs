import { readdir } from 'fs/promises';
import { writeFile } from 'fs/promises';
import { pathToFileURL } from 'url';
import { resolve, join } from 'path';

const AI_DIR = resolve('public/ai');
const MANIFEST_PATH = join(AI_DIR, 'manifest.json');

const files = (await readdir(AI_DIR))
  .filter(f => f.endsWith('.js') && f !== 'manifest.json')
  .sort();

const entries = [];

for (const file of files) {
  const mod = await import(pathToFileURL(join(AI_DIR, file)).href);
  if (typeof mod.getActions !== 'function') continue;
  if (typeof mod.setup !== 'function') {
    throw new Error(`${file} must export setup(config, playerId)`);
  }

  entries.push({
    name: typeof mod.name === 'string' ? mod.name : file.replace('.js', ''),
    description: typeof mod.description === 'string' ? mod.description : '',
    file: `./ai/${file}`,
  });
}

await writeFile(MANIFEST_PATH, JSON.stringify(entries, null, 2) + '\n');
console.log(`[manifest] Wrote ${entries.length} AI(s) to public/ai/manifest.json`);
