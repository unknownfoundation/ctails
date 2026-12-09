// The setup dialog keeps the table choices and game choices in two steps.
import { E } from '../../../apps/cloudforest/build/html.mjs';
import { T, countMark, countWord } from '../../build/locales.mjs';
import { drawing, use } from '../../build/drawings.mjs';
import { PORTRAITS } from '../../build/paths.mjs';
import { CONFIG } from '../../build/config.mjs';
import { areaNames, forest, ruleBook } from '../../build/page-data.mjs';
import { ANIMALS, SEATS, player } from '../../build/content.mjs';
import { clockReading } from '../../build/figures.mjs';
import { RING, ANSWERS_ALOUD } from '../../../apps/cloudforest/consts/seats.mjs';

const areas = forest.parts.map(({id,cards}) => ({id,cards:cards.length}));
const suggestions = forest.names;
const PAGES = 2;
// "All areas", the choice the page opens with
const ALL_AREAS = 'all';
const PORTRAIT = 72;
const SEATS_CHOICE = CONFIG.seats;
const SEAT_PORTRAITS = ANIMALS.filter(animal=>animal!=='owl');

const portrait = (animal, cls) => `<img data-animal="${E(animal)}"${cls ? ` class="${cls}"` : ''} src="${PORTRAITS}${animal}.svg" alt="" width="${PORTRAIT}" height="${PORTRAIT}">`;
const checked = (on) => (on ? ' checked' : '');

// The chip shows the figure. Its spoken label also identifies the unit.
function badge(key, n) {
  const label = T(key, undefined, n).split(/(\{count\})/).filter(Boolean)
    .map(part => part === '{count}' ? n : `<span class="vh">${part}</span>`).join('');
  return `<span class="pr-face" ${countMark(key, n)}>${label}</span>`;
}

function seatOption(v) {
  const word = badge('setup.seatCount', Number(v));
  return `              <label class="set-choice pr"${v === '1' ? ' hidden' : ''}><input type="radio" name="seats" value="${v}"${checked(v === SEATS_CHOICE.chosen)}>${word}</label>`;
}

function playerRow(s, i) {
  const p = player(s.player), n = i + 1;
  const nameField = 'cloudforest/names.json#names[' + forest.nameSuggestions[i].sourceIndex + ']';
  return `              <li><button class="draw draw-animal" type="button" aria-expanded="false" aria-controls="portrait-choices">${portrait(p.animal)}${use('i-next', 'turn-mk')}<span class="vh" data-label="setup.drawAnimal" data-label-fill='{"name":{"field":"${nameField}"}}'>${T('setup.drawAnimal', { name: E(suggestions[i]) })}</span></button><span class="name-field"><label class="vh" for="pn-${n}" ${countMark('setup.nameLabel', n)}>${T('setup.nameLabel', {count:n})}</label><textarea rows="1" class="name-in" id="pn-${n}" placeholder="${E(suggestions[i])}" data-field-placeholder="${nameField}" maxlength="${forest.nameLimit}" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="next"></textarea><button class="draw-name" type="button">${use('i-next', 'name-mk')}<span class="vh nm-say" data-field="${nameField}">${E(suggestions[i])}</span><span class="vh" data-label="setup.drawName">${T('setup.drawName')}</span></button></span></li>`;
}

function way(value) {
  const key=value===ANSWERS_ALOUD?'setup.aloud':'common.choose';
  return `              <label class="set-choice pr"><input type="radio" name="answers" value="${value}"${checked(value === CONFIG.answers.chosen)}><span class="pr-face" data-label="${key}">${T(key)}</span></label>`;
}
const timer = (seconds,index,chosen) => {
  const label = clockReading(seconds,{setting:'cloudforest/config#shared.timer.choices[' + index + ']'});
  return `              <label class="set-choice pr"><input type="radio" name="timer" value="${seconds}"${checked(seconds === chosen)}><span class="pr-face">${label}</span></label>`;
};
const areaChip = (a) => `              <button class="chip" type="button" data-area="${a.id}" data-cards="${a.cards}" data-answered="0" aria-pressed="false"><span><span data-field="cloudsoup/index.json#areas[id=${a.id}].name">${E(areaNames[a.id])}</span></span></button>`;
const allChip = () => `              <button class="chip" type="button" data-area="${ALL_AREAS}" aria-pressed="true"><span><span data-label="areas.all">${T('areas.all')}</span></span></button>`;

