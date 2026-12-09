// Reads the site's converted quiz areas, card links and text sources for the static page and its parts.
import { openSourceFiles } from '../../../../scripts/repository/source-files.mjs';
import { join } from 'node:path';
import { SOURCE_ROOT, APP } from '../../../cloudballoon/build/paths.mjs';
import { CONFIG, REVIEW } from '../../../cloudballoon/build/config.mjs';
import { QUIZ_RULES } from '../../../cloudballoon/build/quiz-rules.mjs';

const read = name => JSON.parse(openSourceFiles(SOURCE_ROOT).read(join(APP, 'data', name + '.json'), 'utf8'));
const catalogue = read('catalogue');
const { twoAnswersEnabled } = QUIZ_RULES;
const rightCount = question => question.choices.filter(choice => choice.is_right).length;
export const ABOUT_CREDITS = read('about');
const areaFiles = catalogue.areas.map(id => read('areas/' + id));
const eligibleAreas = twoAnswersEnabled ? areaFiles : areaFiles.map(area => ({
  ...area, questions: area.questions.filter(question => rightCount(question) === 1),
}));
export const GROUPS = Object.fromEntries(catalogue.groups.map(({ id, ...group }) => [id, group]));
const areas = eligibleAreas.map(({ id, name, field, questions }) => ({ id, name, field, ids: questions.map(q => q.id) }));
export const AREA_NAMES = Object.fromEntries(areas.map(({ id, name, field }) => [id, { name, field }]));
const parts = Object.fromEntries(eligibleAreas.map(area => [area.id, area]));
export const partIds = catalogue.quizzes.filter(row => row.id !== 'all').map(row => row.id);
const offeredAreas = partIds.filter(id => parts[id].questions.length > 0);
const offered = new Set(offeredAreas.length > 1 ? ['all', ...offeredAreas] : offeredAreas);
export const pool = { areas, parts, rows: catalogue.quizzes.map(row => row.id).filter(id => offered.has(id)) };
export const SERVICES = Object.fromEntries(read('cards/services').map(({ key, ...service }) => [key, service]));
export const unlistedFields = areas.filter(area => !pool.rows.includes(area.id));
export const labels = catalogue.labels;
export const QUIZZES = catalogue.quizzes.filter(row => offered.has(row.id)).map(row => {
  if (row.id === 'all') return row;
  const area = areas.find(area => area.id === row.id);
  return { ...area, ...row };
});
const rows = QUIZZES.filter(row => row.id !== 'all');
if (!rows.length) throw new Error('No Cloud Balloon area has eligible questions');
export const QUIZ = rows.find(row => row.id === CONFIG.quiz) ?? rows[0];
const REVIEW_IDS = {
  sentence: "aws-verified-access-application-requests",
  sentencepair: "amazon-ecr/constraint-1#setting",
  facts: "amazon-efs/elastic:maximum-read-throughput-regional-general-purpose#type-figure",
  statements: "amazon-fsx/lustre:designed-for#type-figure",
  evidence: "amazon-efs-shared-nfs-service",
  "paired-evidence": "aws-batch/purpose-3#component-to-job",
  "paired-services": "amazon-opensearch-service/use-2#compose",
  sources: "aws-verified-access-application-requests"
};
const convertedQuestions = new Map(areaFiles.flatMap(({ questions }) => questions).map(question => [question.id, question]));
const playableQuestions = new Map(offeredAreas.flatMap(id => parts[id].questions).map(question => [question.id, question]));
export const reviewCases = {};
for (const [state, id] of Object.entries(REVIEW_IDS)) {
  const question = convertedQuestions.get(id);
  if (!question) throw new Error('No review question for ' + state + ': ' + id);
  if (playableQuestions.has(id)) reviewCases[state] = { id, area: question.area };
}
const choiceLength = question => Math.max(...question.choices.map(choice => choice.text.length));
const stemLength = question => [question.situation, question.ask].filter(Boolean).join(' ').length;
for (const [state, required, size] of [
  ['longest-single', 1, choiceLength], ['longest-pair', 2, choiceLength],
  ['longest-single-stem', 1, stemLength], ['longstem', 2, stemLength],
]) {
  const candidates = [...playableQuestions.values()].filter(question => rightCount(question) === required);
  if (!candidates.length) continue;
  const question = candidates.reduce((longest, current) => size(current) > size(longest) ? current : longest);
  reviewCases[state] = { id: question.id, area: question.area };
}
const homePool = pool.parts[QUIZ.id].questions;
const reviewPair = [...homePool, ...playableQuestions.values()].find(question => rightCount(question) === 2);
if (reviewPair) {
  reviewCases.picktwo = { id: reviewPair.id, area: reviewPair.area };
}
const byKind = [...new Set(homePool.map(q => q.kind))].map(kind => homePool.find(q => q.kind === kind));
const pair = homePool.find(question => rightCount(question) === 2);
export const QUESTIONS = [...new Set([...byKind, ...(pair ? [pair] : []), ...homePool])].slice(0, REVIEW.length);
