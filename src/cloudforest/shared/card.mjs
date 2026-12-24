// The plain deck face draws its rank, suit, creature and caption; effect faces have their own renderer.
import { CARD_CORNER_CLASS } from "../consts/page-markup.mjs";
import { formatSuitWord } from "./suit-words.mjs";
import { renderAreaCardCaption } from "./area-card-caption.mjs";
import { formatHtmlText } from "../../shared/markup/escape.mjs";
import { resolveAceReasonWordKey } from "../engine/deck/ace-reason.mjs";
import { AREA_CAPTION } from "../consts/game-vocabulary.mjs";

export const SERVICE_ICON_SIZE = 24;

function renderSuitShape(suit, renderWord) {
	const key = formatSuitWord(suit);
	return `<svg class="sign" role="img"><title data-label="${formatHtmlText(key)}">${renderWord(key)}</title><use href="#suit-${formatHtmlText(suit)}"></use></svg>`;
}

export function renderCardCaption(cardRecord, { kind = AREA_CAPTION, names }) {
	if (kind !== AREA_CAPTION) throw new Error(`Unknown card caption ${kind}`);
	return renderAreaCaption(cardRecord, names);
}

// a card drawn small beside a rule line leaves its caption out: the words beside it say what it is
function renderCard(
	cardRecord,
	{ renderWord, renderWordSpan, use, areaNames, findRankFieldPath },
	{ playable = false, kind = AREA_CAPTION, isCaptioned = true } = {},
) {
	return (
		`<span class="card" data-suit="${formatHtmlText(cardRecord.suit)}"${cardRecord.kind ? ` data-kind="${formatHtmlText(cardRecord.kind)}"` : ""} data-band="${cardRecord.print}" data-creature="${cardRecord.creature}" data-id="${formatHtmlText(cardRecord.id)}"${playable ? " data-playable" : ""}>` +
		`<span class="${CARD_CORNER_CLASS}">${renderCardRank(cardRecord, renderWord, findRankFieldPath)}${use(`suit-${cardRecord.suit}`, "sign")}</span>` +
		`<span class="visually-hidden">${renderWordSpan(formatSuitWord(cardRecord.suit))}</span>` +
		`<span class="field">${use(`game-icon-${cardRecord.art}`, "art")}</span>` +
		(isCaptioned
			? renderCardCaption(cardRecord, { kind, names: areaNames })
			: "") +
		"</span>"
	);
}

export function renderServiceIcon({
	service,
	size,
	area,
	markup: { icons, formatShortServiceName },
}) {
	const initial = formatShortServiceName(service.name).charAt(0).toUpperCase();
	return service.icon
		? `<span class="icon-backing"><img src="${icons}aws/${formatHtmlText(service.icon)}" alt="" width="${size}" height="${size}"></span>`
		: `<span class="icon-backing letter-tile" aria-hidden="true"><svg viewBox="0 0 32 32" width="${size}" height="${size}"><text x="16" y="23" data-initial-field="cloudsoup/areas/${formatHtmlText(area)}.json#services[id=${formatHtmlText(service.id)}].name">${formatHtmlText(initial)}</text></svg></span>`;
}

function renderCardRank(card, renderWord, findRankFieldPath) {
	const key = resolveAceReasonWordKey(card);
	const hint = key
		? ` title="${renderWord(key)}" aria-description="${renderWord(key)}"`
		: "";
	return `<b class="rank" data-field="${findRankFieldPath(card.rank)}"${hint}>${formatHtmlText(card.rank)}</b>`;
}

function renderAreaCaption(cardRecord, names) {
	const name = names[cardRecord.area];
	if (!(cardRecord.area && name))
		throw new Error(
			`Forest card ${cardRecord.id} has no area name: ${cardRecord.area}`,
		);
	return renderAreaCardCaption({
		area: cardRecord.area,
		name,
		escape: formatHtmlText,
	});
}

export { renderCard, renderSuitShape };
