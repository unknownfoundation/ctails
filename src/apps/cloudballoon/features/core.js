  // ---------- the core: what the other parts use (the address, the page's elements, the words and the rules the page carries, the tokens read as ms) ----------
  // the hooks more than one part of the script queries: the script is one bundle, and its core holds what the parts share
  const LENGTH_CHOICES = '.len-choices:not(.time-choices)';
  const TIME_CHOICES = '.time-choices';
  const NOTICE = '.notice';
  const SIGNAL_LOG = '.signal-log';
  const STEM = '.stem';
  const TIMER = '.timer';
  const D_SET = '#d-set';
  const ANSWER = '.answer';
  const CHOICES = '.choices';
  const CHOICE = '.choice';
  const CONFIRM_TWO = '.confirm-two';
  const CONFIRM_WORD = '.confirm-two > span';
  const FAM = '.fam';
  const NEXT = '.next';
  const NEXT_WORD = '.next > span';
  const QZ_ICONS = '.qz-icons';
  const A_HREF = 'a[href]';
  const NO_SCRIPT = 'noscript';
  const params = REVIEW_QUERY;
  const frozen = params.get(PARAM.state);
  // the page exactly as a visitor with scripts off sees it, opened by address for review
  if (frozen === NO_SCRIPT) { document.documentElement.className = 'no-js'; return; }

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const world = $('.world');
  const qs = $$('.question');
  const end = $('#end');
  const sound = window.BalloonSound || { play() {}, set() {}, isOn: () => false };

  // the words the script writes (#script-words: each key with its word, a string or { one, many }) and the quiz's
  // rules (#rules, config/rules/quiz.json as the build wrote it)
  const WORDS = JSON.parse($('#script-words').textContent);
  const RULES = JSON.parse($('#rules').textContent);
  const say = (key, v = {}) => {
    const e = WORDS[key]; if (e === undefined) throw new Error('Missing quiz word ' + key);
    const s = typeof e === 'string' ? e : e.many && v.n !== undefined && Number(v.n) !== 1 ? e.many : e.one;
    return s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
  };
  const put = (el, key, v) => { if (!el) return; el.textContent = say(key, v); el.dataset.label = key; };
  const css = getComputedStyle(document.documentElement);
  const ms = (name) => { const t = css.getPropertyValue(name).trim(); return t.endsWith('ms') ? parseFloat(t) : parseFloat(t) * MS_PER_SECOND; };

  function isCatalogueRecord(value) {
    return value && typeof value === 'object' && !Array.isArray(value);
  }
  async function readCatalogue(rowIds) {
    const { areaIds, fingerprint, rows, reviewCases, review } = JSON.parse($('#catalogue').textContent);
    const areas = await readGzipJson(areaIds);
    if (typeof fingerprint!=='string' || !fingerprint || !isCatalogueRecord(areas) || !Object.values(areas).every(ids =>
      Array.isArray(ids) && ids.every(id => typeof id === 'string' && id) && new Set(ids).size === ids.length) ||
      !Array.isArray(rows) || rows.length !== rowIds.length || !rows.every((id, index) =>
        id === rowIds[index] && (id === 'all' || Object.hasOwn(areas, id) && areas[id].length)) ||
      !Number.isInteger(review?.length) || review.length <= 0 || !Array.isArray(review.misses) ||
      !review.misses.every(Number.isInteger) || !isCatalogueRecord(reviewCases) ||
      !Object.values(reviewCases).every(example => Object.hasOwn(areas, example?.area) && areas[example.area].includes(example.id)) ||
      (reviewCases.four && (!areas[reviewCases.four.area].includes(reviewCases.four.extraFrom) ||
        typeof reviewCases.four.extraChoice !== 'string'))) throw new Error('Invalid quiz catalogue');
    return { areas, fingerprint, rows, reviewCases, review };
  }

  function readGzipJson(text) {
    const bytes = Uint8Array.from(atob(text), c => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).json();
  }
