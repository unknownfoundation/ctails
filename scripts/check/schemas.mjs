// Each site content file has a neighbouring schema and its values pass the shared validator.
// The schemas check: every content file of an app (content/<name>.json) has its schema beside it
// (<name>.schema.json), and holds to it: each value of its type, each required key present, no key the schema does not
// name, each array's items to their schema, each value one of its list or of its pattern. The judging is the one
// validator's (scripts/lib/schema.mjs); the schemas the generator writes carry a `$comment`, an annotation that holds no
// rule, so it is the one keyword the check lets the validator pass over. A schema the validator does not understand is a
// finding of its own. Its unit is a content file; a run that reads none ends red, a run narrowed to a site with no
// content/ included.
//
//   node scripts/check/schemas.mjs [<site>] [--root=<folder>]
import { join, basename } from 'node:path';
import { pathExists, ROOT, APPS, only, rel, read, walk, summarize } from './lib.mjs';
import { validate, SchemaError } from '../lib/schema.mjs';
import { openSourceFiles } from '../repository/source-files.mjs';

const findings = [];
const omitted = [];
const excess = [];
let filesRead = 0;
const MAX_PER_FILE = 20;   // findings listed for one file before the rest are counted
const ANNOTATIONS = ['$comment'];

for (const a of APPS) {
  for (const f of walk(join(ROOT, 'src/apps', a, 'content'), (n) => n.endsWith('.json') && !n.endsWith('.schema.json'))) {
    filesRead++;
    const s = f.replace(/\.json$/, '.schema.json');
    if (!pathExists(s)) { findings.push(`${rel(f)}: no schema beside it (${basename(s)})`); continue; }
    let out;
    try {
      out = validate(JSON.parse(read(s)), JSON.parse(read(f)), { root: basename(f), ignore: ANNOTATIONS });
    } catch (error) {
      if (!(error instanceof SchemaError)) throw error;
      findings.push(`${rel(s)}: ${error.findings.join('; ')}`);
      continue;
    }
    const details = out.map(finding => `${rel(f)}: ${finding}`);
    findings.push(...details.slice(0, MAX_PER_FILE));
    const remaining = details.slice(MAX_PER_FILE);
    if (remaining.length) {
      for (const finding of remaining) omitted.push(finding);
      excess.push(`${rel(f)}: and ${remaining.length} more`);
    }
  }
}
const reads = [[filesRead, 'content files', 'no app holds a content/ file']];
const summary = summarize('schemas', [...findings, ...omitted], reads, only, openSourceFiles(ROOT).countReads());
const details = omitted.length ? summarize('schemas', [...findings, ...excess], reads, only) : summary;
for (const line of details.lines.slice(0, -1)) console.log(line);
console.log(summary.lines.at(-1));
process.exitCode = summary.code;
