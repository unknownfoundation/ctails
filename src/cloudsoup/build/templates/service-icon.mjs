// A service's small signs: its AWS icon on a light backing (or, without one, its letter tile), and
// its status in Cloud Sunset's words with the half sun.

import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { resolveLetterTileInitial } from "../../../shared/words/service-name.mjs";

// The letter tile's letter is the first letter of the name after the maker's prefix. Its capital is centred by its own height,
// not its line's box: in the 32-unit tile, a letter of 20 units in the heading face (capitals 0.7 of the size, 14
// units) stands on a baseline 7 units under the middle.

export const buildServiceSigns = ({
	renderLabelledWord,
	buildRelativeAddress,
	buildAwsIconPath,
	renderDrawing,
}) => {
	const TILE_BASELINE = 23;

	// A letter tile identifies services whose AWS icon is absent from the shared package.
	const renderServiceIcon = (card, size, pagePath) =>
		card.icon
			? `<span class="well"><img src="${formatHtmlText(buildRelativeAddress(pagePath, buildAwsIconPath(card.icon)))}" alt="" width="${size}" height="${size}"></span>`
			: `<span class="well letter-tile" aria-hidden="true" data-initial-field="${formatHtmlText(card.name.ref)}">${renderDrawing("letter-tile", { size, baseline: TILE_BASELINE, letter: formatHtmlText(resolveLetterTileInitial(card.name.text)) })}</span>`;

	const renderStatusWord = (status) =>
		renderLabelledWord(status.word, {
			attrs: ` data-closed-set="${formatHtmlText(status.set)}" data-closed-value="${formatHtmlText(status.value)}"`,
		});
	// not a link and not a boxed badge: the half sun on a horizon, then the status's words in the soft ink
	const renderStatusMark = (status) =>
		status
			? `<span class="status-mark">${renderDrawing("half-sun")}${renderStatusWord(status)}</span>`
			: "";
	return { renderServiceIcon, renderStatusMark };
};
