  // The classic script shares selectors across quiz features.
  const LENGTH_CHOICES = '.len-choices:not(.time-choices)';
  const TIME_CHOICES = '.time-choices';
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
  const QUIZ_ICONS = '.qz-icons';
  const A_HREF = 'a[href]';
  const NO_SCRIPT = 'noscript';
  const params = REVIEW_QUERY;
  const frozen = params.get(PARAM.state);
  // the page exactly as a visitor with scripts off sees it, opened by address for review
  if (frozen === NO_SCRIPT) { document.documentElement.className = 'no-js'; return; }

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const world = $('.world');
  const qs = $$('.question');
  const end = $('#end');
  const sound = window.CTales?.balloonSound || { play() {}, set() {}, isOn: () => false };

  const WORDS = JSON.parse($('#script-words').textContent);
  const RULES = JSON.parse($('#rules').textContent);
  const say = (key, values = {}) => {
    const entry = WORDS[key]; if (entry === undefined) throw new Error('Missing quiz word ' + key);
    const word = typeof entry === 'string' ? entry : entry.many && values.n !== undefined && Number(values.n) !== 1 ? entry.many : entry.one;
    return word.replace(/\{(\w+)\}/g, (match, key) => (key in values ? values[key] : match));
  };
  const put = (el, key, values) => { if (!el) return; el.textContent = say(key, values); el.dataset.label = key; };
  const css = getComputedStyle(document.documentElement);
  const ms = (name) => { const duration = css.getPropertyValue(name).trim(); return duration.endsWith('ms') ? parseFloat(duration) : parseFloat(duration) * MS_PER_SECOND; };

  function readGzipJson(text) {
    const bytes = Uint8Array.from(atob(text), c => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).json();
  }
