// Product lookalikes and CSS comments must not stand in for a retired family token.
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { makeTree, removeTrees, runCheck } from './tree.mjs';

const PRODUCT_SHEET = 'src/apps/cloudsoup/components/areas/areas.css';
const FAMILY_TOKENS = 'src/family/tokens/palettes.tokens.json';
const USE = '.area { color: var(--cycle-1-accent); }';
const HISTORY = '/* Earlier sheets used --cycle-ink.\n   They have since changed. */';

describe('family cycle check', () => {
  after(removeTrees);

  for (const [claim, sheet, faults] of [
    ['names the exact retired token on line 2', USE + '\n.area { color: var(--cycle-1); }', [2]],
    ['H-R08 keeps a custom property with a longer prefix', '.area { color: var(--soup--cycle-1); }', []],
    ['keeps a custom property with a longer suffix', USE, []],
    ['H-R09 ignores the retired name in a stylesheet comment', HISTORY + '\n' + USE, []],
    ['H-R09 names the live use on the line after a comment', '/* --cycle-ink was retired. */\n.area { color: var(--cycle-ink); }', [2]],
    ['H-R09 preserves the lines of a multiline comment', HISTORY + '\n.area { color: var(--cycle-ink); }', [3]],
    ['H-R09 names a live declaration after a same-line comment', '/* --cycle-ink */ .area { --cycle-1: teal; }', [1]],
  ]) {
    it(`N140 ${claim}`, () => {
      const result = runCheck('all', makeTree({
        [FAMILY_TOKENS]: { items: [] },
        [PRODUCT_SHEET]: sheet,
      }), ['--check=family-cycle']);
      const findings = faults.length ? '1 finding' : '0 findings';
      assert.deepEqual(result.lines.filter(line => line.startsWith('family-cycle: src/')),
        faults.map(line => `family-cycle: ${PRODUCT_SHEET}:${line}: retired family cycle token`));
      assert.equal(result.code, faults.length, result.lines.join('\n'));
      assert.ok(result.lines.includes(`family-cycle: 1 family files read, 1 product files read, ${findings}`));
      assert.equal(result.last, `all: 1 checks run, ${faults.length} failed`);
    });
  }

  it('keeps a product token and an unrelated family colour', () => {
    const result = runCheck('family-cycle', makeTree({
      [FAMILY_TOKENS]: { items: [{ tokens: [{ name: '--shadow', $value: 'black' }] }] },
      'src/apps/cloudsoup/cloudsoup.tokens.json': { items: [{ tokens: [{ name: '--cyc', $value: 'teal' }] }] },
    }), ['cloudsoup']);
    assert.equal(result.code, 0);
    assert.deepEqual(result.lines, ['family-cycle: 1 family files read, 1 product files read, 0 findings in cloudsoup']);
  });

  for (const token of ['--cycle-1', '--cycle-2', '--cycle-3', '--cycle-4', '--cycle-ink']) {
    it(`N140 refuses a family token entry named ${token}`, () => {
      const result = runCheck('family-cycle', makeTree({
        [FAMILY_TOKENS]: { items: [{ tokens: [{ name: token, $value: 'teal' }] }] },
        [PRODUCT_SHEET]: USE,
      }), ['cloudsoup']);
      assert.equal(result.code, 1, result.lines.join('\n'));
      assert.deepEqual(result.lines, [
        `family-cycle: ${FAMILY_TOKENS}:6: retired family cycle token`,
        'family-cycle: 1 family files read, 1 product files read, 1 finding in cloudsoup',
      ]);
    });
  }
});
