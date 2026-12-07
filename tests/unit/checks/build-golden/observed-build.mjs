// Record the build subprocess's write destinations and deliver opaque bytes without decoding them.
import { appendFileSync, copyFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

await import('./build.mjs');
if (existsSync('picture.bin')) copyFileSync('picture.bin', 'dist/picture.bin');
const receipts = process.env.BUILD_GOLDEN_RECEIPTS;
if (receipts) {
  const destinations = {
    temporary: tmpdir(),
    TMPDIR: process.env.TMPDIR,
    TMP: process.env.TMP,
    TEMP: process.env.TEMP,
    cache: process.env.npm_config_cache,
  };
  appendFileSync(join(dirname(receipts), 'build-destinations.jsonl'), JSON.stringify(destinations) + '\n');
}
