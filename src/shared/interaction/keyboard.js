  // Native controls keep their own keys. A page can supply the current layer or action as its state changes.
  const keyActions = new Map();
  const keyObservers = [];
  const keyFocusObservers = [];
  let closePageLayer, pageMainAction;
  function onKey(action, run) { keyActions.set(action, run); }
  function observeKeyboardInput(run) { keyObservers.push(run); }
  function onKeyboardFocus(run) { keyFocusObservers.push(run); }
  function onFamilyLayer(close) { closePageLayer = close; }
  function onFamilyMainAction(find) { pageMainAction = find; }

  function findTopKeyWindow() {
    return document.activeElement?.closest('dialog:modal') ?? [...document.querySelectorAll('dialog:modal')].at(-1);
  }

  function findFamilyMainAction(scope) {
    return [...scope.querySelectorAll('[data-family-main]')].find(control => control.checkVisibility({ visibilityProperty: true }));
  }

  const familyKeyActions = {
    closeTopLayer(event) {
      const dialog = findTopKeyWindow();
      if (dialog?.requestClose && dialog.contains(document.activeElement)) {
        event.preventDefault();
        dialog.requestClose();
      } else if (!dialog && closePageLayer?.()) {
        event.preventDefault();
      }
    },
    pressMainAction(event) {
      if (event.repeat || event.shiftKey ||
          event.target.closest?.('input,textarea,select,[contenteditable],a[href],button,summary')) return;
      const dialog = findTopKeyWindow();
      // A modal owns Space even when its main action is temporarily unavailable.
      const action = dialog ? findFamilyMainAction(dialog) : pageMainAction?.();
      if (typeof action === 'function') {
        event.preventDefault();
        action();
        return;
      }
      if (!action || action.matches(':disabled, [aria-disabled="true"]') || !action.checkVisibility({ visibilityProperty: true })) return;
      event.preventDefault();
      action.click();
    },
  };

  document.addEventListener('keydown', event => {
    for (const observe of keyObservers) observe(event);
    if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Tab') for (const moveFocus of keyFocusObservers) moveFocus(event);
    if (event.defaultPrevented) return;
    const family = FAMILY_KEYBOARD.find(binding => binding.keys.includes(event.key));
    if (family) {
      familyKeyActions[family.action](event);
      return;
    }
    for (const binding of KEYBOARD) {
      if (binding.keys.includes(event.key)) keyActions.get(binding.action)?.(event);
    }
  });
