// A waiver holds a count for one built file, output kind and fault. The accepted ledger bounds every count.
const FILE = /^src\/apps\/(cloud[a-z]+)\/dist\/\1\/.+\.(?:html|js)$/;
const KINDS = new Set(['page', 'part', 'script', 'producer']);
const COLUMNS = 4;

function readRows(rows, label, findings) {
  const entries = new Map();
  if (!Array.isArray(rows)) {
    findings.push(label + ': expected a list of exception rows');
    return entries;
  }
  for (const [index, row] of rows.entries()) {
    const at = label + ':' + (index + 2);
    const [file, kind, rule, count] = Array.isArray(row) ? row : [];
    const match = FILE.exec(file);
    if (row?.length !== COLUMNS || !match || !KINDS.has(kind) || !/^[a-z-]+$/.test(rule) ||
        !Number.isSafeInteger(count) || count <= 0) {
      findings.push(at + ': expected an accepted built file, output kind, rule and positive count');
      continue;
    }
    const key = JSON.stringify([file, kind, rule]);
    if (entries.has(key)) findings.push(at + ': duplicate exception for ' + key);
    entries.set(key, { file, site: match[1], count, at });
  }
  return entries;
}

export function reconcileExceptions({ problems, allowed, accepted, sites, dry = false }) {
  const findings = [];
  const ceiling = readRows(accepted, 'accepted.json', findings);
  const exceptions = readRows(allowed, 'allowed.json', findings);
  for (const [key, row] of exceptions) {
    if (row.count > (ceiling.get(key)?.count ?? 0)) {
      findings.push(row.at + ': exceeds the accepted exception count for ' + key);
      exceptions.delete(key);
    }
  }

  const seen = new Map();
  for (const problem of problems) {
    const key = JSON.stringify([problem.file ?? problem.path.split('#')[0], problem.kind, problem.rule]);
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    if (dry || count > (exceptions.get(key)?.count ?? 0)) {
      findings.push(`${problem.path}:${problem.line}: ${problem.message}: ${problem.address}`);
    }
  }

  let used = 0;
  if (!dry) for (const [key, row] of exceptions) {
    if (!sites.includes(row.site)) continue;
    const count = seen.get(key) ?? 0;
    if (count === row.count) used++;
    if (count < row.count) findings.push(`${row.at}: unused exception count for ${key}, found ${count} of ${row.count}; reduce or remove it`);
  }
  return { findings, used };
}
