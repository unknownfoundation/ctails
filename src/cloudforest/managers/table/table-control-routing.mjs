// A covered table accepts presses only on the active window or cover and the table controls.
import { playing, reviewing } from './table-opening.mjs';
import { main, table, $ } from '../../board-page.mjs';
import { confirmEndGame, openRulesFromTable } from './pause.mjs';
import { RULES_OPEN, PAUSE_RULES, CRITTER, PAUSE_ART, LEAVE_DIALOG, PAUSE_CONTROLS, END_GAME, PAUSE_END, QUESTION_PANEL, DRAW_CARD, HAND_TOGGLE, CHOICE_ITEM, PICK, HAND_CARD_ITEM, FLASH_PLACES, SUITS_BUTTON } from './dom-hooks.mjs';
import { showGameProblem } from '../../adapters/parts.mjs';
import { sendPlay, resumePlaying } from './table-session-actions.mjs';
import { ABANDON } from '../../engine/table.mjs';
import { restartFromConfirmation } from './table-leaving.mjs';
import { rememberTableFocus, focusQuiet } from './focus.mjs';
import { motionBusy } from '../scene/table-motion.mjs';
import { tableScene } from './table-painting.mjs';
import { toggleWaitingHand } from '../scene/seats.mjs';
import { pressTableCard } from './question-window.mjs';
import { pressBoardControl } from './deferred-board-views.mjs';

  export function routeTablePress(event) {
      if (!playing?.table || playing.table.endReason || main.dataset.screen !== 'play') return;
      const isPlainPress=event.button===0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
      const home = event.target.closest('.fam-forest');
      if (home && isPlainPress) {
        event.preventDefault();
        return confirmEndGame();
      }
      const rules = event.target.closest('#'+RULES_OPEN+','+PAUSE_RULES);
      if (rules && !reviewing && isPlainPress) {
        event.preventDefault();
        openRulesFromTable(rules.href).catch(showGameProblem);
        return;
      }
      if (event.target.closest('#page-notices') || !event.target.closest('#table,#question-window')) return;
      const control = event.target.closest('button,a,.choice-item');
      if (!control || control.closest(CRITTER) || control.closest(PAUSE_ART)) return;
      if (control.matches('a') && !control.closest(LEAVE_DIALOG)) return;
      event.stopImmediatePropagation();
      event.preventDefault();
      if (control.closest(LEAVE_DIALOG)) {
        if (control.matches('.btn-leave')) return sendPlay(ABANDON);
        if (control.matches('[data-go="replay"]')) return restartFromConfirmation(control).catch(showGameProblem);
      }
      if (control.matches(PAUSE_CONTROLS)) {
        if (table.dataset.cover) return resumePlaying();
        rememberTableFocus(control,event);
        return sendPlay('pause');
      }
      if (control.id === END_GAME) return confirmEndGame();
      if (control.matches(PAUSE_END)) return sendPlay(ABANDON);
      if (table.dataset.cover || motionBusy && !control.closest(QUESTION_PANEL)) return;
      if (control.id === DRAW_CARD) {
        const draw = tableScene.controls.find(({action})=>action.type==='draw')?.action;
        if (draw) return sendPlay(draw.type,{seat:draw.seat});
        return;
      }
      if (control.matches(HAND_TOGGLE)) return toggleWaitingHand(control);
      if (control.matches(CHOICE_ITEM) && String(window.getSelection())) return;
      const button = control.matches(CHOICE_ITEM) ? $('button',control) : control;
      if (control.matches(CHOICE_ITEM)) focusQuiet(button);
      if (button.matches(PICK)) {
        const row=button.closest(HAND_CARD_ITEM) ?? button.closest(FLASH_PLACES);
        if (row) {
          const action=tableScene.controls.find(control=>control.target===row.dataset.card)?.action;
          return pressTableCard(button,event,row,action);
        }
      }
      if (button.dataset.move) return pressBoardControl(button);
      if (button.matches(SUITS_BUTTON)) return sendPlay('nameSuit',{suit:button.dataset.suit});
  }

