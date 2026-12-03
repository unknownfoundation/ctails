// The two press sounds: the card's tick and the soft press, the one switch that keeps them, the scripts that make
// them, the sheet of sounds; and the three levels every sound of the family keeps.
import { familyPress, balloonSounds } from '../../../build/config.mjs';
import { T } from '../../../build/locales.mjs';
import { signed } from '../../../build/html.mjs';
import { FIGURES } from '../../../build/content.mjs';
import { switchKey } from '../../../build/sounds.mjs';
import { sub } from '../../sheet/sections/sections.mjs';

// The editorial reference is part of the built System page. The pseudo-locale check resolves it to the storage registry.
const SOUND_KEY_REFERENCE = 'src/family/keys.json#keys[manager=the sound].key';
const SHEET = 'sounds.html';

function pressPart() {
  const [soft] = familyPress.sounds.press;
  const [tick] = balloonSounds.sounds.choose;
  const levels = Object.fromEntries(Object.entries(FIGURES.levels).map(([key, value]) => [key, signed(value)]));
  const lead = T('press.lead', { tick: `<b>${T('press.tick')}</b>`, pitch: tick.pitch, soft: `<b>${T('press.soft')}</b>`, length: parseFloat(familyPress.lengths[soft.length]), band: soft.band,
    key: `<code data-editorial="${SOUND_KEY_REFERENCE}">${switchKey()}</code>`, family: `<code>${T('technical.familyScript')}</code>`, own: `<code>${T('technical.productScript')}</code>`, sheet: `<a class="sh-link" href="${SHEET}">${T('press.sheet')}</a>` });
  return sub('b-sound', T('press.heading'), lead, `<p>${T('press.levels', levels)}</p>`);
}

export { pressPart };
