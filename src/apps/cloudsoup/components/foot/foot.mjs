// The foot: the family's one design (scripts/build/foot.mjs) in Cloud Soup's dress, the last thing of the main column,
// across its width and centred on its axis (the side column is the window's height and sticks, so a foot under both
// could never stand at the window's foot); on a short page it stands there. A bowl of soup, then one row: the family's
// The shared disclosure and maker link use Cloud Soup’s own styling.
import { foot as familyFoot, sceneOf } from '../../../../../scripts/build/foot.mjs';
import { ABOUT, T, used } from '../../build/locales.mjs';
import { outMark } from '../../build/links.mjs';
import { drawing } from '../../build/drawings.mjs';

const foot = (at, buildStamp) => familyFoot({ ...buildStamp,
  page: at, ABOUT, used, scene: sceneOf(drawing('foot-scene')), newTab: T('common.newTab'), attrs: ' id="foot"', mark: outMark(),
  aboutClass: ' about-open', aboutAttrs: ' hidden aria-haspopup="dialog" aria-controls="about"',
});

export { foot };
