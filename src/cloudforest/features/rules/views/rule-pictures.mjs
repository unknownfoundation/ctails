// The rules borrow the table’s card faces and sprite, at the scale of a reading margin.
import { renderFlashFace } from "../../../shared/flash-face.mjs";
import { LAST_CARD_EFFECT_COUNT_FIELDS } from "../../../consts/last-card-effect-fields.mjs";
import { JOKER_KIND_ID } from "../../../engine/deck/deck-vocabulary.mjs";
import { formatSuitWord } from "../../../shared/suit-words.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { buildGameRuleSource } from "../engine/rule-fields.mjs";
import { renderLastCardFace } from "../../../shared/last-card-face.mjs";
import { SERVICE_ICON_SIZE } from "../../../shared/card.mjs";
import { GAME } from "../../../consts/game-vocabulary.mjs";
import { renderCollectFace } from "../../../shared/collect-face.mjs";

const DRAW_FAN_SIZE = 3;
const backCountByPicture = {
	hand: readOpeningHandSize,
	draw: () => DRAW_FAN_SIZE,
};
// a played card in a rule line is a plain face, its suit and its rank, in every game
const faces = {
	"cone-four": ["cone", "4"],
	"leaf-seven": ["leaf", "7"],
	"acorn-seven": ["acorn", "7"],
};
const FLASH_CARD = "flash-card";
const FLASH_EXAMPLE_BAND = "middle";
const RUNG_BAR = "rung-bar";
const SERVICE_LIST = "list";
// a card drawn beside words is a picture, so its spoken name is left to the table
const spokenName = / role="img" aria-label="[^"]*"/;
const marks = {
	empty: ["rule-empty-card", "rule-empty-card"],
};

export function renderPlayFace({
	markup: { renderWord, renderFillMark, findRankFieldPath },
	book,
	suit,
	rank,
	options: {
		kind = "number",
		shouldShowEffects = false,
		followMark = null,
		jokerPicture = book.shared.deck.jokerPictureIds[0],
		area = null,
	} = {},
}) {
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
			formatWord: renderWord,
			formatSuitWord,
			escape: formatHtmlText,
			areaName: area?.name,
			mark: (key, count) => {
				const field = LAST_CARD_EFFECT_COUNT_FIELDS[kind];
				const source =
					count === undefined
						? ""
						: " " +
							renderFillMark({
								count: buildGameRuleSource(GAME.lastCard, field),
							});
				return ` data-label="${key}"${source}`;
			},
			markRank: (value) =>
				` data-field="${formatHtmlText(findRankFieldPath(value))}"`,
		},
	);
}

// Collect's card as its table draws it: the service's icon at its foot; the first card with an icon stands for every service
export function renderCollectCardFace({ markup, suit, rank, kind }) {
	const {
		renderWord,
		findCollectCardExample,
		forest,
		findRankFieldPath,
		renderServiceIcon,
	} = markup;
	const example = findCollectCardExample();
	const named = forest.pages[example.id].service;
	const service = {
		service: named.name,
		tile: renderServiceIcon(named, SERVICE_ICON_SIZE, example.area),
	};
	return renderCollectFace(
		{ id: suit + rank, kind, rank, suit, service: example.service },
		{
			service,
			formatWord: renderWord,
			formatSuitWord,
			escape: formatHtmlText,
			markRank: (value) =>
				` data-field="${formatHtmlText(findRankFieldPath(value))}"`,
		},
	).replace(spokenName, "");
}

export function renderCollectJokerFace({ renderWord }, artId, book) {
	return renderCollectFace(
		{
			id: artId,
			kind: JOKER_KIND_ID,
			rank: book.shared.deck.rankKinds.joker[0],
			artId,
		},
		{ formatWord: renderWord, formatSuitWord, escape: formatHtmlText },
	).replace(spokenName, "");
}

// a Flash card as its board lays it: what it is worth in the corner, its creature, and no caption
export function renderRulesFlashCard(
	{ renderWord, card, buildPrintedCard },
	{ record, band, worth },
	isCaptioned = true,
) {
	const setting = buildGameRuleSource(
		GAME.flash,
		`pointsByPrintedBand.${band}`,
	).setting;
	const attributes = ` data-label="deck.worth" data-label-fill='${JSON.stringify({ n: { setting } })}'`;
	return renderFlashFace({
		face: card(buildPrintedCard(record.id), { isCaptioned }),
		worth: formatHtmlText(renderWord("deck.worth", { n: worth })),
		attributes,
	});
}

export function renderRulePicture({ markup, picture, game, book }) {
	const { use } = markup;
	const { deck } = book.shared;
	if (Object.hasOwn(backCountByPicture, picture))
		return renderBacks(backCountByPicture[picture](game, book));
	if (Object.hasOwn(faces, picture)) {
		const [suit, rank] = faces[picture];
		return renderPlayFace({ markup, book, suit, rank });
	}
	if (Object.hasOwn(marks, picture)) return use(...marks[picture]);
	if (picture === "pile") {
		return renderPlayFace({
			markup,
			book,
			suit: JOKER_KIND_ID,
			rank: deck.rankKinds.joker[0],
			options: {
				kind: JOKER_KIND_ID,
				followMark: deck.playSuits[0],
			},
		});
	}
	if (picture === SERVICE_LIST) return renderServiceList(markup);
	if (picture === FLASH_CARD) return renderFlashCardFace(book, markup);
	if (picture === RUNG_BAR)
		return '<span class="rule-rungs"><span></span></span>';
	throw new Error(`Unknown rules picture ${picture}`);
}

function readOpeningHandSize(game, book) {
	return book.games[game].handSize ?? book.shared.handSize;
}

// services as a list shows them: two AWS icons stand for the list, small enough to keep to the picture's column
function renderServiceList({
	forest,
	listRuleServiceExamples,
	renderServiceIcon,
}) {
	const tiles = listRuleServiceExamples().map((record) =>
		renderServiceIcon(
			forest.pages[record.id].service,
			SERVICE_ICON_SIZE,
			record.area,
		),
	);
	return `<span class="rule-service-list">${tiles.join("")}</span>`;
}

function renderFlashCardFace(book, markup) {
	const { buildFlashCardExample } = markup;
	return renderRulesFlashCard(
		markup,
		buildFlashCardExample(book.games[GAME.flash], FLASH_EXAMPLE_BAND),
		false,
	);
}

// a fan of backs as wide as the picture column, whatever its count, each back a card's size
function renderBacks(count) {
	return (
		'<span class="rule-deck-example" style="--rule-backs:' +
		count +
		'">' +
		'<span class="card-back"></span>'.repeat(count) +
		"</span>"
	);
}
