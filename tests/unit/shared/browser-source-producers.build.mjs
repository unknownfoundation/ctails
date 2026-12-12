// The browser citation producers can be read with the records and words their builds ship.
import { resolveSourceUrl } from '../../lib/roots.mjs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { gunzipSync } from 'node:zlib';
import { verdictAnswerLinks } from '../../../src/cloudballoon/views/quiz/question-view.mjs';
import { crossProductWord } from '../../../scripts/build/words.mjs';
import { resolveSourcePageAddress as sourcePageAddress } from '../../../src/shared/lib/source-addresses.mjs';
import { renderSourceLinks } from '../../../src/shared/views/sources/source-links.mjs';
import { resolveSourceTopic as sourceTopic } from '../../../src/cloudforest/engine/questions/source-topic.mjs';
import { escapeHtml } from '../../../scripts/build/escape.mjs';
import { readPart } from '../../../scripts/build/parts.mjs';
import { parse, textOf, walk } from '../../../scripts/check/html.mjs';
import { readDist, realContext } from '../../../scripts/check/built.mjs';
import { anchorsIn, findLinkFaults } from '../../../scripts/check/source-links/judge.mjs';

const sites = ['cloudballoon', 'cloudforest'];
const hosts = 'https://docs.aws.amazon.com/';
const siteEvidence = {
  cloudballoon: ['balloon.js'],
  cloudforest: ['board.js', 'board-views.js'],
};

const rendererPath = resolveSourceUrl('src/shared/views/sources/source-links.mjs');
const rendererSources = ['src/shared/lib/source-addresses.mjs', 'src/shared/lib/source-policy.mjs'].map(resolveSourceUrl).concat(rendererPath);
const SOURCE_WORDS = ['source.cloudSoup', 'source.awsPage', 'common.newTab', 'masthead.cloud', 'bar.products.cloudsoup', 'source.aws'];

function registered(site, name) {
  const path = new URL(`../../../dist/${site}/parts/${name}.js`, import.meta.url);
  const result = readPart({ name, text: readFileSync(path, 'utf8') });
  assert.equal(result.problem, undefined);
  return result.content;
}

function readAnswerSources(site, words) {
  if (site === 'cloudforest') {
    const card = registered(site, 'deck-storage').find(card => card.page.sources.length && card.page.soup.length);
    const { page } = card;
    const address = page.sources[0];
    const name = sourceTopic(address, (key, values) => {
      const template = words(key);
      return values ? template.replace(/\{(\w+)\}/g, (_, slot) => values[slot]) : template;
    }, key => typeof words(key) === 'string');
    return { cards: [{ address: page.soup[0], name: page.service }], awsPage: { address, name } };
  }
  const packed = registered(site, 'storage');
  const { questions, services } = JSON.parse(gunzipSync(Buffer.from(packed, 'base64')));
  const question = questions.find(row => row.id === 'amazon-s3-general-purpose-bucket-names');
  const correct = question.choices.find(choice => choice.is_right);
  const line = question.thread.find(entry => entry.pointer === correct.statement.pointer);
  const { area, service } = line.card;
  const record = services[area + '/' + service];
  return {
    cards: [{ address: record.href, name: record.name, ref: record.field }],
    awsPage: { address: line.pages[0], name: 'Amazon S3 User Guide' },
  };
}

