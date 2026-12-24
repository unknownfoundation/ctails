// The sky: its two bands, the sun, three layers of cloud, and the aerostat on its gauge with the flag the end plants
// halfway up the sky. The aerostat's height is the score: a right answer lifts it a step, a miss lowers it one, never under
// the start; at the end it rises out through the top and the flag with the count of right answers stays. A press on the
// aerostat lights its burner; at rest the flame is not drawn.
import { drawing } from "../../../pages/drawings.mjs";
import { renderSun } from "./sun.mjs";

const LAYERS = ["layer-back", "layer-middle", "layer-front"];

const renderFlightLayer = (id) =>
	`    <div class="layer ${id}" aria-hidden="true">${drawing("layer", { layer: id })}</div>`;

const renderSky = () => `  <div class="sky">
    <div class="band band-high" aria-hidden="true"></div>
    <div class="band band-low" aria-hidden="true"></div>
    ${renderSun()}
${LAYERS.map(renderFlightLayer).join("\n")}

    <div class="gauge">
      <div class="flyer motion-climb" aria-hidden="true">
        <div class="lift">
          ${drawing("aerostat")}
        </div>
      </div>
    </div>
    <div class="flag" aria-hidden="true">
      ${drawing("cloud", { class: "flag-cloud" })}
      <span class="flag-pole"></span>
      <span class="flag-cloth"><span class="flag-n"></span></span>
    </div>
  </div>`;

export { renderSky };
