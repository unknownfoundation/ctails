// Exercise the sheet renderers with translated control words, months, places and units.
import { openSourceFiles } from '../../../scripts/repository/source-files.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { basename } from 'node:path';
import { test } from 'node:test';
import { parse, textOf, walk } from '../../../scripts/check/html.mjs';

test('the sheets follow the control, product, calendar and motion locales', async (t) => {
  const mode = process.env.SITE_REVIEW_ADDRESSES;
  process.env.SITE_REVIEW_ADDRESSES = '1';
  t.after(() => {
    if (mode === undefined) delete process.env.SITE_REVIEW_ADDRESSES;
    else process.env.SITE_REVIEW_ADDRESSES = mode;
  });
  const read = fs.readFileSync;
  const sources = openSourceFiles();
  t.mock.method(fs, 'readFileSync', (file, ...args) => {
    const bytes = read(file, ...args);
    if (typeof file !== 'string') return bytes;
    const logical = sources.logicalPathForPhysical(file);
    if (!logical.includes('/locales/')) return bytes;
    const changes = {
      'number.json': { negative: 'minus {value}' },
      'technical.json': { note: 'NotePath', audit: 'AuditPath', sample: 'SampleAttr', expanded: 'ExpandedAttr',
        familyScript: 'SharedScript', productScript: 'OwnScript' },
      'end.json': { link: 'Open the Forest ending' },
      'month.json': { mar: 'Third' }, 'status.json': { renamed: 'Was renamed' },
      'score.json': { first: '-first', second: '-second' }, 'common.json': { confirm: 'Confirm sound' },
      'sample.json': { block: 'Block chip', yourTurn: 'Act now', pickTwo: 'Pick these two' },
    };
    const words = { ...JSON.parse(bytes), ...changes[basename(logical)] };
    if (basename(logical) === 'timer.json' && words.clock && !words.clock.startsWith('@')) words.clock = '{seconds} clock {minutes}';
    if (basename(logical) === 'motion.json' && words.pile) words.pile.rule = 'Turn {turn} degrees';
    if (basename(logical) === 'sound.json') {
      for (const key of Object.keys(words)) words[key] = 'Translated ' + key;
    }
    return JSON.stringify(words);
  });
  syncBuiltinESMExports();
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); });
  const { page } = await import('../../../src/apps/system/components/sheet/page/page.mjs');
  const { renderSoundsSection: soundsPage } = await import('../../../src/apps/system/components/sounds/page/page.mjs');
  const sheet = page();
  for (const text of ['NotePath', 'AuditPath', 'SampleAttr', 'ExpandedAttr', 'Open the Forest ending', 'SharedScript', 'OwnScript', '25 clock 0', 'Block chip', 'Act now', 'Pick these two', 'Was renamed', '31 Third 2027', 'Turn minus 6 degrees', 'minus 14', 'minus 48', 'minus 2']) {
    assert.ok(sheet.includes(text), text);
  }
  for (const ordinal of ['1-first', '2-second']) assert.ok(sheet.includes('<span class="vh">' + ordinal + '</span>'), ordinal);
  const { SOUNDS } = await import('../../../src/apps/system/build/content.mjs');
  const { renderWord: T } = await import('../../../src/apps/system/build/locales.mjs');
  const markup = soundsPage();
  const elements = [...walk(parse(markup))].filter(node => node.type === 'element');
  const buttons = elements.filter(node => node.name === 'button' && node.attributes['data-sound']);
  const descriptions = elements.filter(node => node.attributes.class === 'snd-when');
  let shown = 0;
  for (const product of SOUNDS.products) for (const sound of product.sounds) {
    const button = buttons[shown], description = descriptions[shown++];
    assert.equal(button.attributes['data-of'], product.id);
    assert.equal(button.attributes['data-sound'], sound.id);
    const name = [...walk(button)].find(node => node.name === 'b');
    assert.equal(name.children[0].text, T(sound.name, { n: sound.count }, sound.count));
    assert.equal(description.children[0].text, sound.when);
    assert.equal(description.attributes['data-editorial'], `sounds.json#products[id=${product.id}].sounds[id=${sound.id}].when`);
  }
  assert.equal(buttons.length, shown);
  assert.equal(descriptions.length, shown);
  assert.match(markup, /data-sound="confirm"[^]*?<b>Confirm sound<\/b>/);
});

test('missing sheet and product words fail with their keys', async () => {
  const { renderWord: T, readRawWord: raw, productWordText: productWord } = await import('../../../src/apps/system/build/locales.mjs');
  for (const read of [T, raw, (key) => productWord('cloudforest', key)]) {
    assert.throws(() => read('missing.sheet'), /missing\.sheet/);
  }
});

test('both sheets name the shared licences and credit the Foundation in their About footer', async () => {
  const { page } = await import('../../../src/apps/system/components/sheet/page/page.mjs');
  const { renderSoundsSection: soundsPage } = await import('../../../src/apps/system/components/sounds/page/page.mjs');
  for (const render of [page, soundsPage]) {
    const footer = [...walk(parse(render()))].find(node => node.name === 'footer' && node.attributes.id === 'about');
    assert.ok(footer);
    assert.match(textOf(footer), /Our code is under the MIT License[.] Our text is under CC BY-SA 4[.]0[.]/);
    const links = [...walk(footer)].filter(node => node.name === 'a');
    assert.equal(links.filter(node => node.attributes.href.startsWith('https://github.com/')).length, 1);
    assert.ok(links.some(node => node.attributes.href === 'https://github.com/unknownfoundation'));
  }
});
