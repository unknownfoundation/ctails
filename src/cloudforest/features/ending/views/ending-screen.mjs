// Supply the ending shell. The accepted table supplies every result written into it.
import { END_HEADING, END_AGAIN, END_OTHER } from "../consts/ending-markup.mjs";
import { ENDING_ID } from "../../../consts/page-markup.mjs";
import { readEndingFigures } from "./ending-figures.mjs";

const renderEndingSection = ({
	masthead,
	renderWord,
}) => `<section class="screen end" id="${ENDING_ID}" aria-labelledby="${END_HEADING}" hidden>
  <div class="screen-inner">
    <header class="end-heading">
      ${masthead}
      <h1 id="${END_HEADING}" tabindex="-1"><span class="end-winner"></span><span class="end-game-line"><span class="end-game"></span><span class="end-time"></span><span class="end-turns"></span></span></h1>
      <p class="end-owl"></p>
    </header>
    <div class="end-places"></div>
    <div class="dialog-sheet-actions dialog-sheet-actions-natural">
      <a class="action-button leave-button" id="${END_OTHER}" href="index.html"><span data-label="leave.other">${renderWord("leave.other")}</span></a>
      <button class="action-button" id="${END_AGAIN}" type="button"><span data-label="leave.again">${renderWord("leave.again")}</span></button>
    </div>
    <section class="panel end-misses" aria-labelledby="missed-heading" hidden>
      <h2 id="missed-heading" data-label="end.missed">${renderWord("end.missed")}</h2>
      <ol class="missed"></ol>
    </section>
  </div>
</section>
`;

// Keep the ending's animal drawings available to its SVG figures.
const renderEndingFigures = (
	drawing,
	animals,
) => `<svg width="0" height="0" class="sprite" id="whole-animals" aria-hidden="true" focusable="false">
  <defs>
${readEndingFigures(drawing, animals)}
  </defs>
</svg>

`;

export const renderEndingScreen = ({
	drawing,
	animals,
	masthead,
	renderWord,
}) =>
	renderEndingFigures(drawing, animals) +
	renderEndingSection({ masthead, renderWord });
