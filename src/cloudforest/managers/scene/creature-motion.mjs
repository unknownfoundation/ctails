// A creature finishes its gesture before accepting another press.
import { $, $$, table } from '../../board-page.mjs';
import { CRITTER } from '../table/dom-hooks.mjs';
import { soundOn, play } from '../table/sound-cues.mjs';

let showTableSpeech;

export function connectCreatureMotion({showTableSpeech: showTableSpeechInput}) {
  showTableSpeech = showTableSpeechInput;
}

  export function poke(creature) {
    if (creature.classList.contains('act')) return false;
    creature.classList.add('act');
    const drawing = $(creature.classList.contains('c-hedgehog') ? '.h-ball' : '.c-body', creature);
    const movement = drawing.getAnimations().find(animation => animation instanceof CSSAnimation);
    const finish = () => creature.classList.remove('act');
    if (movement) movement.finished.then(finish, finish);
    else finish();
    return true;
  }
  export function bindCreatures() {
    $$(CRITTER, table).forEach((creature) => {
      creature.addEventListener('click', () => {
        if (!poke(creature)) return;
        if (creature.classList.contains('c-owl')) showTableSpeech();
        else if (soundOn) play('critter');
      });
    });
  }

