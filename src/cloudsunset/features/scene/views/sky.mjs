// The first screen's scene: the one striped sun at the date, the family's cloud crossing it, and the heron at the end
// of the line; flat bands of dusk behind (the hero's sky); nothing in it is counted one by one.
import { drawing } from "../../../pages/drawings.mjs";

function renderSkyScene() {
	return `<div class="sky-stage" aria-hidden="true">
    <div class="sky-stripes">
      <div class="axis">
        <div class="carrier sun-carrier"><div class="sun-zone"><div class="sun"><div class="sun-disc" data-animated-press></div></div></div></div>
        <div class="carrier cloud-carrier"><div class="cloud-shadow"></div></div>
      </div>
    </div>
    <div class="axis">
      <div class="carrier cloud-carrier">${drawing("cloud")}</div>
    </div>
    ${drawing("heron")}
  </div>`;
}

export { renderSkyScene };
