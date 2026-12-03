// Use generated record schemas for field names and resolve list marks against the same build inputs.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { follow, parseRef } from '../../../scripts/check/refs.mjs';

function schemaPaths(folder) {
  return readdirSync(folder, { withFileTypes: true }).sort((first, second) => first.name.localeCompare(second.name))
    .flatMap(entry => {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) return schemaPaths(path);
      return entry.isFile() && entry.name.endsWith('.schema.json') ? [path] : [];
    });
}

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error('Cannot read visibility records from ' + path, { cause: error });
  }
}

function collectFields(schema, names) {
  if (!schema || typeof schema !== 'object') return;
  for (const [name, child] of Object.entries(schema.properties ?? {})) {
    names.add(name);
    collectFields(child, names);
  }
  for (const child of [schema.items, schema.additionalProperties, schema.not,
    ...Object.values(schema.$defs ?? {}), ...Object.values(schema.patternProperties ?? {}),
    ...(schema.prefixItems ?? []), ...(schema.anyOf ?? []), ...(schema.allOf ?? []), ...(schema.oneOf ?? []),
    schema.if, schema.then, schema.else]) collectFields(child, names);
}

export function readVisibilityRecords(root, product) {
  const folder = join(root, 'src/apps', product, 'data');
  const fieldNames = new Set();
  for (const path of schemaPaths(join(folder, 'schemas'))) collectFields(readJson(path), fieldNames);
  if (!fieldNames.size) throw new Error(product + ': no generated record field names for the visibility gate');
  const records = new Map();

  function readList(reference) {
    const parsed = parseRef(reference);
    if (parsed.error || parsed.product !== product || !/^(?:[\w-]+\/)*[\w-]+\.json$/.test(parsed.name)) return null;
    const path = join(folder, parsed.name);
    if (!records.has(path)) records.set(path, existsSync(path) ? readJson(path) : null);
    const result = follow(records.get(path), parsed.path);
    if (!result.found || !Array.isArray(result.value)) return null;
    return result.value.filter(value => typeof value === 'string' || typeof value === 'number' || typeof value?.id === 'string');
  }

  return { fieldNames, readList };
}
