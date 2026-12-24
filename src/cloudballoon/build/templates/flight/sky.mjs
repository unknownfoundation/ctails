// The sky provides the scene elements that the flight and burner draw during play.
import { renderSun } from "./sun.mjs";

const layers = ["layer-back", "layer-middle", "layer-front"];

const renderFlightLayer = (id, drawing) =>
	`    <div class="layer ${id}" aria-hidden="true">${drawing("layer", { layer: id })}</div>`;

const renderSky = (drawing) => `  <div class="sky">
    <div class="band band-high" aria-hidden="true"></div>
    <div class="band band-low" aria-hidden="true"></div>
    ${renderSun(drawing)}
${layers.map((id) => renderFlightLayer(id, drawing)).join("\n")}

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
      <span class="flag-cloth"><span class="flag-number"></span></span>
    </div>
  </div>`;

export { renderSky };
