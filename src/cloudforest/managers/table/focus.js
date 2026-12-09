  // ---------- focus: what a script focuses and a person cannot tab to takes tabindex -1 and draws no ring ----------
  function focusQuiet(el) {
    if (!el) return;
    if (!el.hasAttribute('tabindex') && !el.matches('a[href], button, summary, input')) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
    if (narrow.matches && el.matches('.hand .pick')) el.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function visiblePlayTarget(el) {
    return el && !el.closest('[inert]') && !el.matches(':disabled') && el.checkVisibility({visibilityProperty:true});
  }
  function focusPlay(el) {
    if (!el) return;
    focusQuiet(el);
    if (d.activeElement !== el) return;
    el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  }

  let tablePauseFocus = null;
  let pointerPauseFocus = null;
  function readTableFocus(opener) {
    const focused = d.activeElement;
    const card = focused?.closest?.(HAND_LI)?.dataset.card;
    if (card) return {card};
    if (focused?.dataset?.move) return {move:focused.dataset.move};
    return {control:focused?.closest?.('#table') ? focused : opener};
  }
  function recordPointerPause(event) {
    const opener = event.target.closest?.('#pause,#lamp,#'+END_GAME);
    pointerPauseFocus = opener && !table.dataset.cover ? {opener,focus:readTableFocus(opener)} : null;
  }
  function rememberTableFocus(opener,event) {
    if (questionWindow && !questionWindow.hidden) return;
    const pointer = event?.detail > 0 && pointerPauseFocus?.opener === opener;
    tablePauseFocus = pointer ? pointerPauseFocus.focus : readTableFocus(opener);
    pointerPauseFocus = null;
  }
  function restoreTableFocus() {
    const {control,card,move} = tablePauseFocus;
    tablePauseFocus = null;
    const remounted = $$(QUESTION_CONTROLS,table).find(button => visiblePlayTarget(button) &&
      (card ? button.closest(HAND_LI)?.dataset.card === card : move && button.dataset.move === move));
    const target = visiblePlayTarget(control) ? control : remounted;
    if (!target) return false;
    focusPlay(target);
    return d.activeElement === target;
  }
