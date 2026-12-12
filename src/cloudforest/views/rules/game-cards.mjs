// A game's rules page, its cards: the cards that game deals, drawn as its table draws them, row by row from the lowest to the
// highest, each row in the four suits, with the rule line that says what the row does.
import { E } from "../../../shared/lib/escape.mjs";
import { DECK } from "../../pages/page-settings.mjs";
import {
	buildPrintedCard,
	findRankFieldPath,
	ruleBook,
} from "../../pages/page-data.mjs";
import { T } from "../../pages/locales.mjs";
import { BANDS, NUMBER_KIND } from "../../engine/deck/deck-vocabulary.mjs";
import {
	COURT_KINDS,
	EFFECT_KINDS,
	getExampleArea,
	getFlashCardExample,
} from "../../pages/rule-examples.mjs";
import { calculateFlashPoints } from "../../engine/games/game-flash.mjs";
import { GAME } from "../../engine/offer.mjs";
import { buildGameRuleSource } from "./rule-fields.mjs";
import { card } from "../table/card.mjs";
import {
	renderCollectCardFace,
	renderCollectJokerFace,
	renderPlayFace,
} from "./rule-pictures.mjs";
import { renderGameRuleLine } from "./rules.mjs";

const JOKER = "joker";
// a number card stands for its row at a height in the middle of the numbers
const NUMBER_EXAMPLE_RANK = "7";
const CORNER_RANK = /<b class="rk"[^>]*>[^<]*<\/b>/;
const COURT_ROW = "court";
const COLLECT_JOKER_LINE = "rules.collect.knowing.joker";
const LINES = {
	simple: "deck.simple",
	middle: "deck.middle",
	hard: "deck.hard",
};
const RANK_WORDS = {
	[NUMBER_KIND]: "deck.rowNumbers",
	jack: "deck.rowJack",
	queen: "deck.rowQueen",
	king: "deck.rowKing",
	ace: "deck.rowAce",
	joker: "deck.rowJokers",
};

const ROWS = {
	[GAME.lastCard]: renderLastCardRows,
	[GAME.ladder]: renderLadderRows,
	[GAME.collect]: renderCollectRows,
	[GAME.flash]: renderFlashRows,
};
const renderWordLine = (key) => `<span data-label="${key}">${T(key)}</span>`;

function renderCardRow(label, faces, ruleMarkup, { decorative = false } = {}) {
	return (
		`<li class="card-row"><span class="row-label">${label}</span><span class="row-line">${ruleMarkup}</span>` +
		`<ul class="row-faces"${decorative ? ' aria-hidden="true"' : ""}>${faces.map((faceMarkup) => "<li>" + faceMarkup + "</li>").join("")}</ul></li>`
	);
}

function renderNumberRangeLabel() {
	const [from, to] = [DECK.rankKinds.number[0], DECK.rankKinds.number.at(-1)];
	const fill = JSON.stringify({
		from: { field: findRankFieldPath(from) },
		to: { field: findRankFieldPath(to) },
	});
	return `<span data-label="${RANK_WORDS.number}" data-label-fill='${fill}'>${T(RANK_WORDS.number, { from, to })}</span>`;
}
function renderRankLabel(kind) {
	return kind === NUMBER_KIND
		? renderNumberRangeLabel()
		: renderWordLine(RANK_WORDS[kind]);
}
function renderJokerFaces(draw) {
	return DECK.jokerPictureIds.map((artId, index) => draw(artId, index));
}

function renderLastCardRows(book) {
	const renderRule = (key) =>
		renderGameRuleLine(GAME.lastCard, "rules.last-card." + key, book);
	const renderFace = (suit, index, kind) =>
		renderPlayFace(book, suit, DECK.rankKinds[kind][0], {
			kind,
			shouldShowEffects: true,
			area: getExampleArea(index),
		});
	const renderJoker = (artId, index) =>
		renderPlayFace(book, JOKER, DECK.rankKinds.joker[0], {
			kind: JOKER,
			jokerPicture: artId,
			area: getExampleArea(index),
		});
	return [
		renderCardRow(
			renderRankLabel(NUMBER_KIND),
			DECK.playSuits.map((suit, index) =>
				renderPlayFace(book, suit, NUMBER_EXAMPLE_RANK, {
					area: getExampleArea(index),
				}),
			),
			renderWordLine(LINES.simple),
		),
		...EFFECT_KINDS.map((kind) =>
			renderCardRow(
				renderRankLabel(kind),
				DECK.playSuits.map((suit, index) => renderFace(suit, index, kind)),
				renderRule(kind),
			),
		),
		renderCardRow(
			renderRankLabel(JOKER),
			renderJokerFaces(renderJoker),
			renderRule(JOKER),
		),
	];
}

