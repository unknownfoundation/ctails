// The component sheet credits the AWS artwork it displays.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse, textOf, walk } from '../../../scripts/check/html.mjs';

test('the built component sheet credits the AWS artwork it shows', () => {
  const html = readFileSync(new URL('../../../src/apps/system/dist/system/index.html', import.meta.url), 'utf8');
  const about = [...walk(parse(html))].find(node => node.attributes?.id === 'about');
  const links = [...walk(about)].filter(node => node.name === 'a');
  assert.ok(links.some(node => node.attributes.href === 'https://aws.amazon.com/architecture/icons/' &&
    textOf(node).includes('AWS Architecture Icons')));
  assert.ok(links.some(node => node.attributes.href === 'https://aws.amazon.com/terms/'));
});
