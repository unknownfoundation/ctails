// The plain deck face draws its rank, suit, creature and caption; effect faces have their own renderer.
import { suitWord } from "../../../shared/suit-words.mjs";
import { renderAreaCardCaption } from "./area-card-caption.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { T, wordSpan } from "../../../pages/locales.mjs";
import { resolveAceReasonWordKey } from "../../../engine/deck/ace-reason.mjs";
import { use } from "../../../pages/drawings.mjs";
import { ICONS } from "../../../pages/paths.mjs";
import { areaNames, findRankFieldPath } from "../../../pages/page-data.mjs";
import { stripServicePrefix } from "../../../pages/content.mjs";
import { AREA_CAPTION } from "../../../engine/game-vocabulary.mjs";

export const SERVICE_ICON_SIZE = 24;

function suitShape(suit) {
	const key = suitWord(suit);
	return `<svg class="sign" role="img"><title data-label="${formatHtmlText(key)}">${T(key)}</title><use href="#s-${formatHtmlText(suit)}"></use></svg>`;
}

export function cardCaption(
	c,
	{ kind = AREA_CAPTION, names = areaNames } = {},
) {
	if (kind !== AREA_CAPTION) throw new Error("Unknown card caption " + kind);
	return areaCaption(c, names);
}

// a card drawn small beside a rule line leaves its caption out: the words beside it say what it is
function card(
	c,
	{ playable = false, kind = AREA_CAPTION, isCaptioned = true } = {},
) {
	return (
		`<span class="card" data-suit="${formatHtmlText(c.suit)}"${c.kind ? ` data-kind="${formatHtmlText(c.kind)}"` : ""} data-band="${c.print}" data-creature="${c.creature}" data-id="${formatHtmlText(c.id)}"${playable ? " data-playable" : ""}>` +
		`<span class="corner">${renderCardRank(c)}${use("s-" + c.suit, "sign")}</span>` +
		`<span class="visually-hidden">${wordSpan(suitWord(c.suit))}</span>` +
		`<span class="field">${use("gi-" + c.art, "art")}</span>` +
		(isCaptioned ? cardCaption(c, { kind }) : "") +
		"</span>"
	);
}

export function renderServiceIcon(service, size, area) {
	const initial = stripServicePrefix(service.name).charAt(0).toUpperCase();
	return service.icon
		? `<span class="ib"><img src="${ICONS}aws/${formatHtmlText(service.icon)}" alt="" width="${size}" height="${size}"></span>`
		: `<span class="ib letter-tile" aria-hidden="true"><svg viewBox="0 0 32 32" width="${size}" height="${size}"><text x="16" y="23" data-initial-field="cloudsoup/areas/${formatHtmlText(area)}.json#services[id=${formatHtmlText(service.id)}].name">${formatHtmlText(initial)}</text></svg></span>`;
}

function renderCardRank(card) {
	const key = resolveAceReasonWordKey(card);
	const hint = key ? ` title="${T(key)}" aria-description="${T(key)}"` : "";
	return `<b class="rk" data-field="${findRankFieldPath(card.rank)}"${hint}>${formatHtmlText(card.rank)}</b>`;
}

function areaCaption(c, names) {
	const name = names[c.area];
	if (!c.area || !name)
		throw new Error("Forest card " + c.id + " has no area name: " + c.area);
	return renderAreaCardCaption({ area: c.area, name, escape: formatHtmlText });
}

export { card, suitShape };
