// Cloud Balloon's quiz settings for the templates and the page script.
import { openSourceFiles } from '../../../scripts/repository/source-files.mjs';
import { join } from 'node:path';
import { SOURCE_ROOT, APP } from './paths.mjs';
import { warn } from '../../apps/cloudballoon/build/problems.mjs';

// every key the rules file may hold (config.md says what each holds); a key not here is a problem of the build
const KEYS = ['climb', 'length', 'signals', 'time', 'twoAnswersEnabled'];
const SECONDS_PER_MINUTE = 60;

// a rule is read, never changed: a template that writes into one fails at once
const frozen = (v) => {
  if (v && typeof v === 'object') { Object.values(v).forEach(frozen); Object.freeze(v); }
  return v;
};
const QUIZ_RULES = frozen(JSON.parse(openSourceFiles(SOURCE_ROOT).read(join(APP, 'config', 'rules', 'quiz.json'), 'utf8')));
for (const k of Object.keys(QUIZ_RULES)) if (!KEYS.includes(k)) warn(`config/rules/quiz.json holds "${k}", which no rule names`);
if (typeof QUIZ_RULES.twoAnswersEnabled !== 'boolean') throw new Error('config/rules/quiz.json: twoAnswersEnabled must be true or false');
const lengths = QUIZ_RULES.length;
if (!Array.isArray(lengths) || !lengths.length || !lengths.every((size, index) =>
  Number.isSafeInteger(size) && size > (lengths[index - 1] ?? 0))) {
  throw new Error('config/rules/quiz.json: length must list positive integers in ascending order');
}

const RULES = QUIZ_RULES;

// a new visit starts on a time the setup offers, so a rules file whose start is not among the choices cannot be built
function requireOfferedStartTime(time) {
  if (!time.choices.includes(time.chosen)) {
    throw new Error('config/rules/quiz.json: time.chosen must be one of time.choices');
  }
}
requireOfferedStartTime(QUIZ_RULES.time);

// setup words each choice in minutes, so a choice that is not a whole number of them would be worded wrongly
function requireWholeMinuteChoices(time) {
  if (!time.choices.every(seconds => Number.isSafeInteger(seconds / SECONDS_PER_MINUTE) && seconds > 0)) {
    throw new Error('config/rules/quiz.json: time.choices must be whole minutes');
  }
}
requireWholeMinuteChoices(QUIZ_RULES.time);

export { QUIZ_RULES, RULES, requireOfferedStartTime, requireWholeMinuteChoices };
