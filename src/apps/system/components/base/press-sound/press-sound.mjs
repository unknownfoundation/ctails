// The two press sounds: the card's tick and the soft press, the one switch that keeps them, the scripts that make
// them, the sheet of sounds; and the three levels every sound of the family keeps.
import { renderWord } from '../../../build/locales.mjs';
import { preparePressFacts } from '../../../build/sounds.mjs';
import { renderSubsection } from '../../sheet/sections/sections.mjs';

// The editorial reference is part of the built System page. The pseudo-locale check resolves it to the storage registry.
const SOUND_KEY_REFERENCE = 'src/family/keys.json#keys[manager=the sound].key';
const SHEET = 'sounds.html';

function renderPressSoundSection() {
  const { pitch, length, band, levels, key } = preparePressFacts();
  const lead = renderWord('press.lead', { tick: `<b>${renderWord('press.tick')}</b>`, pitch, soft: `<b>${renderWord('press.soft')}</b>`, length, band,
    key: `<code data-editorial="${SOUND_KEY_REFERENCE}">${key}</code>`, family: `<code>${renderWord('technical.familyScript')}</code>`, own: `<code>${renderWord('technical.productScript')}</code>`, sheet: `<a class="sh-link" href="${SHEET}">${renderWord('press.sheet')}</a>` });
  return renderSubsection('b-sound', renderWord('press.heading'), lead, `<p>${renderWord('press.levels', levels)}</p>`);
}

export { renderPressSoundSection };
