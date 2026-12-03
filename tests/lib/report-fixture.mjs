// Give each subprocess test its own report folder to avoid concurrent writes to a shared name.
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './roots.mjs';

export function reportFixture(t, kind) {
  const parent = join(ROOT, 'reports', kind);
  mkdirSync(parent, { recursive: true });
  const path = mkdtempSync(join(parent, 'fixture-'));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  return path;
}
