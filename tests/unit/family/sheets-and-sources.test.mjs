// The windows keep their reading and confirmation order. Evidence links identify their destination and open a new tab.
import { resolveSourceUrl } from '../../lib/roots.mjs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { escapeHtml } from '../../../scripts/build/escape.mjs';
import { parse, textOf, walk } from '../../../scripts/check/html.mjs';

const family = new URL('../../../src/shared/', import.meta.url);
const component = name => import(resolveSourceUrl(new URL(name,family)));
const locale = name => JSON.parse(readFileSync(resolveSourceUrl(new URL('locales/' + name + '.json',family)), 'utf8'));
const elements = (html, name) => [...walk(parse(html))].filter(node => node.name === name);
const aws = { address: 'https://docs.aws.amazon.com/service/guide?x=1&y=2', name: 'Storage guide' };
const card = { address: '../cloudsoup/storage/index.html#storage', name: 'Storage & files' };
const guide = { address: 'https://aws.amazon.com/guide', name: 'Move your files' };
const words = { bar: locale('bar'), masthead: locale('masthead'), common: locale('control'), about: locale('about') };
const word = key => key.split('.').reduce((value, part) =>
  part === 'source' ? locale('source') : value[part], words);
const links = { word, escape: escapeHtml };

describe('modal layer', () => {
  it('N107 releasing a repeated nested hold leaves the parent and its already inert sibling held', () => {
    const make = (parentElement, inert = false) => {
      const element = { parentElement, inert, children: [], classList: { contains: () => false }, tagName: 'DIV' };
      parentElement?.children.push(element);
      return element;
    };
    const body = make(null);
    const outer = make(body);
    const page = make(body);
    const inner = make(outer);
    const content = make(outer);
    const alwaysInert = make(outer, true);
    const source = readFileSync(resolveSourceUrl(new URL('interaction/modal-layer.js',family)), 'utf8');
    const { hold, release } = runInNewContext(source + '\n({ hold, release })', { document: { body } });

    hold(outer);
    hold(inner);
    hold(inner);
    assert.deepEqual([page.inert, content.inert, alwaysInert.inert], [true, true, true]);
    release(inner);
    assert.deepEqual([page.inert, content.inert, alwaysInert.inert], [true, false, true]);
    release(outer);
    assert.deepEqual([page.inert, content.inert, alwaysInert.inert], [false, false, true]);
  });
});

describe('source links', () => {
  it('N110 two correct services keep their own card labels and share one AWS destination', async () => {
    const { renderSourceLinks } = await component('views/sources/source-links.mjs');
    const block = { name: 'Block storage', address: '../cloudsoup/storage/index.html#block' };
    const anchors = elements(renderSourceLinks({ ...links, cards: [card, block],
      awsPage: { ...aws, address: aws.address + '#description' },
      migrationGuide: { ...guide, address: aws.address + '#another-section' },
    }), 'a');

    assert.deepEqual(anchors.map(textOf), ['Storage & files', 'Block storage', 'AWS page']);
    assert.deepEqual(anchors.map(anchor => anchor.attributes.href), [card.address, block.address, aws.address]);
    assert.deepEqual(anchors.map(anchor => [anchor.attributes.target, anchor.attributes.rel]), [
      ['_blank', 'noopener'], ['_blank', 'noopener'], ['_blank', 'noopener'],
    ]);
  });
});

describe('choice face', () => {
  it('N112 a choice keeps only its own icon or note and hides both verdict signs from assistive reading', async () => {
    const { choiceFace } = await component('views/controls/choice-face.mjs');
    const html = choiceFace({ text: 'With note', note: '<small class="note">First pick</small>' }) +
      choiceFace({ text: 'With icon', icon: '<img src="choice.svg" alt="">' });
    const faces = elements(html, 'span').filter(node => node.attributes.class === 'choice-face');
    assert.deepEqual(faces.map(textOf), ['With noteFirst pick', 'With icon']);
    assert.deepEqual(faces.map(face => [...walk(face)].filter(node => node.name === 'img').length), [0, 1]);
    assert.deepEqual(faces.map(face => [...walk(face)].filter(node => node.name === 'small').length), [1, 0]);
    for (const face of faces) {
      const mark = face.children.find(node => node.attributes?.class === 'choice-mark');
      assert.equal(mark.attributes['aria-hidden'], 'true');
      assert.deepEqual([...walk(mark)].filter(node => node.name === 'use').map(node => node.attributes.href),
        ['#choice-right', '#choice-wrong']);
    }
  });
});

