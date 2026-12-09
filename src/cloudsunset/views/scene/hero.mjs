// The page's first screen, the hero: the sky in flat bands, the masthead and the head's lines (unofficial, the day the
// list was checked), the lede, Next to go, the scene, the line's scale and the date dial, and the tiles.
import { CHECKED, CHECKED_FIELD } from '../../../apps/cloudsunset/build/content.mjs';
import { time } from '../../../apps/cloudsunset/build/dates.mjs';
import { lab } from '../../build/locales.mjs';
import { renderMasthead } from '../masthead.mjs';
import { renderSkyScene } from './sky.mjs';
import { renderRuler } from '../register/time-ruler.mjs';
import { renderDial } from '../register/date-dial.mjs';
import { renderNext } from '../register/next-to-go.mjs';
import { renderSoonKey, renderTiles } from '../register/period-tiles.mjs';

function renderHero(checkedOn, standing) {
  // the maker stands in the bar and the foot; the head says only what the page is not
  const meta = lab('about.foot.lines.0');
  const checked = lab('page.checked', { attrs: ' class="checked-day"', fill: { date: time(CHECKED, CHECKED_FIELD) }, sources: { date: { day: { field: CHECKED_FIELD } } } });
  return `<div class="hero">
  <div class="sky-bg" aria-hidden="true"></div>
  <div class="hero-title">
    ${renderMasthead()}
    <div class="head-lines">
      <p class="page-meta">${meta}</p>
      <p class="checked">${checked}</p>
    </div>
    ${lab('page.lede', { tag: 'p', attrs: ' class="lede"' })}
  </div>
  ${renderNext(checkedOn, standing.next)}
  ${renderSkyScene()}
  ${renderRuler()}
  ${renderDial(checkedOn)}
  ${renderTiles(standing.groups, standing.counts, standing.goneCount, checkedOn)}
  ${renderSoonKey()}
</div>`;
}

export { renderHero };
