// Keep the envelope in the coordinates of its SVG viewBox.
const DRAWING_WIDTH = 128;
const DRAWING_HEIGHT = 32;
const BAR_SHARE = 0.7;

export function buildSoundEnvelope(bars, barCount) {
  const columnWidth = DRAWING_WIDTH / barCount;
  let path = '';
  bars.forEach((height, index) => {
    if (height > 0) path += 'M' + (index * columnWidth).toFixed(2) + ' ' + DRAWING_HEIGHT + 'v' +
      (-height * DRAWING_HEIGHT).toFixed(2) + 'h' + (columnWidth * BAR_SHARE).toFixed(2) + 'V' + DRAWING_HEIGHT + 'z';
  });
  return path;
}
