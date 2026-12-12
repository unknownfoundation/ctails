  // Setup owns the visit's length preference and the currently requested area parts.
  const set = $(D_SET);
  const startButton = $('[data-do="start"]', set);
  const loadLine = $('.set-load', set);
  const REVIEW_LOADING_AREAS = 3;
  let requestNumber = 0;
  const getAreaIds = id => id === 'all' ? catalogue.rows.filter(area => area !== 'all') : [id];
  let capacity = 0;
  const poolSizeFor = button => countAvailableQuestions(button.dataset.area, catalogue.rows, id => catalogue.areas[id]);
  const formatDuration = seconds => say('setup.minutes', { n: seconds / SECONDS_PER_MINUTE });
  function drawSet(total, offer) {
    const choices = $(LENGTH_CHOICES, set);
    const isShort = !canSelectQuizLength(RULES.length[0], total, RULES);
    choices.closest('fieldset').hidden = isShort;
    choices.innerHTML = isShort ? '' : renderRadios('len', RULES.length.map(size => ({
      value: size, label: size, checked: size === offer.length && canSelectQuizLength(size, total, RULES), disabled: !canSelectQuizLength(size, total, RULES),
    })));
    $(TIME_CHOICES, set).innerHTML = renderRadios('time', RULES.time.choices.map(seconds => ({
      value: seconds, label: formatDuration(seconds), checked: seconds * MS_PER_SECOND === offer.durationMs, disabled: false,
    })));
  }
  $(LENGTH_CHOICES, set).addEventListener('change', event => {
    preference.select(capacity, Number(event.target.value));
  });
  $(TIME_CHOICES, set).addEventListener('change', event => {
    preference.selectTime(Number(event.target.value));
  });
  function showLoadState(state, { n, m } = {}) {
    const status = $('span[role="status"]', loadLine);
    const statusKey = state === 'loading' ? (m > 1 ? 'setup.loadingAll' : 'setup.loading') : null;
    startButton.disabled = state !== 'ready';
    if (statusKey) put(status, statusKey, { n, m });
    else {
      status.textContent = '';
      status.removeAttribute('data-label');
      status.removeAttribute('data-label-fill');
    }
  }
  function selectSetRow(button) {
    row = button;
    set.dataset.area = row.dataset.area;
    copyQuizName($('.set-name',set),$('.qz-name',row));
    $(QUIZ_ICONS, set).innerHTML = $(QUIZ_ICONS, row).innerHTML;
  }
  async function openSet(button, { retry = false, onReady, preview, poolSize = null } = {}) {
    selectSetRow(button);
    capacity = poolSize ?? poolSizeFor(button);
    if (!retry) pageNotices.withdraw(openSet);
    const ticket = ++requestNumber;
    const ids = getAreaIds(row.dataset.area);
    activeParts = [];
    drawSet(capacity, preference.open(capacity));
    if (dialog !== set) openDialog('d-set', row);
    const isCurrent = () => dialog === set && ticket === requestNumber;
    let loadedCount = 0;
    showLoadState('loading', { n: loadedCount, m: ids.length });
    const retryLoad = () => openSet(button, { retry: true, onReady, poolSize });
    if (preview) {
      showLoadState(preview, { n: Math.min(REVIEW_LOADING_AREAS, ids.length), m: ids.length });
      if (preview === 'failed') showQuestionLoadFailure(openSet, retryLoad);
      return;
    }
    try {
      const parts = await loadAreas({ ids, current: isCurrent, load: async id => {
        const part = await readArea(id, retry);
        if (isCurrent() && ++loadedCount < ids.length) showLoadState('loading', { n: loadedCount, m: ids.length });
        return part;
      } });
      if (!parts || !isCurrent()) return;
      activeParts = parts;
      servicesInPlay = Object.assign({}, ...parts.map(part => part.services));
      showLoadState('ready');
    } catch (error) {
      if (isCurrent()) {
        showLoadState('failed');
        if (retry) throw error;
        console.error(error);
        showQuestionLoadFailure(openSet, retryLoad);
      }
      return;
    }
    if (onReady) onReady();
  }
  rows.forEach(button => { button.addEventListener('click', event => {
    if (event.detail && String(getSelection()).length && button.contains(getSelection().anchorNode)) return;
    if (catalogue) openSet(button);
    else if (dialog !== set) {
      selectSetRow(button);
      openDialog('d-set', button);
      showLoadState('failed');
      showQuestionLoadFailure(startVisit, () => startVisit({ retry: true }));
    }
  }); });
  startButton.addEventListener('click', () => begin());
  function showQuestionLoadFailure(owner, retry) {
    pageNotices.show({ owner, words: say('notice.questions'), label: 'notice.questions', retry });
  }
