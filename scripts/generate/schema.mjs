// Writes the schema of a content file (JSON Schema, draft 2020-12) from the content as it stands: each object's keys
// (required where every instance holds them; no other key allowed), each value's type (a union where instances
// differ), an array's items as one schema joined from all of them. The schema is the contract the logic's data keeps;
// it is written beside its file as <name>.schema.json and checked by scripts/check/schemas.mjs.
//
//   node scripts/generate/schema.mjs <content file.json>
import { mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

const SCHEMA = 'https://json-schema.org/draft/2020-12/schema';

const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);

// one schema for every value given, joined
function infer(values) {
  const types = [...new Set(values.map(typeOf))];
  if (types.includes('integer') && types.includes('number')) types.splice(types.indexOf('integer'), 1);
  const out = { type: types.length === 1 ? types[0] : types.sort() };
  const objects = values.filter((v) => typeOf(v) === 'object');
  if (objects.length) {
    const keys = [...new Set(objects.flatMap(Object.keys))];
    const required = [];
    out.properties = Object.fromEntries(keys.map(key => {
      const samples = objects.filter(object => Object.hasOwn(object, key)).map(object => object[key]);
      if (samples.length === objects.length) required.push(key);
      return [key, infer(samples)];
    }));
    if (required.length) out.required = required;
    out.additionalProperties = false;
  }
  const arrays = values.filter((v) => typeOf(v) === 'array');
  const items = arrays.flat();
  if (arrays.length && items.length) out.items = infer(items);
  return out;
}

const args = process.argv.slice(2);
const [file] = args;
if (args.length !== 1 || !file.endsWith('.json')) {
  console.error('usage: node scripts/generate/schema.mjs <content file.json>');
  process.exit(2);
}
const out = file.replace(/\.json$/, '.schema.json');
try {
  const input = statSync(file);
  const destination = statSync(out, { throwIfNoEntry: false });
  if (destination?.dev === input.dev && destination.ino === input.ino) {
    throw new Error(`${out}: schema destination aliases the input`);
  }
  const schema = { $schema: SCHEMA, $comment: `Written by scripts/generate/schema.mjs from ${basename(file)}; not edited by hand.`,
    ...infer([JSON.parse(readFileSync(file, 'utf8'))]) };
  const scratch = mkdtempSync(join(dirname(out), '.schema-'));
  try {
    // Publish by renaming so a destination link can never redirect the write into another file.
    const staged = join(scratch, basename(out));
    writeFileSync(staged, JSON.stringify(schema, null, 2) + '\n');
    renameSync(staged, out);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
  console.log(`schema: ${basename(out)} written`);
} catch (error) {
  console.error('schema: ' + error.message);
  process.exitCode = 1;
}
