// A letter tile keeps an area identifiable when the catalogue supplies no service art.
import { E } from '../../../apps/cloudballoon/build/html.mjs';
import { L, T, say } from '../../build/locales.mjs';
import { fillMarkup, labelAttributes } from '../marked-words.mjs';
import { QUIZZES, unlistedFields } from '../../../apps/cloudballoon/build/content.mjs';
import { drawing } from '../../build/drawings.mjs';
import { serviceIcon } from '../service-icon.mjs';
import { mastheadLarge } from '../masthead.mjs';

// the quiz of all areas: no set of its own, it draws from every area's
const ALL_AREAS = 'all';
const isAll = (z) => z.id === ALL_AREAS;
const nameOf = (z) => (isAll(z) ? say('areas.all') : z.name);
const letterTile = (name) => `<span class="svc-icon letter-tile">${drawing('letter-tile', { letter: E(name.trim()[0].toUpperCase()) })}</span>`;
const icons = (z) => `<span class="qz-icons" aria-hidden="true">${(z.icons || []).map(serviceIcon).join('') || letterTile(nameOf(z))}</span>`;
const quizName = (z) => (isAll(z) ? L('areas.all', {}, 'span', ' class="qz-name"') : `<span class="qz-name" data-field="${E(z.field)}">${E(z.name)}</span>`);
// the questions a quiz of the row can ask: an area's own, and every listed area's for the quiz of all areas
const askableCount = (z) => (isAll(z) ? QUIZZES.filter((row) => !isAll(row)).reduce((total, area) => total + area.ids.length, 0) : z.ids.length);
const questionCount = (z) => {
  const n = askableCount(z);
  return L('home.questionCount', { n }, 'span', ' class="qz-count" data-label-fill="' + E(JSON.stringify({ n })) + '"');
};
const quizRow = (z) => `<li><button type="button" class="pr pr-row qz" data-area="${z.id}" data-name="${E(nameOf(z))}" aria-haspopup="dialog" disabled><span class="pr-face">${icons(z)}<span class="qz-text">${quizName(z)}${questionCount(z)}</span></span></button></li>`;

function noQuestions() {
  const names = unlistedFields.map(area => `<span data-field="${E(area.field)}">${E(area.name)}</span>`);
  const next = T('home.listNext'), last = T('home.listLast');
  const areas = names.reduce((first, name, index) =>
    fillMarkup(index === names.length - 1 ? last : next, { first, next: name }));
  const fill = { areas: { disjunction: unlistedFields.map(area => area.field) } };
  return '<p class="qz-none"' + labelAttributes('home.noQuestions', fill, E) + '>' +
    fillMarkup(T('home.noQuestions'), { areas }) + '</p>';
}

const home = () => `    <section class="screen home" id="home" aria-labelledby="home-h">
      <div class="card c-card panel">
        ${mastheadLarge()}
        <ul class="quizzes">
          ${QUIZZES.map(quizRow).join('\n          ')}
        </ul>
        ${unlistedFields.length ? noQuestions() : ''}
      </div>
    </section>`;

export { home };
