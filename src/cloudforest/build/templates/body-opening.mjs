// The family's bar is the banner because the page's masthead stands inside its main.
import {
	readBarMarkup,
	renderBar as siteBar,
} from "../../../shared/build/render-bar.mjs";
import { applyUsedWord } from "../content/locales.mjs";
import { PRODUCT_ID } from "../paths.mjs";

export const DECK_BODY = "page-deck";

const renderBodyOpening = (
	pageClass,
	templatePath,
) => `<body class="${pageClass ? `${pageClass} ` : ""}foot-page">
${siteBar(readBarMarkup(PRODUCT_ID, templatePath), { recordWord: applyUsedWord })}

`;

export { renderBodyOpening };
