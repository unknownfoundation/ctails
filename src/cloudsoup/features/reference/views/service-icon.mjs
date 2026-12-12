// A service's small signs: its AWS icon on a light backing (or, without one, its letter tile), the mark of a kind, and
// its status in Cloud Sunset's words with the half sun.
import { wholeServiceStatus } from "../../../engine/area-services.mjs";
import { resolveLetterTileInitial } from "./letter-tile-initial.mjs";
import { escapeHtmlValue } from "../../../pages/field-markup.mjs";
import { renderLabelledWord } from "../../../pages/locales.mjs";
import {
	buildRelativeAddress,
	buildAwsIconPath,
} from "../../../pages/paths.mjs";
import { drawing } from "../../../pages/drawings.mjs";

// The letter tile's letter is the first letter of the name after the maker's prefix. Its capital is centred by its own height,
// not its line's box: in the 32-unit tile, a letter of 20 units in the heading face (capitals 0.7 of the size, 14
// units) stands on a baseline 7 units under the middle.
const TILE_BASELINE = 23;

const renderKindMark = (kind) =>
	`<span class="mark" data-kind="${kind}" aria-hidden="true"></span>`;
// a service's icon on the page at `at`: AWS's, unaltered, from the shared copy of AWS's package; a letter tile where
// the package has none
const renderServiceIcon = (card, size, pagePath) =>
	card.icon
		? `<span class="well"><img src="${escapeHtmlValue(buildRelativeAddress(pagePath, buildAwsIconPath(card.icon)))}" alt="" width="${size}" height="${size}"></span>`
		: `<span class="well letter-tile" aria-hidden="true" data-initial-field="${escapeHtmlValue(card.name.ref)}">${drawing("letter-tile", { size, baseline: TILE_BASELINE, letter: escapeHtmlValue(resolveLetterTileInitial(card.name.text)) })}</span>`;

const renderStatusWord = (status) =>
	renderLabelledWord(status.word, {
		attrs: ` data-closed-set="${escapeHtmlValue(status.set)}" data-closed-value="${escapeHtmlValue(status.value)}"`,
	});
// not a link and not a boxed badge: the half sun on a horizon, then the status's words in the soft ink
const renderStatusMark = (status) =>
	`<span class="st">${drawing("half-sun")}${renderStatusWord(status)}</span>`;
const renderServiceStatus = (
	card,
	selectedStatus = wholeServiceStatus(card),
) => (selectedStatus ? renderStatusMark(selectedStatus) : "");

export {
	renderKindMark,
	renderServiceIcon,
	renderServiceStatus,
	renderStatusMark,
};
