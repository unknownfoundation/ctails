// Refuse feature hooks, controls, labels and assets that erase records of answered cards.
//   node scripts/check/answered-card-history.mjs [<site>] [--root=<folder>]
import { openSourceFiles } from '../repository/source-files.mjs';
import { join } from 'node:path';
import { APPS, ROOT, read, rel, report, walk } from './lib.mjs';

const CLEAR_ANSWERED = /\b(?:reset|clear)[\s_.-]*(?:(?:the|all)[\s_-]+)?(?:answered(?:[\s_.-]*(?:cards|questions))?|(?:card|question|answer)[\s_.-]*history|questions|deck)\b|\bdata-opens\s*=\s*\\?['"]?clear\b|\bcommitRestarts\b/i;
const TEXT = /\.(?:m?js|json|css|html|svg)$/;
const folders = [join(ROOT, 'src/family'), ...APPS.flatMap(app => [...openSourceFiles(ROOT).codeRoles, 'locales', 'assets', 'config'].map(part => join(ROOT, 'src/apps', app, part)))];
const files = folders.flatMap(folder => walk(folder, name => TEXT.test(name)));
const findings = [];

for (const file of files) {
  const lines = read(file).split('\n');
  const index = lines.findIndex(line => CLEAR_ANSWERED.test(line));
  if (index >= 0 || CLEAR_ANSWERED.test(file)) findings.push(`${rel(file)}:${Math.max(index + 1, 1)}: answered-card history control`);
}
report('answered-card-history', findings, [[files.length, 'source files', 'no source files in scope']]);
