// Follow-up questions use the words and subjects shipped by the four products.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { askAiAddress } from '../../../src/family/components/source-links/follow-up-search.mjs';
import { ASK_AI_MAX_LENGTH, ASK_AI_SEARCH } from '../../../src/family/components/source-links/follow-up-search-config.mjs';
import { renderAskAi } from '../../../src/family/components/source-links/source-links.mjs';
import { escapeHtml } from '../../../scripts/build/escape.mjs';
import { parse, walk } from '../../../scripts/check/html.mjs';
import { familyWord as word } from '../../../scripts/build/words.mjs';

const read = path => JSON.parse(readFileSync(new URL('../../../' + path, import.meta.url)));
const tail = ' Answer from the AWS documentation with links, in English.';
const aurora = read('src/apps/cloudsoup/data/cards/databases.json').find(card => card.id === 'amazon-aurora');
const areas = 'src/apps/cloudballoon/data/areas/';
const quiz = readdirSync(new URL('../../../' + areas, import.meta.url)).flatMap(file => read(areas + file).questions);
const cards = read('src/apps/cloudforest/data/deck/cards.json');
const pages = read('src/apps/cloudforest/data/deck/pages.json');
const quizSubject = (question, pick = []) => ({
  situation: question.situation, ask: question.ask,
  answer: question.choices.filter(choice => choice.is_right).map(choice => choice.text), pick,
});
const forestSubject = (card, page, pick = []) => ({
  situation: [card.stripHidden ? '' : page.service.name + '.', page.prompt.clue].filter(Boolean).join(' '),
  ask: page.prompt.ask, answer: card.right.map(id => card.choiceLabels[id]), pick,
});
const prompt = (place, subject, length) => new URL(askAiAddress(place, subject, word, length)).searchParams.get('q');

function sectionSubject(panel, id) {
  const section = aurora.panels[panel].find(record => record.id === id);
  return { service: aurora.name.text, subHeading: section.name.text ?? read('src/apps/cloudsoup/locales/panel.json')[section.name.word.split('.')[1]],
    items: section.items?.map(item => item.name.text) ?? [] };
}

const wrong = quiz.find(question => question.id === 'amazon-fsx-cold-ontap-volume-data');
const pair = quiz.find(question => question.id === 'amazon-opensearch-service/use-2#compose');
const forest = 'amazon-api-gateway/constraint-2#component-to-job';
const sunset = read('src/apps/cloudsunset/data/register/versions.json').find(entry => entry.id === 'lambda-nodejs22-x').record;

