// The body's opening: the skip link, the first stop, then the family's bar (src/shared/build/render-bar.mjs), Cloud Forest the
// item marked current, in a header: the page's masthead stands inside its main, so the bar is its banner. Dressed by
// data-product alone.
import { renderBar as siteBar } from "../../../shared/build/render-bar.mjs";
import { renderWord, used } from "../content/locales.mjs";
import { PAGE } from "../paths.mjs";

export const DECK_BODY = "page-deck";

const renderBodyOpening = (
	pageClass,
	skipLabelKey,
	templatePath,
) => `<body class="${pageClass ? pageClass + " " : ""}foot-page">
<a class="skip" href="#main" data-label="${skipLabelKey}">${renderWord(skipLabelKey)}</a>
${siteBar(PAGE, { banner: true, used, templatePath })}

`;

export { renderBodyOpening };
