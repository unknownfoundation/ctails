// The table shell and the shared controls that surround a live game.
import { T } from '../../../build/locales.mjs';
import { drawing, use } from '../../../build/drawings.mjs';
import { CONFIG } from '../../../build/config.mjs';
import { SEATS } from '../../../build/content.mjs';
import { mastheadSmall } from '../../shared/masthead/masthead.mjs';
import { rulesFile } from '../../shared/rules/rules.mjs';
import seats from '../seat/seat.mjs';
import pile, { suitChoice } from '../pile/pile.mjs';
import announcer from '../../shared/announcer/announcer.mjs';
import questions from '../question/question.mjs';
import pause, { endGameIcon } from '../pause/pause.mjs';
import creatures, { tableOwl } from '../creatures/creatures.mjs';

const g = CONFIG.firstGame;

export const shell = () => `<main id="main" data-screen="setup" data-seats="${SEATS.length}">
<div class="opening-table" role="status">${mastheadSmall()}</div>
<section class="table" id="table" data-state="choose" data-signal="0" data-verdict="" data-cover="" data-seats="${SEATS.length}" ></section>\n`;

const head = () => `  ${drawing('stump')}
  <div class="turn-light" aria-hidden="true"></div>
  <div class="action-lights" aria-hidden="true"></div>
  <svg class="table-shade" aria-hidden="true">
    <mask id="table-light-mask">
      <rect width="100%" height="100%" fill="white"/>
      <ellipse class="shade-lantern" fill="black"/>
      <ellipse class="shade-hand" fill="black"/>
      <g class="shade-actions"></g>
    </mask>
    <rect class="shade-ground" width="100%" height="100%" mask="url(#table-light-mask)"/>
  </svg>
  <div class="dark" aria-hidden="true"></div>

  ${drawing('grove-left')}
  ${drawing('grove-right')}

  <header class="title">
    ${mastheadSmall()}
    <h1 id="h1" tabindex="-1" data-label="game.${g}">${T('game.' + g)}</h1>
    <p class="clock"><span class="game-clock"><span class="vh" data-label="clock.elapsed">${T('clock.elapsed')}</span><time class="game-elapsed"></time></span><span class="decks-left" hidden><span class="decks-portrait" aria-hidden="true"><span class="cb"></span><span class="decks-count"></span></span><span class="vh decks-words"></span></span><span class="c-fig" hidden></span></p>
  </header>
  <div class="table-owl">
    <div class="table-speech">
      <p class="owl-line" aria-hidden="true"></p>
      <p class="owl-prompt" role="status"></p>
    </div>
    ${tableOwl()}
  </div>
  <div class="tools">
    <button class="btn tool wood" type="button" id="pause"><span>${use('i-pause', 'ic-pause')}${use('i-play', 'ic-play')}<span class="tool-word w-pause" data-label="tool.pause">${T('tool.pause')}</span><span class="tool-word w-play" data-label="act.resume">${T('act.resume')}</span></span></button>
    <a class="btn tool wood" id="rules-open" href="${rulesFile(g)}"><span>${use('i-rules')}<span class="tool-word" data-label="tool.rules">${T('tool.rules')}</span></span></a>
    <button class="btn tool wood" type="button" id="over" aria-haspopup="dialog"><span>${endGameIcon()}<span class="tool-word" data-label="tool.end">${T('tool.end')}</span></span></button>
  </div>

`;

export const questionPart = questions;
export function tablePart() {
  return { board: head() + `<div class="centre">${pile()}</div>` + seats() + suitChoice() + announcer(),
    cover: pause() + creatures() };
}
