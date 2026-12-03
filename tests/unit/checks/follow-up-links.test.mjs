// Plant follow-up destinations and links in the markup that the check reads.
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { parse } from '../../../scripts/check/html.mjs';
import { findAskAiPlacementFaults, findAskAiHostFaults } from '../../../scripts/check/follow-up-links/inspect.mjs';
import { ASK_AI_SEARCH } from '../../../src/family/components/source-links/follow-up-search-config.mjs';
import { makeTree, removeTrees, runCheck } from './tree.mjs';
import { familyWord } from '../../../scripts/build/words.mjs';

const href = ASK_AI_SEARCH + 'Question';
const link = `<a data-ask-ai="retirement" href="${href.replace('&', '&amp;')}" target="_blank" rel="noopener" aria-label="Ask AI about a service ${familyWord('common.newTab')}">Ask AI</a>`;
const retirementLink = link.replace(href.replace('&', '&amp;'), ASK_AI_SEARCH.replace('&', '&amp;'));
const sunset = html => `<div class="row"><div class="card"><ul class="source-links">${html}</ul></div></div>`;
const findings = (site, html, enabled = true) => findAskAiPlacementFaults({ site, tree: parse(html), enabled, search: ASK_AI_SEARCH });

describe('built Ask AI links', () => {
  after(removeTrees);

  const balloon = 'src/apps/cloudballoon';
  const balloonPart = balloon + '/dist/later/question.js';
  const rightAnswer = link.replace('data-ask-ai="retirement"', 'data-ask-ai="right"');
  const wrongAnswer = link.replace('data-ask-ai="retirement"', 'data-ask-ai="wrong"');
  const sources = body => `<div class="choice-sources">${body}</div>`;
  const verdict = (body, state = 'is-right') => `<article class="question has-verdict ${state}">${body}</article>`;
  const preAnswer = 'Ask AI appears before an answer';

  for (const [claim, markup, fault] of [
    ['accepts a right verdict link', verdict(sources(rightAnswer)), null],
    ['accepts a wrong verdict link', verdict(sources(wrongAnswer), 'is-wrong'), null],
    ['refuses a link before the verdict', `<article class="question">${sources(rightAnswer)}</article>`, preAnswer],
    ['refuses a link inside a template under verdict sources', verdict(sources(`<template>${rightAnswer}</template>`)), preAnswer],
    ['refuses a verdict link outside its sources', verdict(rightAnswer), preAnswer],
    ['refuses a retirement mark in verdict sources', verdict(sources(link)), 'Ask AI must mark an answer link'],
  ]) {
    it(`N141 H-R05 Balloon ${claim} in a loader fragment`, () => {
      const result = runCheck('all', makeTree({
        'src/family/components/source-links/follow-up-search-config.mjs':
          'export const ASK_AI_ENABLED = true; export const ASK_AI_SEARCH = ' + JSON.stringify(ASK_AI_SEARCH),
        [balloon + '/build.json']: { parts: { out: 'later', files: [{ name: 'question', source: 'question.js' }] } },
        [balloon + '/dist/cloudballoon/index.html']: verdict(sources(rightAnswer)),
        [balloonPart]: `window.FamilyParts.register("question", ${JSON.stringify(markup)});`,
      }), ['--check=follow-up-links', 'cloudballoon']);
      const count = Number(Boolean(fault));
      assert.deepEqual(result.lines.filter(line => line.startsWith('follow-up-links: src/')),
        fault ? [`follow-up-links: ${balloonPart}:1: ${fault}`] : []);
      assert.equal(result.code, count, result.stderr || result.lines.join('\n'));
      assert.ok(result.lines.some(line => line.endsWith(`1 pages read, 1 interactive loader fragments read, ${fault ? '1 finding' : '0 findings'} in cloudballoon`)));
      assert.equal(result.last, `all: 1 checks run, ${count} failed`);
    });
  }

  it('reads source beside a publish build without counting generated search links as source',()=>{
    const result=runCheck('follow-up-links',makeTree({
      'src/family/components/source-links/follow-up-search-config.mjs':
        'export const ASK_AI_ENABLED=true; export const ASK_AI_SEARCH='+JSON.stringify(ASK_AI_SEARCH),
      'src/apps/cloudsunset/build.json':{},
      'src/apps/cloudsunset/dist/cloudsunset/index.html':'<p>Register</p>',
      'publish/cloudsunset/index.html':link,
      'src/apps/cloudsunset/publish/example.js':JSON.stringify(href),
    }),['cloudsunset']);
    assert.deepEqual(result.lines.filter(line=>line.includes('belongs in the family config')),[
      'follow-up-links: src/apps/cloudsunset/publish/example.js:1: search host belongs in the family config',
    ]);
  });

  it('A15 finds a search host outside the family config in raw source', () => {
    const host = new URL(href).hostname;
    assert.deepEqual(findAskAiHostFaults([
      { path: 'src/family/components/source-links/follow-up-search-config.mjs', text: href },
      { path: 'src/apps/cloudsoup/planted.mjs', text: href },
    ], host), ['src/apps/cloudsoup/planted.mjs:1: search host belongs in the family config']);
  });

  it('SF.03 requires a Mark as the final child of the Soup section', () => {
    const mark = link.replace('data-ask-ai="retirement"', 'class="ask-ai-mark" data-ask-ai="parts"');
    const card = body => '<article class="soup-svc"><section class="panel" data-kind="parts">' +
      '<section class="sec"><div class="sec-head"><h3>Parts</h3></div>' + body + '</section></section></article>';
    assert.deepEqual(findings('cloudsoup', card('<p>Part</p>' + mark)), []);
    assert.deepEqual(findings('cloudsoup', card(mark + '<p>Part</p>')), ['1: Ask AI must be last in its section']);
    const chip = mark.replace('ask-ai-mark', 'source-link');
    assert.deepEqual(findings('cloudsoup', card('<p>Part</p>' + chip)), ['1: Ask AI must use the section Mark button']);
    assert.match(findings('cloudsoup', card('<div class="source-links">' + chip + '</div>')).join('\n'), /no listed place/);
    assert.match(findings('cloudsoup', card(mark + mark))[0], /needs one Ask AI link/);
  });

  it('holds the final link of a Sunset entry and rejects it anywhere else', () => {
    assert.deepEqual(findings('cloudsunset', sunset(`<li>${link}</li>`)), []);
    assert.match(findings('cloudsunset', sunset(`<li>${link}</li><li>Later</li>`))[0], /last/);
    assert.match(findings('cloudsunset', `<footer>${link}</footer>`)[0], /listed place/);
    assert.match(findings('cloudsunset', sunset('<li>A source</li>'))[0], /needs one Ask AI link/);
  });

  it('RR.02 SM.01 D12 the built retirement link supplies its question before activation', () => {
    assert.match(findings('cloudsunset', sunset(`<li>${retirementLink}</li>`))[0], /needs one encoded question/);
    assert.deepEqual(findings('cloudsunset', sunset(`<li>${link}</li>`)), []);
  });

  it('A7 rejects the pre-answer link on each interactive product and also a hidden link when switched off', () => {
    for (const site of ['cloudballoon', 'cloudforest']) {
      assert.match(findings(site, `<template>${link}</template>`)[0], /before an answer/);
      assert.deepEqual(findings(site, '<div class="source-links"></div>'), []);
    }
    assert.match(findings('cloudsunset', sunset(`<li hidden>${link}</li>`), false)[0], /switched off/);
    assert.deepEqual(findings('cloudsunset', sunset('<li>A source</li>'), false), []);
  });

  const forestQuestion = body => `<div class="question-content">${body}</div>`;
  const forestVerdict = '<p class="question-verdict">Missed</p>';
  const forestWhy = `<div class="why">${wrongAnswer}</div>`;
  const forestPage = 'src/apps/cloudforest/dist/cloudforest/index.html';
  const forestPart = 'src/apps/cloudforest/dist/games/question.js';

  for (const [surface, path] of [['built page', forestPage], ['loader fragment', forestPart]]) {
    for (const [state, markup, count] of [
      ['accepts a live verdict', forestQuestion(forestVerdict + forestWhy), 0],
      ['refuses a template as the verdict', forestQuestion('<template class="question-verdict">Missed</template>' + forestWhy), 1],
      ['refuses a missing verdict', forestQuestion(forestWhy), 1],
      ['refuses a verdict in a sibling panel', forestQuestion(forestVerdict) + forestQuestion(forestWhy), 1],
    ]) {
      const fragment = surface === 'loader fragment';
      it(`N141 H-R01 Forest ${state} in a ${surface}`, () => {
        const tree = makeTree({
          'src/family/components/source-links/follow-up-search-config.mjs':
            'export const ASK_AI_ENABLED = true; export const ASK_AI_SEARCH = ' + JSON.stringify(ASK_AI_SEARCH),
          'src/apps/cloudforest/build.json': { parts: { out: 'games', files: [{ name: 'question', source: 'question.js' }] } },
          [forestPage]: fragment ? forestQuestion('') : markup,
          [forestPart]: `window.FamilyParts.register("question", ${JSON.stringify(fragment ? markup : forestQuestion(''))});`,
        });
        const result = runCheck('all', tree, ['--check=follow-up-links', 'cloudforest']);
        assert.deepEqual(result.lines.filter(line => line.startsWith('follow-up-links: src/')), Array.from({ length: count },
          () => `follow-up-links: ${path}:1: Ask AI appears before an answer`));
        assert.equal(result.code, count, result.lines.join('\n'));
        assert.ok(result.lines.some(line => line.endsWith(`1 pages read, 1 interactive loader fragments read, ${count ? '1 finding' : '0 findings'} in cloudforest`)));
        assert.equal(result.last, `all: 1 checks run, ${count} failed`);
      });
    }
  }

  it('N141 H-R05 Forest refuses a retirement mark after a live verdict', () => {
    const result = runCheck('follow-up-links', makeTree({
      'src/family/components/source-links/follow-up-search-config.mjs':
        'export const ASK_AI_ENABLED = true; export const ASK_AI_SEARCH = ' + JSON.stringify(ASK_AI_SEARCH),
      'src/apps/cloudforest/build.json': {},
      [forestPage]: forestQuestion(forestVerdict + `<div class="why">${link}</div>`),
    }), ['cloudforest']);
    assert.equal(result.code, 1);
    assert.deepEqual(result.lines.filter(line => line.startsWith('follow-up-links: src/')), [
      `follow-up-links: ${forestPage}:1: Ask AI must mark an answer link`,
    ]);
    assert.match(result.last, /1 pages read, 0 interactive loader fragments read, 1 finding in cloudforest$/);
  });

  it('N141 Forest requires a safe verdict link', () => {
    assert.deepEqual(findings('cloudforest', forestQuestion(forestVerdict + wrongAnswer.replace(' rel="noopener"', ''))),
      ['1: Ask AI needs a named, safe new tab and no tooltip']);
  });

  it('A16 runs the check red on an anchor in a footer outside the listed places', () => {
    const tree = makeTree({
      'src/family/components/source-links/follow-up-search-config.mjs':
        'export const ASK_AI_ENABLED = true; export const ASK_AI_SEARCH = ' + JSON.stringify(ASK_AI_SEARCH),
      'src/apps/cloudsunset/dist/cloudsunset/index.html': '<footer>' + link + '</footer>',
    });
    const result = runCheck('follow-up-links', tree, ['cloudsunset']);
    assert.equal(result.code, 1, result.stderr || result.last);
    assert.match(result.last, /1 finding in cloudsunset$/);
    assert.ok(result.lines.some(line => /index.html:.*Ask AI has no listed place here/.test(line)));
  });

  it('rejects an unmarked search link and an unsafe marked anchor', () => {
    assert.match(findings('cloudsunset', sunset(`<li>${link.replace(' data-ask-ai="retirement"', '')}</li>`))[0], /family search link/);
    assert.match(findings('cloudsunset', sunset(`<li>${link.replace(' target="_blank"', '')}</li>`))[0], /new tab/);
  });
});
