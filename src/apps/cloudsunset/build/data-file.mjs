// A file in the site's data folder has a schema of the same name in schemas/.
import { SOURCE_ROOT } from '../../../cloudsunset/build/paths.mjs';
import { openSourceFiles } from '../../../../scripts/repository/source-files.mjs';
import { basename, join } from 'node:path';
import { validate } from '../../../../scripts/lib/schema.mjs';

export function readJsonFile(file) {
  return JSON.parse(openSourceFiles(SOURCE_ROOT).read(file, 'utf8'));
}

export function resolveSchemaFile(file) {
  return join('schemas', basename(file, '.json') + '.schema.json');
}

export function checkDataAgainstSchema(file, value, schema) {
  const findings = validate(schema, value, { root: file });
  if (findings.length) throw new Error(findings.join('\n'));
  return value;
}
