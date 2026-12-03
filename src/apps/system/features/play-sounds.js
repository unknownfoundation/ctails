  // The sheet of sounds: it holds no product's sound. It loads each product's own script and plays its sounds by name,
  // with that product's --snd-* lengths set on the page first (the scripts read them from the page at every play; the
  // products' lengths differ). Cloud Soup and Cloud Sunset share one script (the family's press): it is loaded once and
  // measured once. The page's #snd-data gives the scripts, how to measure (config/sounds.json) and the words written.
  //
  // Measured, not judged: when the page opens every sound is made once into a silent, offline context (the script,
  // loaded for that pass alone, is given it in place of the speaker), and from that sound itself come its drawing
  // (loudness along time) and its loudest tenth of a second. Then each script is loaded afresh for the speaker. Where a
  // browser has no offline context the tiles say "Not measured" and still play.
  (function () {
    var DATA = 'snd-data';
    var PLAY = '.snd-play';
    var ROW = '.snd-row';
    var DRAWING = '.snd-env path';
    var LEVEL = '[data-level]';
    var PLAYING = 'is-playing';
    var SOUND_STATE = 'data-sounds';
    var DB_PER_DECADE = 20;          // a level in dB: 20 log10 of the amplitude
    var DRAWING_W = 128, DRAWING_H = 32;   // the drawing's own units (its viewBox)
    var BAR_SHARE = 0.7;             // a bar's share of its column
    var MS_PER_SECOND = 1000;
    var WORD_SLOT = /\{(\w+)\}/g;    // a {slot} of a word the page carries

    var d = document, root = d.documentElement;
    var holder = d.getElementById(DATA);
    if (!holder) return;
    var data = JSON.parse(holder.textContent), M = data.measure, words = data.words;
    var Real = window.AudioContext || window.webkitAudioContext;
    var Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    var hasSpeaker = Boolean(Real || window.webkitAudioContext);
    var lengths = {};                // "key" → seconds, for the tile's lit time
    var playable = new Map();

    function $$(sel, el) { return Array.prototype.slice.call((el || d).querySelectorAll(sel)); }
    function say(word, vars) { return word.replace(WORD_SLOT, function (m, k) { return k in vars ? vars[k] : m; }); }
    function setTokens(p) { Object.keys(p.tokens).forEach(function (k) { root.style.setProperty(k, p.tokens[k]); }); }
    function load(src, loaded, failed) {
      var s = d.createElement('script');
      s.src = src; s.onload = loaded; s.onerror = failed;
      d.head.appendChild(s);
    }
    function soundApi(p) {
      var api = window[p.api];
      return typeof api?.[p.method || 'play'] === 'function' ? api : null;
    }
    function db(v) { return v > 0 ? DB_PER_DECADE * Math.log10(v) : -Infinity; }
    function minus(n) { return n.startsWith('-') ? say(words.negative, { value: n.slice(1) }) : n; }
    // the products in groups that share one script, in the page's order
    var scripts = [];
    data.products.forEach(function (p) {
      var g = scripts.filter(function (s) { return s.script === p.script; })[0];
      if (g) g.products.push(p); else scripts.push({ script: p.script, products: [p] });
    });

    // ---------- one sound's samples → its level, its length, its drawing ----------
    function read(x, from, to) {
      var i, first = -1, last = -1;
      for (i = from; i < to; i++) if (Math.abs(x[i]) > M.silence) { if (first < 0) first = i; last = i; }
      if (first < 0) return null;
      var win = Math.round(M.rate * M.window), hop = Math.round(M.rate * M.hop), loud = 0;
      for (i = first; i <= last; i += hop) {
        var sum = 0, end = Math.min(i + win, to);
        for (var j = i; j < end; j++) sum += x[j] * x[j];
        loud = Math.max(loud, Math.sqrt(sum / win));
      }
      var len = (last - first + 1) / M.rate, span = Math.max(M.span, len), per = span * M.rate / M.bars, bars = [];
      for (var c = 0; c < M.bars; c++) {
        var p = 0, a0 = first + Math.round(c * per), a1 = Math.min(first + Math.round((c + 1) * per), to);
        for (i = a0; i < a1; i++) p = Math.max(p, Math.abs(x[i]));
        bars.push(Math.max(0, Math.min(1, (db(p) - M.floor) / -M.floor)));
      }
      return { level: db(loud), len: len, bars: bars };
    }
    function show(key, m, silent) {
      var line = d.querySelector('[data-level="' + key + '"]');
      if (!line) return;
      if (!m) {
        if (silent) line.textContent = words.silent;
        return;
      }
      lengths[key] = m.len;
      line.textContent = say(words.level, { level: minus(m.level.toFixed(0)), length: m.len.toFixed(2) });
      var w = DRAWING_W / M.bars, path = '';
      m.bars.forEach(function (h, i) { if (h > 0) path += 'M' + (i * w).toFixed(2) + ' ' + DRAWING_H + 'v' + (-h * DRAWING_H).toFixed(2) + 'h' + (w * BAR_SHARE).toFixed(2) + 'V' + DRAWING_H + 'z'; });
      line.closest(ROW).querySelector(DRAWING).setAttribute('d', path);
    }
    function offline(count) {
      var c = new Off(1, M.rate * M.slot * count, M.rate), at = 0;
      Object.defineProperty(c, 'currentTime', { get: function () { return at; } });   // each sound is laid at its own slot
      c.resume = function () { return Promise.resolve(); };
      c.slot = function (i) { at = i * M.slot; };
      return c;
    }

    // ---------- a script's sounds, measured through the script itself ----------
    function measure(g, then) {
      var p = g.products[0];
      var ids = $$(PLAY + '[data-of="' + p.id + '"]').map(function (b) { return b.dataset.sound; });
      if (!Off || !ids.length) { then(); return; }
      var c = offline(ids.length);
      window.AudioContext = function () { return c; };
      load(g.script, function () {
        var api = soundApi(p);
        setTokens(p);
        if (api) ids.forEach(function (id, i) { c.slot(i); if (p.method) api[p.method](); else api.play(id); });
        window.AudioContext = Real;
        c.startRendering().then(function (buf) {
          var x = buf.getChannelData(0);
          ids.forEach(function (id, i) {
            var m = read(x, i * M.slot * M.rate, (i + 1) * M.slot * M.rate);
            g.products.forEach(function (q) { show(q.id + ':' + id, m, q.silent?.includes(id)); });
          });
          then();
        }, then);
      }, function () {
        window.AudioContext = Real;
        then();
      });
    }

    // ---------- the page ----------
    function lit(b, key) {
      var row = b.closest(ROW);
      row.classList.add(PLAYING);
      window.clearTimeout(row.t);
      row.t = window.setTimeout(function () { row.classList.remove(PLAYING); }, ((lengths[key] || M.unmeasured) + M.tap) * MS_PER_SECOND);
    }
    // A tile's press is taken at the window, before the page: the family's press script listens at the page for every
    // button and would add its own soft press to each tile's sound. A tile plays its one sound alone.
    window.addEventListener('click', function (e) {
      var b = e.target instanceof Element ? e.target.closest(PLAY) : null;
      if (!b) return;
      e.stopPropagation();
      var sound = playable.get(b.dataset.of);
      if (!sound || sound.api.isOn?.() === false) return;
      var { product: p, api } = sound;
      setTokens(p);
      if (p.method) api[p.method](); else api.play(b.dataset.sound);
      lit(b, p.id + ':' + b.dataset.sound);
    }, true);

    // measure each script in turn, then load each script afresh for the speaker
    var todo = scripts.slice();
    function liveProduct(p, api) {
      if (hasSpeaker && api) playable.set(p.id, { product: p, api });
      if (hasSpeaker && api && api.isOn?.() !== false) return;
      $$(PLAY + '[data-of="' + p.id + '"]').forEach(function (b) {
        b.disabled = !hasSpeaker || !api;
        var row = b.closest(ROW);
        row.querySelector(LEVEL).textContent = words.unavailable;
        if (b.disabled) row.querySelector(DRAWING).removeAttribute('d');
      });
    }
    function next() {
      var g = todo.shift();
      if (g) { measure(g, next); return; }
      var live = scripts.slice();
      (function one() {
        var group = live.shift();
        if (!group) {
          root.setAttribute(SOUND_STATE, playable.size === data.products.length ? 'ready' : playable.size ? 'partial' : 'failed');
          return;
        }
        // An offline API keeps its offline context. A load must provide its own fresh speaker API.
        group.products.forEach(function (p) { window[p.api] = undefined; });
        load(group.script, function () {
          group.products.forEach(function (p) { liveProduct(p, soundApi(p)); });
          one();
        }, function () {
          group.products.forEach(function (p) { liveProduct(p, null); });
          one();
        });
      })();
    }
    next();
  })();
