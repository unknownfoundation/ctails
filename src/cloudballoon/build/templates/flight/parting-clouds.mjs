// The entrance's clouds, two pairs: a phone's, two whole family clouds in the sky's band that part to their sides (the
// left one mirrored, so both show round lobes along the opening, their straight cuts beyond the window's edge); and a
// desktop's, two clouds in the sky beside the panel and behind it, the taller going right, the lower sinking.

const renderPartingClouds = (
	renderDrawing,
) => `  <div class="parting" aria-hidden="true">
    ${renderDrawing("cloud-mirrored", { class: "parting-cloud parting-cloud-left" })}
    ${renderDrawing("cloud", { class: "parting-cloud parting-cloud-right" })}
  </div>
  <div class="parting parting-desktop" aria-hidden="true">
    ${renderDrawing("cloud", { class: "desktop-parting-cloud desktop-parting-cloud-low" })}
    ${renderDrawing("cloud", { class: "desktop-parting-cloud desktop-parting-cloud-tall" })}
  </div>`;

export { renderPartingClouds };
