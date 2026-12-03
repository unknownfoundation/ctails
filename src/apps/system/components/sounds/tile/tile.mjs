// One sound's tile on the sheet of sounds: the button that plays it, its drawing (its loudness along its time, drawn by
// features/play-sounds.js from the sound itself), when it plays, its name in the code and its measured level.
import { E } from '../../../build/html.mjs';
import { T } from '../../../build/locales.mjs';
import { drawing } from '../../../build/drawings.mjs';

const tile = (p, s) => `
    <li class="snd-row">
      <button class="btn btn-mark snd-play" type="button" data-of="${p.id}" data-sound="${E(s.id)}"><span>${drawing('play')}<b>${T(s.name, { n: s.count }, s.count)}</b></span></button>
      ${drawing('envelope')}
      <p class="snd-when" data-editorial="sounds.json#products[id=${p.id}].sounds[id=${E(s.id)}].when">${E(s.when)}</p>
      <p class="snd-db"><code data-editorial="sounds.json#products[id=${p.id}].sounds[id=${E(s.id)}].id">${E(s.id)}</code> <span data-level="${p.id}:${E(s.id)}">${T('sounds.unmeasured')}</span></p>
    </li>`;

export { tile };