describe('browser source producers', () => {
  for (const site of sites) {
    it('reads the shipped answer links in ' + site, async () => {
      const { renderBrowserSources } = await import('../../../scripts/check/source-links/producers.mjs');
      const outputs = renderBrowserSources({ site, ...readDist(site), context: realContext(site) });
      assert.deepEqual(outputs.map(({ output }) => output.file.split('/').at(-1)), siteEvidence[site]);
      for (const { anchors, output, page } of outputs) {
        assert.ok(anchors.some(anchor => anchor.attributes.href.startsWith('../cloudsoup/')), output.path);
        const aws = anchors.filter(anchor => anchor.attributes.href.startsWith(hosts));
        assert.ok(aws.length, output.path);
        assert.ok(aws.every(anchor => anchor.attributes.target === '_blank' && anchor.attributes.rel === 'noopener'));
        const expectedFaults = site === 'cloudballoon' || site === 'cloudforest' ? [] : ['aws-component'];
        for (const anchor of aws) {
          const input = { site, page, ...output, kind: 'producer' };
          assert.deepEqual(findLinkFaults({ ...input, anchor }).map(fault => fault.rule), expectedFaults, output.path);
          assert.ok(findLinkFaults({ ...input, anchor: { ...anchor, madeByGroup: false } })
            .some(fault => fault.rule === 'aws-component'), output.path);
        }
      }
    });
  }
  it('A7 ships no Search the web anchor in the unanswered Cloud Balloon page markup', () => {
    const site = 'cloudballoon';
    const { pages } = readDist(site);
    assert.ok(pages.length);
    for (const page of pages) {
      const webSearches = [...walk(page.tree)].filter(node => node.name === 'a' &&
        (Object.hasOwn(node.attributes, 'data-web-search') || textOf(node).trim() === 'Search the web'));
      assert.deepEqual(webSearches, [], page.path);
    }
  });

  it('A8 puts one question joining both services last in the final right answer row', () => {
    const packed = registered('cloudballoon', 'analytics');
    const { questions, services } = JSON.parse(gunzipSync(Buffer.from(packed, 'base64')));
    const question = questions.find(row => row.id === 'amazon-opensearch-service/use-2#compose');
    assert.ok(question);
    const order = question.choices.map(choice => choice.id);
    const right = question.choices.filter(choice => choice.is_right);
    const draw = verdictAnswerLinks({ question, order, verdict: { outcome: 'right', pickedIds: right.map(choice => choice.id) }, services,
      word: crossProductWord, render: renderSourceLinks, escape: escapeHtml });
    const rows = order.map(id => {
      const index = question.choices.findIndex(choice => choice.id === id);
      return anchorsIn(parse(draw.get(index) ?? ''));
    });
    const webSearches = rows.flat().filter(anchor => Object.hasOwn(anchor.attributes, 'data-web-search'));
    const lastRight = order.findLastIndex(id => right.some(choice => choice.id === id));
    assert.deepEqual(webSearches, [rows[lastRight].at(-1)]);
    const questionText = new URL(webSearches[0].attributes.href).searchParams.get('q');
    assert.match(questionText, /Answer: Amazon OpenSearch Service and Amazon Redshift/);
  });

  it('A20 refuses a game verdict whose only outside link is Search the web', async () => {
    const { renderBrowserSources } = await import('../../../scripts/check/source-links/producers.mjs');
    const site = 'cloudforest';
    const { pages, assets } = readDist(site);
    assert.doesNotThrow(() => renderBrowserSources({ site, pages, assets }));
    const original = 'return answerSourceRow(c,{word,knowsWord,escape: escapeHtml,render:renderSourceLinks,webSearch,large:true});';
    const planted = 'return webSearch ? renderSourceLinks({webSearch,word,escape: escapeHtml}) : ' + original.slice('return '.length);
    const altered = assets.map(asset => {
      if (!asset.file.endsWith('/board-views.js')) return asset;
      assert.equal(asset.text.split(original).length, 2);
      return { ...asset, text: asset.text.replace(original, planted) };
    });
    assert.throws(() => renderBrowserSources({ site, pages, assets: altered }), /answer producer emitted no outside evidence/);
  });

  it('draws a link to each card and each AWS page of a shipped cloudforest card in both answer painters', async () => {
    const { renderBrowserSources } = await import('../../../scripts/check/source-links/producers.mjs');
    const { page } = registered('cloudforest', 'deck-storage').find(card => card.page.sources.length && card.page.soup.length);
    const outputs = renderBrowserSources({ site: 'cloudforest', ...readDist('cloudforest'), context: realContext('cloudforest') });
    assert.equal(outputs.length, 2);
    for (const { anchors, output } of outputs) {
      const search = anchors.filter(anchor => Object.hasOwn(anchor.attributes, 'data-web-search'));
      assert.deepEqual(search.map(anchor => anchor.attributes['data-web-search']), output.file.endsWith('/board-views.js') ? ['answer', 'answer'] : []);
      const sources = anchors.filter(anchor => !Object.hasOwn(anchor.attributes, 'data-web-search'));
      assert.deepEqual(sources.map(anchor => anchor.attributes.href), [...page.soup, ...page.sources.map(sourcePageAddress)], output.path);
    }
  });

  for (const site of sites) {
    it('gives a shipped ' + site + ' answer the same source row from static and browser words', async () => {
      const { listAnswerSourceWordKeys: answerSourceWords, renderSourceLinks } = await import(rendererPath);
      const { word } = realContext(site);
      const record = readAnswerSources(site, word);
      const keys = answerSourceWords();
      assert.deepEqual(new Set(keys), new Set(SOURCE_WORDS));
      const payload = JSON.stringify(Object.fromEntries(keys.map(key => [key, site === 'cloudforest' ? { one: word(key) } : word(key)])));
      const browserCode = rendererSources.map(path => readFileSync(path, 'utf8').replace(/^import [^\n]*\n/gm, '').replace(/^export /gm, '')).join('\n') + `
        const payload = JSON.parse(scriptWords);
        renderSourceLinks({ ...record, word: key => payload[key]?.one ?? payload[key], escape });
      `;
      const runtime = runInNewContext(browserCode, { record, URL, scriptWords: payload, escape: escapeHtml });
      const staticReading = renderSourceLinks({ ...record, word, escape: escapeHtml });
      assert.equal(runtime, staticReading);
      const anchors = anchorsIn(parse(runtime));
      assert.deepEqual(anchors.map(textOf), ['Cloud Soup', 'AWS page']);
      assert.deepEqual(anchors.map(anchor => anchor.attributes.href), [record.cards[0].address, sourcePageAddress(record.awsPage.address)]);
      assert.ok(anchors.every(anchor => findLinkFaults({ site, page: site + '/index.html', kind: 'page', anchor }).length === 0));
    });
  }

  for (const [name, original, planted, refusal] of [
    ['a wrong choice that stands on another page loses its link', 'awsPage: repeated && offered.has(awsPage?.address) ? undefined : awsPage',
      'awsPage: repeated ? undefined : awsPage', /cannot be reached from the verdict/],
    ['the right answer loses its card link', 'cards: !card || repeated && offered.has(card.address) ? [] : [card]', 'cards: []', /must carry its evidence links/],
    ['a wrong choice that repeats the right answer\'s page links to a page the thread never recorded',
      'awsPage: repeated && offered.has(awsPage?.address) ? undefined : awsPage',
      'awsPage: repeated && offered.has(awsPage?.address) ? { ...awsPage, address: \'https://docs.aws.amazon.com/fabricated.html\' } : awsPage',
      /fabricated\.html leads to a page the thread does not record/],
    ['a wrong choice that repeats the right answer\'s card links to a card its fact does not stand on',
      'cards: !card || repeated && offered.has(card.address) ? [] : [card]',
      'cards: !card ? [] : repeated && offered.has(card.address) ? [{ ...card, address: \'../cloudsoup/storage/fabricated/\' }] : [card]',
      /fabricated\/ leads to a card its fact does not stand on/],
  ]) {
    it('refuses Balloon’s static or missed answer evidence where ' + name, async () => {
      const { renderBrowserSources } = await import('../../../scripts/check/source-links/producers.mjs');
      const site = 'cloudballoon';
      const { pages, assets } = readDist(site);
      const bundle = assets.find(asset => asset.file.endsWith('/balloon.js'));
      assert.equal(bundle.text.split(original).length, 2, 'the planted line stands once in the bundle');
      const altered = assets.map(asset => asset === bundle ? { ...asset, text: bundle.text.replace(original, planted) } : asset);
      assert.throws(() => renderBrowserSources({ site, pages, assets: altered }), refusal);
    });
  }

  const liveVerdictRow = 'return [[index, { cards: card ? [card] : [], awsPage,';
  for (const [name, page] of [
    ['a missing correct answer citation', 'question.choices[index].is_right ? undefined : awsPage'],
    ['a missing wrong answer citation', 'question.choices[index].is_right ? awsPage : undefined'],
  ]) {
    it('BN.04 refuses a live verdict with ' + name, async () => {
      const { renderBrowserSources } = await import('../../../scripts/check/source-links/producers.mjs');
      const site = 'cloudballoon';
      const { pages, assets } = readDist(site);
      const bundle = assets.find(asset => asset.file.endsWith('/balloon.js'));
      assert.equal(bundle.text.split(liveVerdictRow).length, 2);
      const planted = liveVerdictRow.replace('awsPage,', 'awsPage: ' + page + ',');
      const altered = assets.map(asset => asset === bundle ? { ...asset, text: bundle.text.replace(liveVerdictRow, planted) } : asset);
      assert.throws(() => renderBrowserSources({ site, pages, assets: altered }), /live verdict sources/);
    });
  }

  it('detects an emitted Balloon source link that bypasses the family renderer', async () => {
    const { renderBrowserSources } = await import('../../../scripts/check/source-links/producers.mjs');
    const site = 'cloudballoon';
    const { pages, assets } = readDist(site);
    const bundle = assets.find(asset => asset.file.endsWith('/balloon.js'));
    const original = 'return render({ ...prepareAnswerLinks(input),';
    assert.equal(bundle.text.split(original).length, 2);
    const changed = bundle.text.replace(original,
      `const { awsPage } = prepareAnswerLinks(input);
  return (awsPage ? '<a href="' + resolveSourcePageAddress(awsPage.address) + '">Source</a>' : '') + render({ ...prepareAnswerLinks(input),`);
    assert.notEqual(changed, bundle.text);
    const altered = assets.map(asset => asset === bundle ? { ...asset, text: changed } : asset);
    const [result] = renderBrowserSources({ site, pages, assets: altered });
    assert.ok(result.anchors.some(anchor => findLinkFaults({ site, ...result, kind: 'producer', anchor })
      .some(fault => fault.rule === 'aws-component')));
  });
});
