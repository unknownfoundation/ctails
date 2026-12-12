// The body's opening: the skip link, the first stop, then the family's bar (scripts/build/bar.mjs), Cloud Forest the
// item marked current, in a header: the page's masthead stands inside its main, so the bar is its banner. Dressed by
// data-product alone.
import { bar as siteBar } from "../../../scripts/build/bar.mjs";
import { T, used } from "../build/locales.mjs";
import { PAGE } from "../build/paths.mjs";

export const DECK_BODY = "page-deck";

const renderBodyOpening = (
	pageClass,
	skipLabelKey,
) => `<body class="${pageClass ? pageClass + " " : ""}ft-page">
<a class="skip" href="#main" data-label="${skipLabelKey}">${T(skipLabelKey)}</a>
${siteBar(PAGE, { banner: true, used })}

`;

export { renderBodyOpening };
