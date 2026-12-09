  // The catalogue and answer histories stay available while area parts are unloaded.
  const STORAGE_EVENT = 'storage';
  let catalogue, preference, historyManager;
  const rows = $$('.qz');
  const findQuizRow = id => rows.find(button => button.dataset.area === id);
  const defaultRow = findQuizRow($(D_SET).dataset.area) || rows[0];
  let row = findQuizRow(params.get(PARAM.area)) || defaultRow;
  function initializeQuizVisit(loaded, requestedLength) {
    catalogue = loaded;
    preference = lengthPreference(RULES, requestedLength);
    historyManager = browserAnswers({ catalogue, origin: window, notice: showNotice, unavailable: showStorageUnavailable });
    $$('button[disabled]').forEach(button => { button.disabled = false; });
  }
  // A storage event can name a retired group whose answers belong to a different area.
  function refreshHistory() {
    historyManager?.refresh();
  }
  window.addEventListener(STORAGE_EVENT, refreshHistory);