describe('Ask AI questions', () => {
  const examples = [
    ['A1', 'rules', { ...sectionSubject('rules', 'how-it-works'), items: ['Storage', 'Replicas'] },
      'Amazon Aurora, "How it works" (Storage, Replicas): what is it, how does it work, and what limits it?'],
    ['A2', 'parts', sectionSubject('parts', 'db-cluster'),
      'Amazon Aurora, "database cluster" (Aurora Replica, Cluster endpoint, Primary instance): what is it, what does it do, and how do the parts connect?'],
    ['A2', 'choosing', sectionSubject('parts', 'instance-class-types'),
      'Amazon Aurora, "DB instance class types" (Aurora serverless, Burstable performance, Memory optimized, Optimized Reads): when to choose it, when to choose something else, and what decides?'],
    ['A3', 'cost', { ...sectionSubject('cost', 'what-makes-the-bill-grow'), items: ['Billed usage'] },
      'Amazon Aurora, "What makes the bill grow": what is paid for, what makes the bill grow, and how to keep it down?'],
    ['A5', 'wrong', quizSubject(wrong, [wrong.choices[1].text]),
      'An administrator sets a tiering policy on an FSx for NetApp ONTAP volume. What does that policy control for the volume? The correct answer is "It determines whether idle data enters the cheaper capacity pool"; I picked "It selects SSD, HDD or Intelligent-Tiering for the file system". Why is the first right and mine wrong?'],
    ['A6', 'right', quizSubject(pair),
      'One workload needs a relational warehouse for batch reports. Another needs to retrieve entries with similar meanings from their embeddings. Which pair covers the warehouse and the similarity lookup? The correct answer is "Amazon OpenSearch Service and Amazon Redshift". Why is it right, and what is the nearest wrong answer?'],
    ['A10', 'retirement', { service: sunset.name, state: 'End date set' },
      'Lambda runtime nodejs22.x (end date set): what changes for a customer, what does AWS say to move to, and how is the move done?'],
  ];
  for (const [id, place, subject, expected] of examples) {
    it(id + ' asks the exact ' + place + ' question from a shipped record', () => {
      assert.equal(prompt(place, subject), expected + tail);
    });
  }

  for (const state of ['No new customers', 'Renamed', 'Ended']) {
    it('A10 uses the displayed words for ' + state, () => {
      assert.equal(prompt('retirement', { service: 'Example Service', state }),
        'Example Service (' + state.toLowerCase() + '): what changes for a customer, what does AWS say to move to, and how is the move done?' + tail);
    });
  }

  it('A17 names the displayed subject and the new tab on a native anchor', () => {
    for (const [place, subject, topic] of [
      ['rules', sectionSubject('rules', 'how-it-works'), 'How it works'],
      ['right', quizSubject(pair), pair.ask],
      ['retirement', { service: sunset.name, state: 'End date set' }, sunset.name],
    ]) {
      const html = renderAskAi({ place, subject, word, escape: escapeHtml });
      const [anchor] = [...walk(parse(html))].filter(node => node.name === 'a');
      assert.equal(anchor.attributes.target, '_blank');
      assert.equal(anchor.attributes.rel, 'noopener');
      assert.ok(anchor.attributes.href);
      assert.equal(anchor.attributes.tabindex, undefined);
      assert.equal(anchor.attributes['aria-label'], (place === 'right' ? 'Ask AI about the question: ' : 'Ask AI about ') + topic + ' (opens a new tab)');
    }
  });

  it('A9 asks the wrong and right questions from a played Forest card', () => {
    const card = cards.find(record => record.id === forest);
    const page = pages.find(record => record.id === forest);
    const opening = "A service caps both sustained request rates and bursts. All of an account's programming interfaces in a Region share those limits. Name the service. The correct answer is ";
    assert.equal(prompt('right', forestSubject(card, page)), opening +
      '"Amazon API Gateway". Why is it right, and what is the nearest wrong answer?' + tail);
    assert.equal(prompt('wrong', forestSubject(card, page, [card.choiceLabels[card.wrong[0]]])), opening +
      '"Amazon API Gateway"; I picked "Elastic Load Balancing". Why is the first right and mine wrong?' + tail);
  });

  it('A4 drops the bracket when every item is blank', () => {
    assert.equal(prompt('rules', { ...sectionSubject('rules', 'how-it-works'), items: [' \n '] }),
      'Amazon Aurora, "How it works": what is it, how does it work, and what limits it?' + tail);
  });

  it('A12 collapses whitespace in the subject and strips only a closing full stop from an answer', () => {
    assert.equal(prompt('rules', { service: '  Amazon\n Aurora ', subHeading: 'How  it\tworks', items: [' \n '] }),
      'Amazon Aurora, "How it works": what is it, how does it work, and what limits it?' + tail);
    assert.equal(prompt('right', { situation: ' First.\n\tSecond. ', ask: ' Why? ', answer: ['One. ', ' Two?'] }),
      'First. Second. Why? The correct answer is "One and Two?". Why is it right, and what is the nearest wrong answer?' + tail);
  });

  for (const [sign, encoded] of [["'", '%27'], ['"', '%22'], ['&', '%26'], ['#', '%23'], ['+', '%2B'], ['%', '%25']]) {
    it('A11 percent-encodes ' + sign + ' in the question', () => {
      const subject = { service: 'X' + sign + 'Y', state: 'renamed' };
      const address = askAiAddress('retirement', subject, word);
      assert.ok(address.includes('X' + encoded + 'Y'));
      assert.ok(prompt('retirement', subject).startsWith('X' + sign + 'Y '));
    });
  }

  it('A13 drops the entire items bracket before discarding any question text', () => {
    const subject = sectionSubject('parts', 'db-cluster');
    const short = askAiAddress('parts', { ...subject, items: [] }, word);
    assert.ok(askAiAddress('parts', subject, word).length > short.length);
    assert.equal(askAiAddress('parts', subject, word, short.length), short);
  });

  it('A13 cuts the situation at whole sentence ends and keeps the ask, answers and tail', () => {
    const subject = { situation: 'First sentence. A second sentence!', ask: 'Why?', answer: ['The answer.'] };
    const shorter = askAiAddress('right', { ...subject, situation: 'First sentence.' }, word);
    assert.equal(askAiAddress('right', subject, word, shorter.length), shorter);
    const shortest = askAiAddress('right', { ...subject, situation: '' }, word);
    assert.equal(askAiAddress('right', subject, word, shortest.length), shortest);
    assert.throws(() => askAiAddress('right', subject, word, shortest.length - 1), /length cap/);
  });

  const encodedPrompt = text => ASK_AI_SEARCH + encodeURIComponent(text).replaceAll('(', '%28').replaceAll(')', '%29');

  it('N111 accepts the exact encoded cap and trims optional sentences without changing C++ or café', () => {
    const subject = { situation: 'First sentence. Final detail.', ask: 'Why C++ at the café?', answer: ['One.'] };
    const required = 'Why C++ at the café? The correct answer is "One". Why is it right, and what is the nearest wrong answer?' + tail;
    const full = encodedPrompt('First sentence. Final detail. ' + required);
    const shorter = encodedPrompt('First sentence. ' + required);
    const minimum = encodedPrompt(required);

    for (const [cap, address] of [
      [full.length, full], [full.length - 1, shorter], [shorter.length, shorter],
      [shorter.length - 1, minimum], [minimum.length, minimum],
    ]) {
      const href = askAiAddress('right', subject, word, cap);
      assert.equal(href, address);
      assert.match(href, /C%2B%2B%20at%20the%20caf%C3%A9/);
      assert.ok(new URL(href).searchParams.get('q').endsWith(required));
    }
    assert.throws(() => askAiAddress('right', subject, word, minimum.length - 1), /length cap/);
  });

  it('N111 drops the optional section items when their encoding exceeds the cap', () => {
    const section = { service: 'C++ café', subHeading: 'Storage', items: ['Overview'] };
    const question = ': what is it, how does it work, and what limits it?' + tail;
    const withItem = encodedPrompt('C++ café, "Storage" (Overview)' + question);
    const withoutItem = encodedPrompt('C++ café, "Storage"' + question);
    assert.equal(askAiAddress('rules', section, word, withItem.length), withItem);
    assert.equal(askAiAddress('rules', section, word, withItem.length - 1), withoutItem);
  });

  it('A13 fits the longest quiz question and game card, including the longest wrong pick', () => {
    function longest(subjects) {
      return subjects.reduce((longest, subject) => askAiAddress('wrong', subject, word, Infinity).length >
        askAiAddress('wrong', longest, word, Infinity).length ? subject : longest);
    }
    const longestQuiz = longest(quiz.flatMap(question => question.choices.filter(choice => !choice.is_right)
      .map(choice => quizSubject(question, [choice.text]))));
    const byId = new Map(pages.map(page => [page.id, page]));
    const longestCard = longest(cards.flatMap(card => card.wrong.map(id =>
      forestSubject(card, byId.get(card.id), [card.choiceLabels[id]]))));
    for (const subject of [longestQuiz, longestCard]) {
      const address = askAiAddress('wrong', subject, word);
      assert.ok(address.length <= ASK_AI_MAX_LENGTH);
      const question = new URL(address).searchParams.get('q');
      assert.ok(question.includes(subject.ask));
      assert.ok(question.endsWith(tail));
    }
  });
});
