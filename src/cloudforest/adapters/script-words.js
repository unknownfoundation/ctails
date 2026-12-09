  // ---------- words: every word this script writes is in the page, a template of #words as locales/ holds it ----------
  var WORDS = JSON.parse(d.getElementById('words').textContent);
  function readWord(el) {
    var k = el.dataset.label, f = el.dataset.form || 'one', w = WORDS[k] = WORDS[k] || {};
    if (w[f] === undefined) w[f] = el.textContent.trim();
  }
  $$(DATA_LABEL).forEach(readWord);
  function knowsWord(key) { return WORDS[key]?.one !== undefined; }
  function word(key, vars, count) {
    var w = WORDS[key];
    if (w?.one === undefined) throw new Error('Missing Forest locale key ' + key);
    var t = count !== undefined && Number(count) !== 1 ? w.many ?? w.one : w.one;
    return t.replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] !== undefined ? vars[k] : m; });
  }
  // Keep slot values (including DOM nodes and names containing braces) separate from the translation.
  function wordParts(key, slots, count) {
    return word(key, undefined, count).split(/(\{\w+\})/).filter(Boolean).flatMap(part => {
      if (!/^\{\w+\}$/.test(part)) return part;
      const slot = part.slice(1,-1);
      if (!Object.hasOwn(slots,slot)) throw new Error('Missing slot ' + slot + ' in ' + key);
      return slots[slot];
    });
  }
  function gameName(g) { return word('game.' + g); }
  var say;
  function tell(text) { if (say) { say.textContent = ''; say.textContent = text; } }

