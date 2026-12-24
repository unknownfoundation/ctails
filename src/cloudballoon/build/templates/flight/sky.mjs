// The sky provides the scene elements that the flight and burner draw during play.
import { renderSun } from "./sun.mjs";

const layers = ["layer-back", "layer-middle", "layer-front"];

const renderFlightLayer = (id, renderDrawing) =>
	`    <div class="layer ${id}" aria-hidden="true">${renderDrawing("layer", { layer: id })}</div>`;

const renderSky = (renderDrawing) => `  <div class="sky">
    <div class="band band-high" aria-hidden="true"></div>
    <div class="band band-low" aria-hidden="true"></div>
    ${renderSun(renderDrawing)}
${layers.map((id) => renderFlightLayer(id, renderDrawing)).join("\n")}

    <div class="gauge">
      <div class="flyer motion-climb" aria-hidden="true">
        <div class="lift">
          ${renderDrawing("aerostat")}
        </div>
      </div>
    </div>
    <div class="flag" aria-hidden="true">
      ${renderDrawing("cloud", { class: "flag-cloud" })}
      <span class="flag-pole"></span>
      <span class="flag-cloth"><span class="flag-number"></span></span>
    </div>
  </div>`;

export { renderSky };