export default (book = ruleBook) => {
  const answerTimer = book.shared.timer;
  const g = CONFIG.firstGame;
  return `<dialog class="family-sheet set" id="set" aria-labelledby="set-h" data-page="1" data-measure="min" data-game="${g}" data-seats="${SEATS_CHOICE.chosen}" data-names="${E(forest.names.join('|'))}" hidden>
  <header class="set-head sheet-head">
    ${use('gm-' + g, 'set-mark', 'focusable')}
    <div class="set-heading">
      <h2 id="set-h" tabindex="-1"><span class="set-kicker" data-label="set.title">${T('set.title')}</span> <span class="set-game" data-label="game.${g}">${T('game.' + g)}</span></h2>
      <p class="setup-owl" role="status"></p>
    </div>
    <p class="set-dots">${Array.from({ length: PAGES }, (x, i) => `<span class="dot" data-of="${i + 1}"></span>`).join('')}<span class="vh set-of">${countWord('set.page', 1)} ${countWord('set.of', PAGES)}</span></p>
  </header>
  <div class="set-pages">
    <div id="portrait-choices" class="portrait-choices" role="group" aria-label="${E(T('setup.portraits'))}" hidden>
      ${SEAT_PORTRAITS.map(animal=>`<button type="button" class="portrait-option" data-portrait="${E(animal)}"
        aria-label="${E(T('review.animals.'+animal))}" aria-pressed="false">${portrait(animal)}<span class="portrait-owner" aria-hidden="true"></span></button>`).join('')}
    </div>
    <div class="set-page" data-page-of="1" role="group" aria-labelledby="pg1-h">
      <h3 id="pg1-h" data-label="setup.stepTable">${T('setup.stepTable')}</h3>
      <div class="set-grid">
        <div class="set-col">
          <fieldset class="grp">
            <legend data-label="setup.seats">${T('setup.seats')}</legend>
            <div class="set-choices seats-row">
${SEATS_CHOICE.choices.map(seatOption).join('\n')}
            </div>
          </fieldset>
          <section class="grp" aria-labelledby="pl-head">
            <h4 id="pl-head" data-label="setup.players">${T('setup.players')}</h4>
            <ul class="players">
${SEATS.map(playerRow).join('\n')}
            </ul>
          </section>
        </div>
        <div class="ring" aria-hidden="true">
          ${drawing('small-stump')}
          ${SEATS.map((s, i) => portrait(player(s.player).animal, 'at-' + RING[i])).join('')}
        </div>
      </div>
    </div>
    <div class="set-page" data-page-of="2" role="group" aria-labelledby="pg2-h">
      <h3 id="pg2-h" data-label="setup.stepPlay">${T('setup.stepPlay')}</h3>
          <fieldset class="grp way">
            <legend data-label="setup.answers">${T('setup.answers')}</legend>
            <div class="set-choices row answer-ways">
${way('pick')}
${way(ANSWERS_ALOUD)}
            </div>
          </fieldset>
          <fieldset class="grp len">
            <legend data-label="setup.length">${T('setup.length')}</legend>
            <div class="set-choices row length-choices"></div>
          </fieldset>
          <fieldset class="grp answer-timer">
            <legend data-label="setup.timer">${T('setup.timer')}</legend>
            <div class="set-choices row">
${answerTimer.choices.map((seconds,index) => timer(seconds,index,answerTimer.chosen)).join('\n')}
            </div>
          </fieldset>
          <fieldset class="grp decks-choice" hidden>
            <legend data-label="setup.decks">${T('setup.decks')}</legend>
            <div class="set-choices row deck-choices"></div>
          </fieldset>
          <fieldset class="grp caption-setting">
            <legend data-label="setup.caption">${T('setup.caption')}</legend>
            <div class="set-choices row">
              <label class="set-choice pr"><input type="radio" name="captions" value="on"><span class="pr-face" data-label="setup.on">${T('setup.on')}</span></label>
              <label class="set-choice pr"><input type="radio" name="captions" value="off"><span class="pr-face" data-label="setup.off">${T('setup.off')}</span></label>
            </div>
          </fieldset>
          <section class="grp areas" aria-labelledby="ar-head">
            <h4 id="ar-head" data-label="areas.heading">${T('areas.heading')}</h4>
            <div class="chips area-chips" role="group" aria-labelledby="ar-head">
${allChip()}
${areas.map(areaChip).join('\n')}
            </div>
          </section>
    </div>
  </div>
  <footer class="set-foot family-sheet-actions family-sheet-foot family-sheet-actions-setup">
    <button class="btn btn-quiet set-back" type="button"><span data-label="common.back">${T('common.back')}</span></button>
    <button class="btn set-next" data-family-main type="button"><span data-label="setup.next">${T('setup.next')}</span></button>
    <p class="start-reason" role="status" hidden></p>
    <button class="btn set-start" data-family-main id="start" type="button" hidden disabled aria-disabled="true"><span data-label="setup.start">${T('setup.start')}</span></button>
  </footer>
</dialog>

`;
};
