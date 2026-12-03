// Setup keeps its actions outside the scroller that holds the fields and retry status.
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { parse, walk } from '../../../scripts/check/html.mjs';
import { dialogs } from '../../../src/apps/cloudballoon/components/dialogs/dialogs.mjs';

it('the loading status scrolls with the fields while Back, Try again and Start stand in the window\'s one action row, Try again hidden until a load fails', () => {
  const setup = [...walk(parse(dialogs()))].find(node => node.attributes?.id === 'd-set');
  const [heading, fields, foot] = setup.children.filter(node => node.name);
  assert.equal(heading.name, 'h2');
  const loading = [...walk(fields)].find(node => node.attributes?.class === 'set-load');
  assert.equal(loading.children.find(node => node.attributes?.role === 'status').children.length, 0);
  assert.equal(foot.attributes.class, 'family-sheet-foot');
  const [actions] = foot.children.filter(node => node.name);
  assert.equal(actions.attributes.class, 'family-sheet-actions');
  assert.deepEqual(actions.children.filter(node => node.name).map(node => node.attributes['data-do']), ['back', 'retry-load', 'start']);
  const retry = actions.children.find(node => node.attributes?.['data-do'] === 'retry-load');
  assert.ok(Object.hasOwn(retry.attributes, 'hidden'));
  assert.match(retry.attributes.class, /btn-quiet/, 'Try again wears the Quiet face');
  assert.ok(Object.hasOwn(retry.attributes, 'data-family-main'), 'Space can retry the load');
  assert.equal([...walk(fields)].filter(node => node.attributes?.['data-do'] === 'retry-load').length, 0, 'no action stands among the fields');
});
