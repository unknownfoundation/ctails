// Fill, clean and encode a follow-up question from its place and displayed subject.
import { ASK_AI_ENABLED, ASK_AI_MAX_LENGTH, ASK_AI_SEARCH } from './follow-up-search-config.mjs';

export const ASK_AI_NAMES = Object.freeze({
  rules: 'sectionName', parts: 'sectionName', choosing: 'sectionName', cost: 'sectionName',
  wrong: 'questionName', right: 'questionName', retirement: 'retirementName',
});
const ASK_AI_SENTENCES = new Intl.Segmenter('en', { granularity: 'sentence' });

export function askAiAnswerWords() {
  return ['search.followUp.label', 'search.followUp.questionName', 'search.followUp.wrong', 'search.followUp.right', 'search.followUp.tail', 'common.newTab'];
}

function cleanAskAiText(text) {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

function askAiWord(word, key) {
  const text = word('search.followUp.' + key);
  if (typeof text !== 'string' || !text) throw new Error('Missing follow-up search word ' + key);
  return text;
}

function fillAskAiText(template, slots) {
  return cleanAskAiText(template.replace(/ \(\{items\}\)/g, slots.items ? ' ({items})' : '')
    .replace(/\{(\w+)\}/g, (_, key) => slots[key]));
}

function askAiAddressForText(text) {
  // encodeURIComponent leaves these punctuation marks literal, including the apostrophe in a service name.
  return ASK_AI_SEARCH + encodeURIComponent(text).replace(/[!'()*]/g, sign => '%' + sign.charCodeAt(0).toString(16).toUpperCase());
}

export function askAiAddress(place, subject, word, cap = ASK_AI_MAX_LENGTH) {
  if (!ASK_AI_ENABLED) return null;
  if (!Object.hasOwn(ASK_AI_NAMES, place)) throw new Error('Unknown follow-up search place ' + place);
  const joinedAnswers = (answers = []) => answers.map(answer => cleanAskAiText(answer).replace(/\.$/, '')).join(' and ');
  const slots = {
    service: cleanAskAiText(subject.service), subHeading: cleanAskAiText(subject.subHeading),
    items: (subject.items ?? []).map(cleanAskAiText).filter(Boolean).join(', '),
    state: cleanAskAiText(subject.state).toLowerCase(), situation: cleanAskAiText(subject.situation),
    ask: cleanAskAiText(subject.ask), answer: joinedAnswers(subject.answer), pick: joinedAnswers(subject.pick),
  };
  const template = askAiWord(word, place);
  const tail = askAiWord(word, 'tail');
  const address = () => askAiAddressForText(fillAskAiText(template, slots) + ' ' + tail);
  let href = address();
  if (href.length <= cap) return href;
  if (slots.items) {
    slots.items = '';
    href = address();
  }
  if (href.length <= cap) return href;
  const sentences = [...ASK_AI_SENTENCES.segment(slots.situation)];
  while (sentences.length) {
    sentences.pop();
    slots.situation = sentences.map(({ segment }) => segment).join('').trim();
    href = address();
    if (href.length <= cap) return href;
  }
  throw new Error('Follow-up search for ' + place + ' question cannot fit the address length cap');
}

export function askAiName(place, subject, word) {
  const template = askAiWord(word, ASK_AI_NAMES[place]);
  return fillAskAiText(template, subject) + ' ' + word('common.newTab');
}
