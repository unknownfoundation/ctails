// The plain deck face draws its rank, suit, creature and caption; effect faces have their own renderer.
import { resolveLetterTileInitial } from "../../shared/words/service-name.mjs";
import { AWS_ICON_SUBDIRECTORY } from "../../shared/consts/icon-paths.mjs";

import { formatHtmlText } from "../../shared/markup/escape.mjs";
import { CARD_CORNER_CLASS } from "../consts/page-markup.mjs";
import { resolveAceReasonWordKey } from "./ace-reason.mjs";
import { renderAreaCardCaption } from "./area-card-caption.mjs";
import { formatSuitWord } from "./suit-words.mjs";

const renderSuitShape = (suit, renderWord) => {
	const key = formatSuitWord(suit);
	return `<svg class="sign" role="img"><title data-label="${formatHtmlText(key)}">${renderWord(key)}</title><use href="#suit-${formatHtmlText(suit)}"></use></svg>`;
};

const renderCardRank = (card, renderWord, findRankFieldPath) => {
	const key = resolveAceReasonWordKey(card);
	const hint = key
		? ` title="${renderWord(key)}" aria-description="${renderWord(key)}"`
		: "";
	return `<b class="rank" data-field="${findRankFieldPath(card.rank)}"${hint}>${formatHtmlText(card.rank)}</b>`;
};

const renderAreaCaption = (cardRecord, names) => {
	const name = names[cardRecord.area];
	if (!(cardRecord.area && name !== undefined))
		throw new Error(
			`Forest card ${cardRecord.id} has no area name: ${cardRecord.area}`,
		);
	if (!name.trim()) return "";
	return renderAreaCardCaption({
		area: cardRecord.area,
		name,
		escape: formatHtmlText,
	});
};

// a card drawn small beside a rule line leaves its caption out: the words beside it say what it is
const renderCard = (
	cardRecord,
	{ renderWord, renderWordSpan, use, areaNames, findRankFieldPath },
	{ playable = false, isCaptioned = true, flashWorth, worthAttributes } = {},
) => {
	const identity =
		flashWorth === undefined
			? ` data-id="${formatHtmlText(cardRecord.id)}"`
			: "";
	const corner =
		flashWorth === undefined
			? renderCardRank(cardRecord, renderWord, findRankFieldPath)
			: `<b class="rank worth"${worthAttributes}>${formatHtmlText(flashWorth)}</b>`;
	return (
		`<span class="card" data-suit="${formatHtmlText(cardRecord.suit)}"${cardRecord.kind ? ` data-kind="${formatHtmlText(cardRecord.kind)}"` : ""} data-band="${cardRecord.print}" data-creature="${cardRecord.creature}"${identity}${playable ? " data-playable" : ""}>` +
		`<span class="${CARD_CORNER_CLASS}">${corner}${use(`suit-${cardRecord.suit}`, "sign")}</span>` +
		`<span class="visually-hidden">${renderWordSpan(formatSuitWord(cardRecord.suit))}</span>` +
		`<span class="field">${use(`game-icon-${cardRecord.art}`, "art")}</span>` +
		(isCaptioned ? renderAreaCaption(cardRecord, areaNames) : "") +
		"</span>"
	);
};

export const renderServiceIcon = ({
	service,
	size,
	area,
	markup: { icons },
}) => {
	if (!(service.icon || service.name.trim())) return "";
	const initial = resolveLetterTileInitial(service.name);
	return service.icon
		? `<span class="icon-backing"><img src="${icons}${AWS_ICON_SUBDIRECTORY}/${formatHtmlText(service.icon)}" alt="" width="${size}" height="${size}"></span>`
		: `<span class="icon-backing letter-tile" aria-hidden="true"><svg viewBox="0 0 32 32" width="${size}" height="${size}"><text x="16" y="23" data-initial-field="cloudsoup/areas/${formatHtmlText(area)}.json#services[id=${formatHtmlText(service.id)}].name">${formatHtmlText(initial)}</text></svg></span>`;
};

export { renderCard, renderSuitShape };

// Decorative suit drawings share the same symbol; marked faces expose their suit to the table painter.
export const renderDecorativeSuit = (
	suit,
	{ className = "sign", hasSuitMark = false } = {},
) => {
	const name = formatHtmlText(suit);
	return (
		'<svg class="' +
		className +
		'"' +
		(hasSuitMark ? ` data-suit="${name}"` : "") +
		' aria-hidden="true"><use href="#suit-' +
		name +
		'"></use></svg>'
	);
};
