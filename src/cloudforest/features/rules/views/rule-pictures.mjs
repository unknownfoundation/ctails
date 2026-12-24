// The rules borrow the table’s card faces and sprite, at the scale of a reading margin.
import { renderFlashFace } from "../../../shared/flash-face.mjs";
import { LAST_CARD_EFFECT_COUNT_FIELDS } from "../../../consts/last-card-effect.mjs";
import { JOKER_KIND_ID } from "../../../engine/deck/deck-vocabulary.mjs";
import { suitWord } from "../../../shared/suit-words.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { buildGameRuleSource } from "../engine/rule-fields.mjs";
import { renderLastCardFace } from "../../../shared/last-card-face.mjs";
import { SERVICE_ICON_SIZE } from "../../../shared/card.mjs";
import { GAME } from "../../../consts/game-vocabulary.mjs";
import { collectFace } from "../../../shared/collect-face.mjs";

const DRAW_FAN_SIZE = 3;
const BACK_COUNT_BY_PICTURE = {
	hand: getOpeningHandSize,
	draw: () => DRAW_FAN_SIZE,
};
// a played card in a rule line is a plain face, its suit and its rank, in every game
const FACES = {
	"cone-four": ["cone", "4"],
	"leaf-seven": ["leaf", "7"],
	"acorn-seven": ["acorn", "7"],
};
const FLASH_CARD = "flash-card";
const FLASH_EXAMPLE_BAND = "middle";
const RUNG_BAR = "rung-bar";
const SERVICE_LIST = "list";
// a card drawn beside words is a picture, so its spoken name is left to the table
const SPOKEN_NAME = / role="img" aria-label="[^"]*"/;
const MARKS = {
	empty: ["rule-empty-card", "rule-empty-card"],
};

export function renderPlayFace(
	{ T, fillMark, findRankFieldPath },
	book,
	suit,
	rank,
	{
		kind = "number",
		shouldShowEffects = false,
		followMark = null,
		jokerPicture = book.shared.deck.jokerPictureIds[0],
		area = null,
	} = {},
) {
	const { deck } = book.shared;
	const rule = book.games[GAME.lastCard];
	const artId = kind === JOKER_KIND_ID ? jokerPicture : undefined;
	return renderLastCardFace(
		{ rank, kind, suit, artId, caption: area?.id },
		{
			deck,
			rule,
			showEffects: shouldShowEffects,
			followMark,
			decorative: true,
			word: T,
			suitWord,
			escape: formatHtmlText,
			areaName: area?.name,
			mark: (key, count) => {
				const field = LAST_CARD_EFFECT_COUNT_FIELDS[kind];
				const source =
					count === undefined
						? ""
						: " " +
							fillMark({ count: buildGameRuleSource(GAME.lastCard, field) });
				return ' data-label="' + key + '"' + source;
			},
			markRank: (value) =>
				' data-field="' + formatHtmlText(findRankFieldPath(value)) + '"',
		},
	);
}

// Collect's card as its table draws it: the service's icon at its foot; the first card with an icon stands for every service
export function renderCollectCardFace(markup, suit, rank, kind) {
	const {
		T,
		getCollectCardExample,
		forest,
		findRankFieldPath,
		renderServiceIcon,
	} = markup;
	const example = getCollectCardExample();
	const named = forest.pages[example.id].service;
	const service = {
		service: named.name,
		tile: renderServiceIcon(named, SERVICE_ICON_SIZE, example.area),
	};
	return collectFace(
		{ id: suit + rank, kind, rank, suit, service: example.service },
		{
			service,
			word: T,
			suitWord,
			escape: formatHtmlText,
			markRank: (value) =>
				' data-field="' + formatHtmlText(findRankFieldPath(value)) + '"',
		},
	).replace(SPOKEN_NAME, "");
}

export function renderCollectJokerFace({ T }, artId, book) {
	return collectFace(
		{
			id: artId,
			kind: JOKER_KIND_ID,
			rank: book.shared.deck.rankKinds.joker[0],
			artId,
		},
		{ word: T, suitWord, escape: formatHtmlText },
	).replace(SPOKEN_NAME, "");
}

// a Flash card as its board lays it: what it is worth in the corner, its creature, and no caption
export function renderRulesFlashCard(
	{ T, card, buildPrintedCard },
	{ record, band, worth },
	isCaptioned = true,
) {
	const setting = buildGameRuleSource(
		GAME.flash,
		"pointsByPrintedBand." + band,
	).setting;
	const attributes = ` data-label="deck.worth" data-label-fill='${JSON.stringify({ n: { setting } })}'`;
	return renderFlashFace(
		card(buildPrintedCard(record.id), { isCaptioned }),
		formatHtmlText(T("deck.worth", { n: worth })),
		attributes,
	);
}

export function renderRulePicture(markup, picture, game, book) {
	const { use } = markup;
	const { deck } = book.shared;
	if (Object.hasOwn(BACK_COUNT_BY_PICTURE, picture))
		return renderBacks(BACK_COUNT_BY_PICTURE[picture](game, book));
	if (Object.hasOwn(FACES, picture))
		return renderPlayFace(markup, book, ...FACES[picture]);
	if (Object.hasOwn(MARKS, picture)) return use(...MARKS[picture]);
	if (picture === "pile") {
		return renderPlayFace(
			markup,
			book,
			JOKER_KIND_ID,
			deck.rankKinds.joker[0],
			{
				kind: JOKER_KIND_ID,
				followMark: deck.playSuits[0],
			},
		);
	}
	if (picture === SERVICE_LIST) return renderServiceList(markup);
	if (picture === FLASH_CARD) return renderFlashCardFace(book, markup);
	if (picture === RUNG_BAR)
		return '<span class="rule-rungs"><span></span></span>';
	throw new Error("Unknown rules picture " + picture);
}

function getOpeningHandSize(game, book) {
	return book.games[game].handSize ?? book.shared.handSize;
}

// services as a list shows them: two AWS icons stand for the list, small enough to keep to the picture's column
function renderServiceList({
	forest,
	getRuleServiceExamples,
	renderServiceIcon,
}) {
	const tiles = getRuleServiceExamples().map((record) =>
		renderServiceIcon(
			forest.pages[record.id].service,
			SERVICE_ICON_SIZE,
			record.area,
		),
	);
	return '<span class="rule-service-list">' + tiles.join("") + "</span>";
}

function renderFlashCardFace(book, markup) {
	const { prepareFlashCardExample } = markup;
	return renderRulesFlashCard(
		markup,
		prepareFlashCardExample(book.games[GAME.flash], FLASH_EXAMPLE_BAND),
		false,
	);
}

// a fan of backs as wide as the picture column, whatever its count, each back a card's size
function renderBacks(count) {
	return (
		'<span class="rule-deck-example" style="--rule-backs:' +
		count +
		'">' +
		'<span class="cb"></span>'.repeat(count) +
		"</span>"
	);
}
