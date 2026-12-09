// Measure the samples actually rendered in one isolated slot.
const DB_PER_DECADE = 20;
function amplitudeDecibels(amplitude) {
  return amplitude > 0 ? DB_PER_DECADE * Math.log10(amplitude) : -Infinity;
}

export function measureSamples(samples, firstSlotSample, afterLastSlotSample, measurement) {
  var sampleIndex, first = -1, last = -1;
  for (sampleIndex = firstSlotSample; sampleIndex < afterLastSlotSample; sampleIndex++) if (Math.abs(samples[sampleIndex]) > measurement.silence) { if (first < 0) first = sampleIndex; last = sampleIndex; }
  if (first < 0) return null;
  var windowSamples = Math.round(measurement.rate * measurement.window), hopSamples = Math.round(measurement.rate * measurement.hop), peakRms = 0;
  for (sampleIndex = first; sampleIndex <= last; sampleIndex += hopSamples) {
    var sumSquares = 0, end = Math.min(sampleIndex + windowSamples, afterLastSlotSample);
    for (var windowSampleIndex = sampleIndex; windowSampleIndex < end; windowSampleIndex++) sumSquares += samples[windowSampleIndex] * samples[windowSampleIndex];
    peakRms = Math.max(peakRms, Math.sqrt(sumSquares / windowSamples));
  }
  var durationSeconds = (last - first + 1) / measurement.rate, span = Math.max(measurement.span, durationSeconds), samplesPerBar = span * measurement.rate / measurement.bars, bars = [];
  for (var barIndex = 0; barIndex < measurement.bars; barIndex++) {
    var peakAmplitude = 0, firstBarSample = first + Math.round(barIndex * samplesPerBar), afterLastBarSample = Math.min(first + Math.round((barIndex + 1) * samplesPerBar), afterLastSlotSample);
    for (sampleIndex = firstBarSample; sampleIndex < afterLastBarSample; sampleIndex++) peakAmplitude = Math.max(peakAmplitude, Math.abs(samples[sampleIndex]));
    bars.push(Math.max(0, Math.min(1, (amplitudeDecibels(peakAmplitude) - measurement.floor) / -measurement.floor)));
  }
  return { level: amplitudeDecibels(peakRms), durationSeconds, bars: bars };
}
