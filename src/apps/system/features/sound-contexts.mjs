// Every offline pass owns one context; every speaker load obtains its own fresh API.
function createOfflineSoundContext(OfflineContext, measurement, count) {
  const context = new OfflineContext(1, measurement.rate * measurement.slot * count, measurement.rate);
  let currentTime = 0;
  Object.defineProperty(context, 'currentTime', { get: () => currentTime });
  context.resume = () => Promise.resolve();
  context.slot = index => { currentTime = index * measurement.slot; };
  return context;
}

export function measureOfflineSounds({ OfflineContext, SpeakerContext, measurement, script, product, ids,
  loadSoundScript, readSoundApi, applySoundTokens, reportSamples, then }) {
  const context = createOfflineSoundContext(OfflineContext, measurement, ids.length);
  window.AudioContext = function () { return context; };
  loadSoundScript(script, () => {
    const api = readSoundApi(product);
    applySoundTokens(product);
    if (api) ids.forEach((id, index) => { context.slot(index); if (product.method) api[product.method](); else api.play(id); });
    window.AudioContext = SpeakerContext;
    context.startRendering().then(buffer => {
      reportSamples(buffer.getChannelData(0));
      then();
    }, then);
  }, () => {
    window.AudioContext = SpeakerContext;
    then();
  });
}

export function loadSpeakerGroups(scripts, loadSoundScript, readSoundApi, onProduct, onReady) {
  const remaining = scripts.slice();
  function loadNextSpeakerGroup() {
    const group = remaining.shift();
    if (!group) { onReady(); return; }
    group.products.forEach(product => { window[product.api] = undefined; });
    loadSoundScript(group.script, () => {
      group.products.forEach(product => onProduct(product, readSoundApi(product)));
      loadNextSpeakerGroup();
    }, () => {
      group.products.forEach(product => onProduct(product, null));
      loadNextSpeakerGroup();
    });
  }
  loadNextSpeakerGroup();
}
