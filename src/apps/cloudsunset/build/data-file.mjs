// A file in the site's data folder has a schema of the same name in schemas/.
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { validate } from '../../../../scripts/lib/schema.mjs';

export function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

export function schemaFile(file) {
  return join('schemas', basename(file, '.json') + '.schema.json');
}

export function checkData(file, value, schema) {
  const findings = validate(schema, value, { root: file });
  if (findings.length) throw new Error(findings.join('\n'));
  return value;
}
