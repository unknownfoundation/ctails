// The page's first screen, the hero: the sky in flat bands, the masthead and the head's lines (unofficial, the day the
// list was checked), the lede, Next to go, the scene, the line's scale and the date dial, and the tiles.
import { renderDay } from "../../register/views/date-text.mjs";
import { renderLabelledWord } from "../../../pages/locales.mjs";
import { renderMasthead } from "../../masthead/masthead-view.mjs";
import { renderSkyScene } from "./sky.mjs";
import { renderTimeRuler } from "../../register/views/time-ruler.mjs";
import { renderDateDial } from "../../register/views/date-dial.mjs";
import { renderNextToGo } from "../../register/views/next-to-go.mjs";
import {
	renderSoonKey,
	renderTiles,
} from "../../register/views/period-tiles.mjs";

function renderHero(checkedOn, standing, logosFolder) {
	// the maker stands in the bar and the foot; the head says only what the page is not
	const meta = renderLabelledWord("about.foot.lines.0");
	const { recordedDay, recordedDayField } = standing;
	const checked = renderLabelledWord("page.checked", {
		attrs: ' class="checked-day"',
		fill: { date: renderDay(recordedDay, recordedDayField) },
		sources: { date: { day: { field: recordedDayField } } },
	});
	return `<div class="hero">
  <div class="sky-background" aria-hidden="true"></div>
  <div class="hero-title">
    ${renderMasthead(logosFolder)}
    <div class="head-lines">
      <p class="page-meta">${meta}</p>
      <p class="checked">${checked}</p>
    </div>
    ${renderLabelledWord("page.lede", { tag: "p", attrs: ' class="lede"' })}
  </div>
  ${renderNextToGo(standing.next)}
  ${renderSkyScene()}
  ${renderTimeRuler()}
  ${renderDateDial(checkedOn)}
  ${renderTiles(standing.periodTiles, standing.goneCount, checkedOn)}
  ${renderSoonKey()}
</div>`;
}

export { renderHero };
