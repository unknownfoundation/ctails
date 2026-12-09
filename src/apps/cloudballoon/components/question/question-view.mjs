// Formats checked question records for both the static reading and the current sitting.
import { renderWebSearch } from '../../../../shared/views/sources/web-search-link.mjs';
import { fillMarkup, labelAttributes } from '../../../../cloudballoon/views/marked-words.mjs';

// A choice carries the role of the native control it stands for, so a reader of the screen hears one pick or two.
const RADIO_ROLE = 'radio', CHECK_BOX_ROLE = 'checkbox';

export function cardKey(card) {
  return card.service == null ? 'terms/' + card.area + '/' + card.term : card.area + '/' + card.service;
}

export function questionSource(question, path, field = question.field) {
  return field && field + '.' + path;
}

export function questionField(question, path, escape, field) {
  const source = questionSource(question, path, field);
  return source ? ' data-field="' + escape(source) + '"' : '';
}

export function questionView({ question, order, services, say, field, escape, renderFace, staticReading = false, render, verdict = null }) {
  const ref = path => questionField(question, path, escape, field);
  const text = (path, value) => '<span' + ref(path) + '>' + escape(value) + '</span>';
  const required = question.choices.filter(choice => choice.is_right).length;
  const positions = new Map(question.choices.map((choice, index) => [choice.id, index]));
  const role = required > 1 ? CHECK_BOX_ROLE : RADIO_ROLE;
  const sources = verdict === null ? null :
    verdictAnswerLinks({ question, order, verdict, services, word: say, render, escape });
  function choiceRow(id) {
    const index = positions.get(id);
    const choice = question.choices[index];
    const path = 'choices[' + index + ']';
    const sentence = question.choice_kind === 'sentence';
    const statement = choice.statement?.text;
    const explanation = staticReading && (statement || choice.facts.length) ?
      '<div class="choice-explanation"' + explanationMark(index, 'statement', escape) + '>' +
      factLines({ question, index, say, escape, field }) +
      (!statement || statement === choice.text ? '' : '<p class="choice-say"' + ref(path + '.statement.text') + '>' + escape(statement) + '</p>') +
      answerLinks({ question, index, services, word: say, render, escape }) + '</div>' :
      sources ? verdictChoiceEvidence({ question, index, say, escape, links: sources.get(index) }) : '';
    return '<li role="none"><button type="button" class="choice' + (sentence ? ' is-sentence' : '') +
      '" role="' + role + '" aria-checked="false" data-choice="' + escape(id) + '" data-state="rest"' + (staticReading ? ' disabled' : '') +
      '>' + renderFace({
        text: text(path + '.text', choice.text),
      }) + '</button>' + explanation + '</li>';
  }
  return { stem: [question.situation && text('situation', question.situation), question.ask && text('ask', question.ask)].filter(Boolean).join(' '),
    choices: order.map(choiceRow).join(''), groupRole: required > 1 ? 'group' : 'radiogroup',
    pickCount: required > 1 ? '<span' + labelAttributes('question.pickCount', { n: required }, escape) + '>' +
      escape(say('question.pickCount', { n: required })) + '</span>' : '' };
}

// Each value of a choice that is a type of one service, with the name of its attribute before it, in the locale's order.
// It stands in the verdict, as the reason this type was or was not the one; before the answer a choice is its name alone.
export function factLines({ question, index, say, escape, field }) {
  const path = 'choices[' + index + '].facts[';
  return question.choices[index].facts.map((fact, at) => {
    const part = (name, value) => {
      const source = questionSource(question, path + at + '].' + name, field);
      return { source, html: '<span' + (source ? ' data-field="' + escape(source) + '"' : '') + '>' + escape(value) + '</span>' };
    };
    const label = part('label', fact.label), value = part('text', fact.text);
    const fill = label.source && { label: { field: label.source }, value: { field: value.source } };
    return '<p class="choice-fact"' + labelAttributes('question.factLine', fill, escape) + '>' +
      fillMarkup(escape(say('question.factLine')), { label: label.html, value: value.html }) + '</p>';
  }).join('');
}

export function explanationMark(index, explanation, escape) {
  const path = 'choices[' + index + '].' + explanation;
  return ' data-explanation="' + escape(path) + '"';
}

