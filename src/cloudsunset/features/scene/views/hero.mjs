// The page's first screen, the hero: the sky in flat bands, the masthead and the head's lines (unofficial, the day the
// list was checked), the lede, Next to go, the scene, the line's scale and the date dial, and the tiles.
import { renderMasthead } from "./masthead-view.mjs";
import { renderSkyScene } from "./sky.mjs";

function renderHero({
	recordedDay,
	recordedDayField,
	renderDay,
	renderLabelledWord,
	drawing,
	renderWord,
	readLogo,
	writeBuildProblem,
	slots,
}) {
	// the maker stands in the bar and the foot; the head says only what the page is not
	const unofficialWords = renderLabelledWord("about.foot.lines.0");
	const checked = renderLabelledWord("page.checked", {
		attrs: ' class="checked-day"',
		fill: { date: renderDay(recordedDay, recordedDayField) },
		sources: { date: { day: { field: recordedDayField } } },
	});
	return `<div class="hero">
  <div class="sky-background" aria-hidden="true"></div>
  <div class="hero-title">
    ${renderMasthead({ readLogo, drawing, renderWord, writeBuildProblem })}
    <div class="head-lines">
      <p class="page-metadata">${unofficialWords}</p>
      <p class="checked">${checked}</p>
    </div>
    ${renderLabelledWord("page.lede", { tag: "p", attrs: ' class="lede"' })}
  </div>
  ${slots.next()}
  ${renderSkyScene(drawing)}
  ${slots.ruler()}
  ${slots.dial()}
  ${slots.tiles()}
  ${slots.soon()}
</div>`;
}

export { renderHero };
