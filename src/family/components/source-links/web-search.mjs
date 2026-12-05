// One encoded web search from the visible facts of an answer, section or entry.
import { WEB_SEARCH_ENABLED, WEB_SEARCH_MAX_LENGTH, WEB_SEARCH_URL_PREFIX } from './web-search-config.mjs';

const WEB_SEARCH_SENTENCES = new Intl.Segmenter('en', { granularity: 'sentence' });

function cleanWebSearchText(text) {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

function webSearchWord(word, key) {
  const text = word('search.webSearch.' + key);
  if (typeof text !== 'string' || !text.trim()) throw new Error('Missing Search the web word or rule ' + key);
  return text;
}

function webSearchField(value, name) {
  const text = cleanWebSearchText(value);
  if (!text) throw new Error('Empty Search the web field ' + name);
  return text;
}

function fillWebSearchText(template, slots) {
  return cleanWebSearchText(template.replace(/\{(\w+)\}/g, (_, key) => {
    if (!Object.hasOwn(slots, key)) throw new Error('Unknown Search the web slot ' + key);
    return slots[key];
  }));
}

// A right pick is the answer itself, so the ask names a pick only when it missed.
function answerSlots(subject, word) {
  const { mode, moment, answer, pick = [] } = subject;
  const count = ['empty', 'single', 'pair'][answer.length];
  const rule = webSearchWord(word, 'answer._rules.' + mode + '.' + count + '.' + moment);
  if (rule === 'omitLink') return null;
  const hasPick = mode === 'pick' && moment !== 'late';
  if (pick.length !== (hasPick ? answer.length : 0)) throw new Error('Search the web pick count does not match the verdict');
  const picked = hasPick && moment === 'wrong';
  const join = (choices, name) => choices.map(choice => webSearchField(cleanWebSearchText(choice).replace(/\.$/, ''), name)).join(' and ');
  const ask = webSearchField(subject.ask, 'ask');
  const situation = cleanWebSearchText(subject.situation);
  const service = cleanWebSearchText(subject.service);
  const prefix = service && !`${situation} ${ask}`.toLowerCase().includes(service.toLowerCase()) ? service + '.' : '';
  return { rule, prefix, situation, ask, answer: join(answer, 'answer'),
    picked: picked ? ' ' + fillWebSearchText(webSearchWord(word, 'answer.picked'), { pick: join(pick, 'pick') }) : '' };
}

function sectionSlots(subject, word) {
  const rule = webSearchWord(word, 'section._rules.' + subject.kind);
  if (rule === 'omitLink') return null;
  const subHeading = webSearchField(subject.subHeading, 'subHeading');
  const parent = cleanWebSearchText(subject.parent);
  const items = [...new Set((subject.items ?? []).map(cleanWebSearchText))]
    .filter(item => item && item !== subHeading && item !== parent);
  return { rule, service: webSearchField(subject.service, 'service'), subHeading,
    parent: parent ? ' (' + parent + ')' : '', items: items.length ? ' (' + items.join(', ') + ')' : '' };
}

function entrySlots(subject, word) {
  const { kind, moment, replacement } = subject;
  const rule = webSearchWord(word, 'entry._rules.' + kind + '.' + moment + '.' + replacement);
  const state = webSearchField(subject.state, 'state');
  const destination = cleanWebSearchText(subject.destination);
  if (!destination && replacement !== 'not-recorded') throw new Error('Empty Search the web field destination');
  if (destination && replacement === 'not-recorded') throw new Error('Unexpected Search the web destination');
  return { rule, service: webSearchField(subject.service, 'service'), state,
    destination: destination ? ' ' + destination : '' };
}

// encodeURIComponent leaves punctuation such as the apostrophe in a service name literal.
function encodeWebSearch(query) {
  return WEB_SEARCH_URL_PREFIX + encodeURIComponent(query).replace(/[!'()*]/g, sign => '%' + sign.charCodeAt(0).toString(16).toUpperCase());
}

export function buildWebSearch(subject, word, cap = WEB_SEARCH_MAX_LENGTH) {
  if (!WEB_SEARCH_ENABLED) return null;
  const { type } = subject;
  const bind = { answer: answerSlots, section: sectionSlots, entry: entrySlots };
  if (!Object.hasOwn(bind, type)) throw new Error('Unknown Search the web type ' + type);
  const slots = bind[type](subject, word);
  if (slots === null) return null;
  const template = webSearchWord(word, type + '.template');
  const phrase = webSearchWord(word, type + '.phrases.' + slots.rule);
  const render = () => {
    const context = [slots.prefix, slots.situation].filter(Boolean).join(' ');
    const query = fillWebSearchText(template, { ...slots, context, phrase });
    return { query, href: encodeWebSearch(query), type, phrase: slots.rule };
  };
  let link = render();
  if (link.href.length <= cap) return link;
  if (slots.items) {
    slots.items = '';
    link = render();
  }
  if (link.href.length <= cap) return link;
  const sentences = [...WEB_SEARCH_SENTENCES.segment(slots.situation ?? '')];
  while (sentences.length) {
    sentences.pop();
    slots.situation = sentences.map(({ segment }) => segment).join('').trim();
    link = render();
    if (link.href.length <= cap) return link;
  }
  throw new Error('Search the web ' + type + ' question cannot fit the address length cap');
}

export function webSearchName(type, subject, word) {
  const key = { answer: 'questionName', section: 'sectionName', entry: 'retirementName' }[type];
  return fillWebSearchText(webSearchWord(word, key), subject) + ' ' + word('common.newTab');
}
