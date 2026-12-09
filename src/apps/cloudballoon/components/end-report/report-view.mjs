// Builds missed-answer entries from the engine's draw and its latest results.
import { evidence } from '../../lib/evidence.mjs';
import { answerLinks, explanationMark, questionField, questionSource } from '../question/question-view.mjs';
import { fillMarkup, labelAttributes } from '../../../../cloudballoon/views/marked-words.mjs';

// the marks that end a sentence a choice is written as
const SENTENCE_END = /[.!?]$/;

export function reportView({ result, questions, services, say, word = say, escape, render }) {
  const missed = result.missed.map(miss => {
    const q = questions.find(question => question.id === miss.id);
    const text = (path, value) => '<span' + questionField(q, path, escape) + '>' + escape(value) + '</span>';
    const info = evidence(q, miss.pickedIds);
    const shown = new Set(info.choices.filter(c => miss.pickedIds.includes(c.id) && c.statement?.text).map(c => c.statement.pointer));
    const sources = (index, explanation) => answerLinks({ question: q, index, explanation, services, word, render, escape });
    const explanation = (index, kind, body, tag = 'div') => '<' + tag + explanationMark(index, kind, escape) +
      '>' + body + sources(index, kind) + '</' + tag + '>';
    const differences = new Set();
    // A difference already expressed by a correct answer would repeat the same line.
    const answerLines = new Set(q.choices.filter(choice => choice.is_right).flatMap(choice => [choice.statement?.text, choice.text]).filter(Boolean));
    const picks = miss.pickedIds.map(id => {
      const index = info.choices.findIndex(c => c.id === id);
      const choice = info.choices[index], path = 'choices[' + index + ']';
      const choiceText = text(path + '.text', choice.text);
      const choiceField = questionSource(q, path + '.text');
      const statement = choice.statement?.text;
      const isRight = q.choices[index].is_right;
      const addsStatement = !isRight && statement && statement !== choice.text;
      // a pick that already ends its sentence is followed by the statement as a sentence of its own, never by a colon
      const withStatement = SENTENCE_END.test(choice.text) ? 'pick.sentenceWithStatement' : 'pick.withStatement';
      const pick = addsStatement ? '<p class="mi-pick"' + labelAttributes(withStatement, choiceField && {
        choice: { field: choiceField }, statement: { field: questionSource(q, path + '.statement.text') },
      }, escape) + '>' + fillMarkup(escape(say(withStatement)), {
        choice: choiceText, statement: text(path + '.statement.text', statement),
      }) + '</p>' : '<p class="mi-pick">' + choiceText + '</p>';
      const shownPick = !isRight && statement ? explanation(index, 'statement', pick) : pick;
      if (!choice.difference?.text || shown.has(choice.difference.pointer) || differences.has(choice.difference.text) || answerLines.has(choice.difference.text)) return shownPick;
      differences.add(choice.difference.text);
      return shownPick + explanation(index, 'difference',
        '<p class="mi-pick">' + text(path + '.difference.text', choice.difference.text) + '</p>');
    }).join('');
    const correct = q.choices.flatMap((choice, index) => {
      if (!choice.is_right) return [];
      const path = 'choices[' + index + ']';
      const name = text(path + '.text', choice.text);
      const statement = choice.statement?.text;
      if (!statement) return ['<li>' + name + '</li>'];
      const body = name + (statement === choice.text ? '' : '<p>' + text(path + '.statement.text', statement) + '</p>');
      return [explanation(index, 'statement', body, 'li')];
    });
    const timed = result.timed.includes(q.id);
    return '<li class="is-missed' + (timed ? ' is-time' : '') + '" data-question="' + escape(q.id) + '"><details><summary class="mi-stem">' +
      [q.situation && text('situation', q.situation), q.ask && text('ask', q.ask)].filter(Boolean).join(' ') + '</summary>' + (timed ? '<p class="mi-time" data-label="end.noAnswer">' + escape(say('end.noAnswer')) + '</p>' : picks) +
      '<ul class="mi-correct">' +
      correct.join('') + '</ul></details></li>';
  }).join('');
  return { missed };
}
