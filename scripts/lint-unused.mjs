// The count baseline cannot grow or retain findings that have already been fixed.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BUFFER_SIZE = 32 * 1024 * 1024;
const tool = fileURLToPath(new URL('../node_modules/knip/bin/knip.js', import.meta.url));
const baselineFile = new URL('../tool-baselines.json', import.meta.url);
const issueKinds = ['files', 'exports', 'nsExports'];

try {
  const baseline = JSON.parse(readFileSync(baselineFile, 'utf8')).unused;
  const run = spawnSync(process.execPath, [tool, '--reporter', 'json', '--no-progress'], {
    encoding: 'utf8', maxBuffer: BUFFER_SIZE,
  });
  if (run.stderr) console.error(run.stderr.trimEnd());
  if (run.error || run.signal || ![0, 1].includes(run.status)) throw new Error('Knip execution failed: ' + (run.error?.message ?? run.signal ?? run.status));
  const { issues } = JSON.parse(run.stdout);
  if (!Array.isArray(issues)) throw new Error('Knip returned no issue inventory');
  const counts = Object.fromEntries(issueKinds.map(kind => [kind, 0]));
  for (const issue of issues) {
    if (typeof issue.file !== 'string') throw new Error('Knip issue has no file');
    for (const kind of issueKinds) {
      if (!Array.isArray(issue[kind])) throw new Error('Knip issue has no ' + kind + ' inventory');
      for (const finding of issue[kind]) console.log(issue.file + ':' + (finding.line ?? 1) + ': ' + kind + ': ' + finding.name);
      counts[kind] += issue[kind].length;
    }
  }
  if (run.status !== Number(Object.values(counts).some(count => count > 0))) throw new Error('Knip exit differs from its findings');
  let findings = 0;
  for (const kind of issueKinds) {
    if (!Number.isSafeInteger(baseline[kind]) || baseline[kind] < 0) throw new Error('Invalid Knip baseline: ' + kind);
    if (counts[kind] !== baseline[kind]) {
      findings++;
      console.error(kind + ': ' + counts[kind] + ' findings; baseline ' + baseline[kind] + (counts[kind] < baseline[kind] ? '; lower the baseline' : '; fix new findings'));
    }
  }
  console.log('unused: ' + JSON.stringify(counts) + ', ' + findings + ' baseline mismatches, Knip exit ' + run.status);
  process.exitCode = Number(findings > 0);
} catch (error) {
  console.error('unused: execution failed: ' + error.message);
  process.exitCode = 2;
}
