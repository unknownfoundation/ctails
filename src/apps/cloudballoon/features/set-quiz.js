  // Setup owns the visit's length preference and the currently requested area parts.
  const set = $(D_SET);
  const go = $('[data-do="start"]', set);
  const loadLine = $('.set-load', set);
  const tryAgain = $('[data-do="retry-load"]', set);
  const loader = window.FamilyParts.start({ base: 'parts/' });
  const decoded = new Map();
  const REVIEW_LOADING_AREAS = 3;
  let request = 0, retrySet;
  const idsFor = id => id === 'all' ? catalogue.rows.filter(area => area !== 'all') : [id];
  let capacity = 0;
  const poolSizeFor = button => idsFor(button.dataset.area).reduce((size, id) => size + catalogue.areas[id].length, 0);
  const timeLabel = seconds => say('setup.minutes', { n: seconds / SECONDS_PER_MINUTE });
  function renderRadios(name, options) {
    return options.map(({ value, label, checked, disabled }) =>
      '<label class="len-choice btn btn-quiet"' + (disabled ? ' aria-disabled="true"' : '') + '><input type="radio" name="' + name + '" value="' + value + '"' +
      (checked ? ' checked' : '') + (disabled ? ' disabled' : '') + '><span>' +
      escapeHtml(label) + (disabled ? '<span class="vh">, ' + escapeHtml(say('setup.lengthShort')) + '</span>' : '') + '</span></label>').join('');
  }
  function drawSet(total, offer) {
    const choices = $(LENGTH_CHOICES, set);
    const short = total < RULES.length[0];
    choices.closest('fieldset').hidden = short;
    choices.innerHTML = short ? '' : renderRadios('len', RULES.length.map(size => ({
      value: size, label: size, checked: size === offer.length && size <= total, disabled: size > total,
    })));
    $(TIME_CHOICES, set).innerHTML = renderRadios('time', RULES.time.choices.map(seconds => ({
      value: seconds, label: timeLabel(seconds), checked: seconds * MS_PER_SECOND === offer.durationMs, disabled: false,
    })));
  }
  $(LENGTH_CHOICES, set).addEventListener('change', event => {
    preference.select(capacity, Number(event.target.value));
  });
  $(TIME_CHOICES, set).addEventListener('change', event => {
    preference.selectTime(Number(event.target.value));
  });
  function loading(state, { n, m, catalogueFailed = false } = {}) {
    const status = $('span[role="status"]', loadLine);
    const statusKey = {
      loading: m > 1 ? 'setup.loadingAll' : 'setup.loading',
      failed: catalogueFailed ? 'setup.failedCatalogue' : 'setup.failed',
    }[state];
    tryAgain.hidden = state !== 'failed';
    go.disabled = state !== 'ready';
    go.hidden = state === 'failed';
    if (statusKey) put(status, statusKey, { n, m });
    else {
      status.textContent = '';
      status.removeAttribute('data-label');
      status.removeAttribute('data-label-fill');
    }
  }
  async function readArea(id, retry) {
    if (decoded.has(id)) return decoded.get(id);
    const result = await (retry ? loader.retry(id) : loader.load(id));
    if (result.state !== 'ready') throw new Error(result.reason);
    const part = await readGzipJson(result.content);
    checkQuizArea(part,id);
    decoded.set(id, part);
    return part;
  }
  function selectSetRow(button) {
    row = button;
    set.dataset.area = row.dataset.area;
    copyQuizName($('.set-name',set),$('.qz-name',row));
    $(QZ_ICONS, set).innerHTML = $(QZ_ICONS, row).innerHTML;
  }
  async function openSet(button, { retry = false, onReady, preview, poolSize = null } = {}) {
    selectSetRow(button);
    capacity = poolSize ?? poolSizeFor(button);
    retrySet = () => openSet(button, { retry: true, onReady, poolSize });
    const ticket = ++request;
    const ids = idsFor(row.dataset.area);
    activeParts = [];
    drawSet(capacity, preference.open(capacity));
    if (dialog !== set) openDialog('d-set', row);
    const isCurrent = () => dialog === set && ticket === request;
    let done = 0;
    loading(ids.every(id => decoded.has(id)) ? 'ready' : 'loading', { n: done, m: ids.length });
    if (preview) { loading(preview, { n: Math.min(REVIEW_LOADING_AREAS, ids.length), m: ids.length }); return; }
    try {
      const parts = await loadAreas({ ids, current: isCurrent, load: async id => {
        const part = await readArea(id, retry);
        if (isCurrent() && ++done < ids.length) loading('loading', { n: done, m: ids.length });
        return part;
      } });
      if (!parts || !isCurrent()) return;
      activeParts = parts;
      servicesInPlay = Object.assign({}, ...parts.map(part => part.services));
      loading('ready');
    } catch (error) {
      if (isCurrent()) { console.error(error); loading('failed'); }
      return;
    }
    if (onReady) onReady();
  }
  function begin(requestedLength) {
    const offer = preference.open(capacity);
    const length = requestedLength ?? offer.length;
    if (!activeParts.length || !length) return;
    random = seeded(crypto.getRandomValues(new Uint32Array(1))[0]);
    const areaOrder = idsFor(row.dataset.area);
    const histories = Object.fromEntries(areaOrder.map(id => [id, historyManager.answered(id)]));
    const previous = requestedLength === undefined ? [] : sitting.questions.map(question => question.id);
    const draw = drawQuestions({ areas: activeParts, scope: row.dataset.area, length, histories, previous, areaOrder, random });
    if (draw.areasRestarted.length) put($('.restart-say'), 'question.allAnswered');
    if (dialog) closeDialog(false);
    reviewClock = false;
    pendingSignals.length = 0;
    $(SIGNAL_LOG).replaceChildren();
    const transition = start({ ...draw, sittingId: ++sittingNumber, scope: row.dataset.area, rules: RULES,
      signalAt, seconds: offer.durationMs / MS_PER_SECOND, at: performance.now(), visible: clockAvailable() });
    document.title = say('site.quizTitle', { quiz: row.dataset.name, site: say('site.name') });
    consume(transition);
  }
  rows.forEach(button => button.addEventListener('click', event => {
    if (event.detail && String(getSelection()).length && button.contains(getSelection().anchorNode)) return;
    if (catalogue) openSet(button);
    else if (dialog !== set) openDialog('d-set', button);
  }));
  go.addEventListener('click', () => begin());
  tryAgain.addEventListener('click', () => retrySet());
