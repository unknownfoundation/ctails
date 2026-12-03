// The page's first screen, the hero: the sky in flat bands, the masthead and the head's lines (unofficial, the day the
// list was checked), the lede, Next to go, the scene, the line's scale and the date dial, and the tiles.
import { CHECKED, CHECKED_FIELD } from '../../build/content.mjs';
import { time } from '../../build/dates.mjs';
import { lab } from '../../build/locales.mjs';
import { renderMasthead } from '../masthead/masthead.mjs';
import { renderSkyScene } from '../sky/sky.mjs';
import { renderRuler } from '../time-ruler/time-ruler.mjs';
import { renderDial } from '../date-dial/date-dial.mjs';
import { renderNext } from '../next-to-go/next-to-go.mjs';
import { renderSoonKey, renderTiles } from '../period-tiles/period-tiles.mjs';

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