describe('family sheets and source links', () => {
  it('FR.25 puts About in the reading shell with trailing Close and the product’s own storage text', async () => {
    const { renderAboutBody } = await component('views/windows/about.mjs');
    const { renderReadingSheet } = await component('views/windows/sheet.mjs');
    const label = key => escapeHtml(word(key));
    const body = renderAboutBody({ about: words.about, product: 'cloudforest', label,
      privacy: '<p>Answers stay in this browser.</p>', facts: '<p>AWS references</p>', credits: '<p>Product credits</p>', maker: '<p>Maker link</p>' });
    const html = renderReadingSheet({ id: 'about', heading: label('about.foot.button'), close: label('common.close'), body });
    const [dialog] = elements(html, 'dialog');
    assert.equal(dialog.attributes['aria-labelledby'], 'about-heading');
    assert.equal(elements(html, 'header').length, 0);
    assert.equal(textOf(elements(html, 'h2')[0]), 'About this page');
    assert.equal(textOf(elements(html, 'footer')[0]).trim(), 'Close');
    assert.deepEqual(elements(html, 'h3').map(textOf), [
      'What this is', 'Where the facts come from', 'Privacy', 'Unofficial', 'Licences and credits', 'Who makes it',
    ]);
    assert.match(html, /Answers stay in this browser/);
    assert.match(html, /data-notice="unofficial"/);
  });

  it('F4 keeps the product’s marked description in the first shared About section', async () => {
    const { renderAboutBody } = await component('views/windows/about.mjs');
    const description = '<p data-field="cloudsoup/index.json#tagline">AWS service reference</p>';
    const html = renderAboutBody({ about: words.about, product: 'cloudsoup', label: key => escapeHtml(word(key)),
      description, maker: '<p>Maker link</p>' });
    assert.ok(elements(html, 'section')[0].children.some(node => node.attributes?.['data-field'] === 'cloudsoup/index.json#tagline'));
  });

  it('F4 names a confirmation by its question and consequence and puts the quiet safe action first', async () => {
    const { renderConfirmationSheet } = await component('views/windows/sheet.mjs');
    const html = renderConfirmationSheet({ id: 'leave', question: 'Leave the game?', consequence: 'The current game ends.',
      safe: { action: 'keep', label: 'Keep playing' }, commit: { action: 'end', label: 'End game' } });
    const [dialog] = elements(html, 'dialog');
    assert.equal(dialog.attributes['aria-labelledby'], 'leave-heading');
    assert.equal(dialog.attributes['aria-describedby'], 'leave-consequence');
    assert.equal(textOf(elements(html, 'h2')[0]), 'Leave the game?');
    assert.equal(textOf(elements(html, 'p')[0]), 'The current game ends.');
    const buttons = elements(html, 'button');
    assert.deepEqual(buttons.map(textOf), ['Keep playing', 'End game']);
    assert.match(buttons[0].attributes.class, /\bbtn-quiet\b/);
    assert.equal(buttons[0].attributes['data-do'], 'keep');
    assert.equal(buttons[1].attributes['data-do'], 'end');
  });

  it('keeps one readable About dialog in flow before scripts start and names its sections', async () => {
    const { renderAboutBody } = await component('views/windows/about.mjs');
    const { renderReadingSheet } = await component('views/windows/sheet.mjs');
    const label = key => escapeHtml(word(key));
    const body = renderAboutBody({ id: 'about', about: words.about, product: 'cloudsunset', label, maker: '<p>Maker</p>' });
    const html = renderReadingSheet({ id: 'about', heading: label('about.foot.button'), close: label('common.close'), body, initiallyOpen: true });
    assert.equal(elements(html, 'dialog').length, 1);
    assert.ok(Object.hasOwn(elements(html, 'dialog')[0].attributes, 'open'));
    const facts = elements(html, 'section').find(section => section.attributes['data-part'] === 'facts');
    assert.equal(facts?.attributes['aria-labelledby'], 'about-facts-heading');
    assert.ok(elements(html, 'h3').some(heading => heading.attributes.id === 'about-facts-heading'));
    assert.match(textOf(facts), /an entry links its page where it is known/);
  });

  it('keeps a confirmation announced as an alert dialog when requested', async () => {
    const { renderConfirmationSheet } = await component('views/windows/sheet.mjs');
    const html = renderConfirmationSheet({ id: 'leave', question: 'Leave the game?', consequence: 'The game ends.',
      urgent: true, safe: { action: 'keep', label: 'Keep' }, commit: { action: 'end', label: 'Leave' } });
    assert.equal(elements(html, 'dialog')[0].attributes.role, 'alertdialog');
    assert.ok(Object.hasOwn(elements(html, 'button')[0].attributes, 'autofocus'));
  });

  it('offers one AWS destination when its evidence links name different sections of the same page', async () => {
    const { renderSourceLinks } = await component('views/sources/source-links.mjs');
    const anchors = elements(renderSourceLinks({ ...links, cards: [card],
      awsPage: { ...aws, address: aws.address + '#description' },
      migrationGuide: { ...guide, address: aws.address + '#migration' },
    }), 'a');
    assert.deepEqual(anchors.map(anchor => anchor.attributes.href), [card.address, aws.address]);
    assert.deepEqual(anchors.map(textOf), ['Cloud Soup', 'AWS page']);
  });

  it('draws the documentation, announcement and guide as distinct named chips after the reference', async () => {
    const { renderSourceLinks } = await component('views/sources/source-links.mjs');
    const announcement = { address: 'https://aws.amazon.com/blogs/storage/changes/', name: 'Storage changes', standsOn: 'announcement' };
    const anchors = elements(renderSourceLinks({ ...links, cards: [card], awsPage: aws, announcement, migrationGuide: guide }), 'a');
    assert.deepEqual(anchors.map(textOf), ['Cloud Soup', 'AWS page', 'AWS announcement', 'Migration guide']);
    assert.deepEqual(anchors.map(anchor => anchor.attributes.href), [card.address, aws.address, announcement.address, guide.address]);
    assert.equal(anchors[2].attributes['data-stands-on'], 'announcement');
  });

  it('F6 draws one reference chip, then AWS, then an optional migration guide', async () => {
    const { renderSourceLinks } = await component('views/sources/source-links.mjs');
    const html = renderSourceLinks({ ...links, cards: [card], awsPage: aws, migrationGuide: guide });
    assert.match(html, /class="source-links"/);
    const anchors = elements(html, 'a');
    assert.deepEqual(anchors.map(textOf), ['Cloud Soup', 'AWS page', 'Migration guide']);
    assert.deepEqual(anchors.map(anchor => anchor.attributes.href), [card.address, aws.address, guide.address]);
    for (const [index, anchor] of anchors.entries()) {
      assert.equal(anchor.attributes.target, '_blank');
      assert.match(anchor.attributes.rel, /\bnoopener\b/);
      assert.match(anchor.attributes['aria-label'], /\(opens a new tab\)$/);
      assert.ok(anchor.attributes['aria-label'].includes([card, aws, guide][index].name));
    }
    assert.equal(elements(html, 'svg').length, 3);
    assert.deepEqual(JSON.parse(elements(html, 'span')[0].attributes['data-label-fill']), {
      cloud: { label: 'masthead.cloud' }, soup: { label: 'bar.products.cloudsoup' },
    });
    assert.deepEqual(JSON.parse(elements(html, 'span')[1].attributes['data-label-fill']), {
      provider: { label: 'source.aws' },
    });
  });

  it('reports a broken source label fill where the template is read', async () => {
    const { renderSourceLinks } = await component('views/sources/source-links.mjs');
    const incomplete = key => key === 'source.cloudSoup' ? '{cloud} {unknownName}' : word(key);
    assert.throws(() => renderSourceLinks({ ...links, cards: [card], word: incomplete }),
      /Unknown source word slot source.cloudSoup: unknownName/);
  });

  it('F6 draws a credit citation with the same named source chip inside its paragraph', async () => {
    const { renderNamedSourceLink } = await component('views/sources/source-links.mjs');
    const chip = renderNamedSourceLink({ ...links, source: { ...aws, label: 'about.parts.facts.title' } });
    const [anchor] = elements('<p>' + chip + '</p>', 'a');
    assert.equal(anchor.parent.name, 'p');
    assert.equal(anchor.attributes.class, 'source-link');
    assert.match(anchor.attributes['aria-label'], /Storage guide.*opens a new tab/);
    assert.equal(elements(chip, 'span')[0].attributes['data-label'], 'about.parts.facts.title');
  });

  it('F6 retains an announcement’s source provenance on the AWS chip', async () => {
    const { renderSourceLinks } = await component('views/sources/source-links.mjs');
    const announcement = { ...aws, standsOn: 'announcement' };
    const [anchor] = elements(renderSourceLinks({ ...links, awsPage: announcement }), 'a');
    assert.equal(anchor.attributes['data-stands-on'], 'announcement');
  });

  it('F6 names each card in a two-service answer and keeps a standalone AWS citation optional', async () => {
    const { renderSourceLinks } = await component('views/sources/source-links.mjs');
    const second = { address: '../cloudsoup/storage/backup/index.html', name: 'Backup <v2>' };
    assert.deepEqual(elements(renderSourceLinks({ ...links, cards: [card, second] }), 'a').map(textOf), [card.name, second.name]);
    assert.equal(renderSourceLinks(links), '');
  });

  it('F6 draws a small named link for each AWS page beside the reference heading', async () => {
    const { renderSectionSources } = await component('views/sources/source-links.mjs');
    const pages = [aws, aws, { ...guide, address: 'https://docs.aws.amazon.com/guide' }];
    const html = renderSectionSources({ ...links, pages });
    assert.deepEqual(elements(html, 'a').map(anchor => [textOf(anchor), anchor.attributes['aria-label']]), [
      ['', 'Storage guide (opens a new tab)'], ['', 'Move your files (opens a new tab)'],
    ]);
    assert.equal(elements(html, 'a').every(anchor => anchor.attributes.class === 'section-source'), true);
    assert.throws(() => renderSectionSources({ ...links, pages: [{ ...aws, address: ' javascript:alert(1)' }] }), /source address/i);
  });
});
