// One sound's tile on the sheet of sounds: the button that plays it, its drawing (its loudness along its time, drawn by
// features/play-sounds.js from the sound itself), when it plays, its name in the code and its measured level.
import { escapeHtmlValue } from '../../../build/html.mjs';
import { renderWord } from '../../../build/locales.mjs';
import { renderDrawing } from '../../../build/drawings.mjs';

const renderSoundTile = (product, sound) => `
    <li class="snd-row">
      <button class="btn btn-mark snd-play" type="button" data-of="${product.id}" data-sound="${escapeHtmlValue(sound.id)}"><span>${renderDrawing('play')}<b>${renderWord(sound.name, { n: sound.count }, sound.count)}</b></span></button>
      ${renderDrawing('envelope')}
      <p class="snd-when" data-editorial="sounds.json#products[id=${product.id}].sounds[id=${escapeHtmlValue(sound.id)}].when">${escapeHtmlValue(sound.when)}</p>
      <p class="snd-db"><code data-editorial="sounds.json#products[id=${product.id}].sounds[id=${escapeHtmlValue(sound.id)}].id">${escapeHtmlValue(sound.id)}</code> <span data-level="${product.id}:${escapeHtmlValue(sound.id)}">${renderWord('sounds.unmeasured')}</span></p>
    </li>`;

export { renderSoundTile };
