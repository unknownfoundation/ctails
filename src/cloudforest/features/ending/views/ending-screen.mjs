// Supply the ending shell. The accepted table supplies every result written into it.
import { T } from "../../../pages/locales.mjs";
import { renderHomeMasthead } from "../../../pages/masthead.mjs";
import { readEndingFigures } from "../../../pages/ending-figures.mjs";

const end = (
	logosFolder,
) => `<section class="screen end" id="end" aria-labelledby="end-h" hidden>
  <div class="screen-inner">
    <header class="end-heading">
      ${renderHomeMasthead(logosFolder)}
      <h1 id="end-h" tabindex="-1"><span class="end-winner"></span><span class="end-game-line"><span class="end-game"></span><span class="end-time"></span><span class="end-turns"></span></span></h1>
      <p class="end-owl"></p>
    </header>
    <div class="end-places"></div>
    <div class="dialog-sheet-actions dialog-sheet-actions-natural">
      <a class="action-button leave-button" id="end-other" href="index.html"><span data-label="leave.other">${T("leave.other")}</span></a>
      <button class="action-button" id="end-again" type="button"><span data-label="leave.again">${T("leave.again")}</span></button>
    </div>
    <section class="panel end-misses" aria-labelledby="ms-h" hidden>
      <h2 id="ms-h" data-label="end.missed">${T("end.missed")}</h2>
      <ol class="missed"></ol>
    </section>
  </div>
</section>
`;

// Keep the ending's animal drawings available to its SVG figures.
const figures =
	() => `<svg width="0" height="0" class="sprite" id="whole-animals" aria-hidden="true" focusable="false">
  <defs>
${readEndingFigures()}
  </defs>
</svg>

`;

export const renderEndingScreen = (logosFolder) => figures() + end(logosFolder);
