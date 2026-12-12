// The entrance's clouds, two pairs: a phone's, two whole family clouds in the sky's band that part to their sides (the
// left one mirrored, so both show round lobes along the opening, their straight cuts beyond the window's edge); and a
// desktop's, two clouds in the sky beside the panel and behind it, the taller going right, the lower sinking.
import { drawing } from "../../../pages/drawings.mjs";

const renderPartingClouds = () => `  <div class="parting" aria-hidden="true">
    ${drawing("cloud-mirrored", { class: "parting-cloud parting-cloud-left" })}
    ${drawing("cloud", { class: "parting-cloud parting-cloud-right" })}
  </div>
  <div class="parting parting-desktop" aria-hidden="true">
    ${drawing("cloud", { class: "desktop-parting-cloud desktop-parting-cloud-low" })}
    ${drawing("cloud", { class: "desktop-parting-cloud desktop-parting-cloud-tall" })}
  </div>`;

export { renderPartingClouds };