// Cite each choice’s own line and list shared destinations only once.
export function answerLinks({ question, index, explanation = 'statement', services, word, render, escape, webSearch, namedCards }) {
  const { card, awsPage } = linkSources({ question, index, explanation, services, namedCard: namedCards });
  const offered = new Set(question.choices.flatMap((other, at) => other.is_right && at !== index && other.statement?.pointer ?
    Object.values(linkSources({ question, index: at, explanation: 'statement', services })).filter(Boolean).map(source => source.address) : []));
  const repeated = !question.choices[index].is_right;
  return render({ cards: !card || repeated && offered.has(card.address) ? [] : [card],
    awsPage: repeated && offered.has(awsPage?.address) ? undefined : awsPage,
    webSearch, namedCards, compact: Boolean(webSearch), word, escape });
}

function verdictReasonField(choice) {
  return choice.statement?.text === choice.text && choice.difference?.text ? 'difference' : 'statement';
}

export function verdictAnswerLinks({ question, order, verdict: { outcome, pickedIds }, services, word, render, escape }) {
  const positions = new Map(question.choices.map((choice, index) => [choice.id, index]));
  const indexes = order.map(id => positions.get(id));
  const answers = indexes.filter(index => question.choices[index].is_right);
  const picks = pickedIds.map(id => question.choices[positions.get(id)]);
  const subject = { type: 'answer', mode: 'pick', moment: outcome, situation: question.situation, ask: question.ask, answer: answers.map(index => question.choices[index].text),
    pick: picks.map(choice => choice.text) };
  const citedAnswers = answers.filter(index => question.choices[index].statement?.pointer);
  const nameAnswerCards = new Set(citedAnswers.map(index =>
    linkSources({ question, index, explanation: 'statement', services }).card?.address).filter(Boolean)).size > 1;
  return new Map(indexes.flatMap(index => {
    const choice = question.choices[index];
    const explanation = verdictReasonField(choice);
    if (!choice[explanation]?.pointer) return [];
    const namedCards = nameAnswerCards && choice.is_right;
    const { card, awsPage } = linkSources({ question, index, explanation, services, namedCard: namedCards });
    const webSearch = index === citedAnswers.at(-1) ? renderWebSearch({ subject, word, escape }) : undefined;
    return [[index, render({ cards: card ? [card] : [], awsPage,
      webSearch, namedCards, compact: Boolean(webSearch) && !namedCards, word, escape })]];
  }));
}

function verdictChoiceEvidence({ question, index, say, escape, links }) {
  const facts = factLines({ question, index, say, escape });
  const choice = question.choices[index];
  const explanation = verdictReasonField(choice);
  const statement = choice[explanation]?.text;
  if (!facts && !statement) return '';
  const reason = statement ? '<p class="choice-say"' +
    questionField(question, 'choices[' + index + '].' + explanation + '.text', escape) + '>' + escape(statement) + '</p>' : '';
  return '<div class="choice-explanation"' + explanationMark(index, explanation, escape) + '>' + facts + reason +
    (links ? '<div class="choice-sources">' + links + '</div>' : '') + '</div>';
}

export function linkSources({ question, index, explanation, services, namedCard = false }) {
  const choice = question.choices[index];
  if (!choice) throw new Error(question.id + ': missing choice at ' + index);
  const cited = choice[explanation];
  const pointer = cited?.pointer;
  const position = question.thread.findIndex(line => line.pointer === pointer);
  if (position < 0) throw new Error(question.id + ': missing evidence pointer ' + pointer);
  const line = question.thread[position];
  const key = cardKey(line.card);
  const record = services[key];
  if (!record || line.card.service != null && !record.href) throw new Error(question.id + ': no registered card ' + key);

  const deciding = question.thread.filter(entry => question.rests_on.includes(entry.pointer));
  const candidates = line.pages;
  const uses = address => deciding.filter(entry => entry.pages.includes(address)).length;
  const address = [...new Set(candidates)].sort().reduce((preferred, candidate) =>
    preferred === undefined || uses(candidate) > uses(preferred) ? candidate : preferred, undefined);
  const pageIndex = line.pages.indexOf(address);
  const name = namedCard ? record.reportName ?? record.name : record.name;
  const ref = namedCard ? record.reportField ?? record.field : record.field;
  const card = record.href ? { address: record.href, name, ref, standsOn: record.field, nameRef: ref } : undefined;
  const awsPage = address === undefined ? undefined : {
    address,
    name: explanation === 'difference' ? choice.difference.text : choice.text,
    nameRef: questionSource(question, 'choices[' + index + '].' + (explanation === 'difference' ? 'difference.text' : 'text')),
    standsOn: questionSource(question, 'thread[' + position + '].pages[' + pageIndex + ']'),
  };
  return { card, awsPage };
}
