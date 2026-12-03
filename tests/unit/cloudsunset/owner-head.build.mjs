// The desktop head's title and Next to go share a bottom edge.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

it('OW.21 the title ends at the same lower inset as the deadline panel',()=>{
  const css=readFileSync(new URL('../../../src/apps/cloudsunset/dist/cloudsunset/cloudsunset.css',import.meta.url),'utf8');
  const desktopTitle=css.match(/\.hero-title\s*\{[^}]*grid-area:\s*title[^}]*\}/)?.[0] ?? '';
  assert.match(desktopTitle,/align-self:\s*end/);
  assert.match(desktopTitle,/margin-block-end:\s*var\(--head-clearance\)/);
});