function renderLadderRows(book) {
	const renderRule = (key) =>
		renderGameRuleLine(GAME.ladder, "rules.ladder." + key, book);
	const renderFace = (kind, rank) =>
		DECK.playSuits.map((suit, index) =>
			renderPlayFace(book, suit, rank, { kind, area: getExampleArea(index) }),
		);
	return [
		renderCardRow(
			renderRankLabel(NUMBER_KIND),
			renderFace(NUMBER_KIND, NUMBER_EXAMPLE_RANK),
			renderRule("number"),
		),
		...COURT_KINDS.map((kind) =>
			renderCardRow(
				renderRankLabel(kind),
				renderFace(kind, DECK.rankKinds[kind][0]),
				renderRule(COURT_ROW),
			),
		),
		renderCardRow(
			renderRankLabel("ace"),
			renderFace("ace", DECK.rankKinds.ace[0]),
			renderRule("ace"),
		),
	];
}

function renderCollectRows(book) {
	const renderFace = renderCollectCardFace;
	const renderJoker = (artId) => renderCollectJokerFace(artId, book);
	const renderPictureRow = (label, faces, ruleMarkup) =>
		renderCardRow(label, faces, ruleMarkup, { decorative: true });
	return [
		renderPictureRow(
			renderRankLabel(NUMBER_KIND),
			DECK.playSuits.map((suit) =>
				renderFace(suit, NUMBER_EXAMPLE_RANK, NUMBER_KIND),
			),
			renderWordLine(LINES.simple),
		),
		...COURT_KINDS.map((kind) =>
			renderPictureRow(
				renderRankLabel(kind),
				DECK.playSuits.map((suit) =>
					renderFace(suit, DECK.rankKinds[kind][0], kind),
				),
				renderWordLine(LINES.middle),
			),
		),
		renderPictureRow(
			renderRankLabel("ace"),
			DECK.playSuits.map((suit) =>
				renderFace(suit, DECK.rankKinds.ace[0], "ace"),
			),
			renderWordLine(LINES.hard),
		),
		renderPictureRow(
			renderRankLabel(JOKER),
			renderJokerFaces(renderJoker),
			renderGameRuleLine(GAME.collect, COLLECT_JOKER_LINE, book),
		),
	];
}

function renderFlashRows(book) {
	const rule = book.games[GAME.flash];
	const difficulty = {
		low: LINES.simple,
		middle: LINES.simple,
		[COURT_ROW]: LINES.middle,
		ace: LINES.hard,
	};
	return BANDS.map((band) => {
		const points = rule.pointsByPrintedBand[band];
		const worthSetting = buildGameRuleSource(
			GAME.flash,
			"pointsByPrintedBand." + band,
		).setting;
		const faces = DECK.playSuits.map((suit) => {
			const record = getFlashCardExample(band, suit);
			return card(buildPrintedCard(record.id))
				.replace(/ data-id="[^"]*"/, "")
				.replace(
					CORNER_RANK,
					`<b class="rk worth" data-label="deck.worth" data-label-fill='${JSON.stringify({ n: { setting: worthSetting } })}'>` +
						E(T("deck.worth", { n: calculateFlashPoints(record, rule) })) +
						"</b>",
				);
		});
		const label = `<span data-label="score.points" data-label-fill='{"count":${points}}'>${T("score.points", { count: points }, points)}</span>`;
		return renderCardRow(label, faces, renderWordLine(difficulty[band]));
	});
}

export function renderGameCards(game, book = ruleBook) {
	const rows = ROWS[game];
	if (!rows) throw new Error("No card rows for the game " + game);
	return `  <section class="plank game-cards" aria-labelledby="cards-h">
    <h2 id="cards-h" data-label="deck.cards">${T("deck.cards")}</h2>
    <ul class="card-rows">
${rows(book).join("\n")}
    </ul>
  </section>

`;
}
