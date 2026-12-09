// Forest's card stylesheet describes shapes that its renderers can draw.
import { resolveSourceUrl } from '../../lib/roots.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

it('FM.06 the card stylesheet has no miniature card variant without a renderer', () => {
  const card = readFileSync(resolveSourceUrl('src/apps/cloudforest/components/shared/card/card.css'), 'utf8');
  assert.doesNotMatch(card, /\.mc\b/);
});
