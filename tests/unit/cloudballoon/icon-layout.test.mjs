// The quiz row and its specimen keep the complete artwork visible.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { resolveSourceUrl } from '../../lib/roots.mjs';

const sheets = [
  ['quiz selection', 'src/apps/cloudballoon/components/home/home.css'],
  ['System specimen', 'src/apps/system/components/base/letter-tile/letter-tile.css'],
];

describe('Quiz service icons', () => {
  for (const [screen, path] of sheets) {
    it('separates adjacent service icons on the ' + screen, () => {
      const css = readFileSync(resolveSourceUrl(path), 'utf8');
      const rules = [...css.matchAll(/\.qz-icons\s*([^{}]*)\{([^{}]*)\}/g)];
      const row = rules.find(([, suffix]) => suffix.trim() === '');
      assert.ok(row, 'the icon row has no layout rule');
      assert.match(row[2], /\bgap:\s*var\(--s-1\)/);
      assert.ok(!rules.some(([, suffix, declarations]) =>
        suffix.includes('+') && /\bmargin(?:-inline-start|-left)\s*:/.test(declarations)));
    });
  }
});
