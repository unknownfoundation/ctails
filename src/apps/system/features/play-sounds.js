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
    var WORD_SLOT = /\{(\w+)\}/g;    // a {slot} of a word the page carries

    var rootElement = document.documentElement;
    var dataElement = document.getElementById(DATA);
    if (!dataElement) return;
    var soundPage = JSON.parse(dataElement.textContent), measurement = soundPage.measure, words = soundPage.words;
    var SpeakerContext = window.AudioContext || window.webkitAudioContext;
    var OfflineContext = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    var hasSpeaker = Boolean(SpeakerContext || window.webkitAudioContext);
    var timing = createSoundTiming(measurement);
    var playable = new Map();

    function queryAllSoundElements(selector, element) { return Array.prototype.slice.call((element || document).querySelectorAll(selector)); }
    function renderSoundWord(word, fields) { return word.replace(WORD_SLOT, function (match, key) { return key in fields ? fields[key] : match; }); }
    function applySoundTokens(product) { Object.keys(product.tokens).forEach(function (key) { rootElement.style.setProperty(key, product.tokens[key]); }); }
    function loadSoundScript(source, loaded, failed) {
      var script = document.createElement('script');
      script.src = source; script.onload = loaded; script.onerror = failed;
      document.head.appendChild(script);
    }
    function readSoundApi(product) {
      var api = window[product.api];
      return typeof api?.[product.method || 'play'] === 'function' ? api : null;
    }
    function formatSignedSoundLevel(level) { return level.startsWith('-') ? renderSoundWord(words.negative, { value: level.slice(1) }) : level; }
    // the products in groups that share one script, in the page's order
    var scriptGroups = [];
    soundPage.products.forEach(function (product) {
      var group = scriptGroups.filter(function (candidate) { return candidate.script === product.script; })[0];
      if (group) group.products.push(product); else scriptGroups.push({ script: product.script, products: [product] });
    });

    // ---------- one sound's samples → its level, its length, its drawing ----------
    function renderMeasurementLine(line, measured, isSilent) {
      if (!measured) {
        if (isSilent) line.textContent = words.silent;
        return;
      }
      line.textContent = renderSoundWord(words.level, { level: formatSignedSoundLevel(measured.level.toFixed(0)), length: measured.durationSeconds.toFixed(2) });
      line.closest(ROW).querySelector(DRAWING).setAttribute('d', buildSoundEnvelope(measured.bars, measurement.bars));
    }

    function presentMeasurement(key, measured, isSilent) {
      const line = document.querySelector('[data-level="' + key + '"]');
      if (!line) return;
      if (measured) timing.remember(key, measured.durationSeconds);
      renderMeasurementLine(line, measured, isSilent);
    }

    function measureGroup(group, then) {
      const product = group.products[0];
      const ids = queryAllSoundElements(PLAY + '[data-of="' + product.id + '"]').map(button => button.dataset.sound);
      if (!OfflineContext || !ids.length) { then(); return; }
      measureOfflineSounds({ OfflineContext, SpeakerContext, measurement, script: group.script, product, ids,
        loadSoundScript, readSoundApi, applySoundTokens, then,
        reportSamples(samples) {
          ids.forEach((id, index) => {
            const measured = measureSamples(samples, index * measurement.slot * measurement.rate,
              (index + 1) * measurement.slot * measurement.rate, measurement);
            group.products.forEach(member => presentMeasurement(member.id + ':' + id, measured, member.silent?.includes(id)));
          });
        },
      });
    }

    // The view draws the lit state; the sound key owns its timing.
    function lightTile(button, key) {
      const row = button.closest(ROW);
      timing.light(key, () => row.classList.add(PLAYING), () => row.classList.remove(PLAYING));
    }
    // A tile's press is taken at the window, before the page: the family's press script listens at the page for every
    // button and would add its own soft press to each tile's sound. A tile plays its one sound alone.
    window.addEventListener('click', function (event) {
      var button = event.target instanceof Element ? event.target.closest(PLAY) : null;
      if (!button) return;
      event.stopPropagation();
      var sound = playable.get(button.dataset.of);
      if (!sound || sound.api.isOn?.() === false) return;
      var { product, api } = sound;
      applySoundTokens(product);
      if (product.method) api[product.method](); else api.play(button.dataset.sound);
      lightTile(button, product.id + ':' + button.dataset.sound);
    }, true);

    // measure each script in turn, then load each script afresh for the speaker
    var pendingMeasurements = scriptGroups.slice();
    function registerPlayableProduct(product, api) {
      if (hasSpeaker && api) playable.set(product.id, { product, api });
      if (hasSpeaker && api && api.isOn?.() !== false) return;
      queryAllSoundElements(PLAY + '[data-of="' + product.id + '"]').forEach(function (button) {
        button.disabled = !hasSpeaker || !api;
        var row = button.closest(ROW);
        row.querySelector(LEVEL).textContent = words.unavailable;
        if (button.disabled) row.querySelector(DRAWING).removeAttribute('d');
      });
    }
    function measureNextSoundGroup() {
      const group = pendingMeasurements.shift();
      if (group) { measureGroup(group, measureNextSoundGroup); return; }
      loadSpeakerGroups(scriptGroups, loadSoundScript, readSoundApi, registerPlayableProduct, () => {
        rootElement.setAttribute(SOUND_STATE, playable.size === soundPage.products.length ? 'ready' : playable.size ? 'partial' : 'failed');
      });
    }
    measureNextSoundGroup();
  })();
