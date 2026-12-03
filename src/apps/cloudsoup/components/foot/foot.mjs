// The foot: the family's one design (scripts/build/foot.mjs) in Cloud Soup's dress, the last thing of the main column,
// across its width and centred on its axis (the side column is the window's height and sticks, so a foot under both
// could never stand at the window's foot); on a short page it stands there. A bowl of soup, then one row: the family's
// three lines, the maker's name as words with this page's leaving mark, the link to the terms, and "About this page"
// as Cloud Soup's quiet button. The terms link is addressed from the page the foot stands on.
import { foot as familyFoot, sceneOf } from '../../../../../scripts/build/foot.mjs';
import { ABOUT, L, T, used } from '../../build/locales.mjs';
import { outMark } from '../../build/links.mjs';
import { drawing } from '../../build/drawings.mjs';
import { TERMS_PAGE, addressFrom } from '../../build/paths.mjs';
import { TERMS_WORD } from '../../consts/views.mjs';

const foot = (at, buildStamp) => familyFoot({ ...buildStamp,
  page: at, ABOUT, used, scene: sceneOf(drawing('foot-scene')), newTab: T('common.newTab'), attrs: ' id="foot"', mark: outMark(),
  aboutClass: ' about-open', aboutAttrs: ' hidden aria-haspopup="dialog" aria-controls="about"',
  links: [{ href: addressFrom(at, TERMS_PAGE), word: L(TERMS_WORD) }],
});

export { foot };
