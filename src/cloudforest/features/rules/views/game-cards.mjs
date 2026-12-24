// A game's rules page, its cards: the cards that game deals, drawn as its table draws them, row by row from the lowest to the
// highest, each row in the four suits, with the rule line that says what the row does.
import {
	BANDS,
	NUMBER_KIND,
	JOKER_KIND_ID,
} from "../../../engine/deck/deck-vocabulary.mjs";
import { GAME } from "../../../consts/game-vocabulary.mjs";
import {
	renderCollectCardFace,
	renderCollectJokerFace,
	renderPlayFace,
	renderRulesFlashCard,
} from "./rule-pictures.mjs";
import { renderGameRuleLine } from "./rules.mjs";

// a number card stands for its row at a height in the middle of the numbers
const NUMBER_EXAMPLE_RANK = "7";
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
const renderWordLine = (key, T) => `<span data-label="${key}">${T(key)}</span>`;

export function renderGameCards(game, book, markup) {
	const { T } = markup;
	const rows = ROWS[game];
	if (!rows) throw new Error("No card rows for the game " + game);
	return `  <section class="plank game-cards" aria-labelledby="cards-h">
    <h2 id="cards-h" data-label="deck.cards">${T("deck.cards")}</h2>
    <ul class="card-rows">
${rows(book, markup).join("\n")}
    </ul>
  </section>

`;
}

function renderCardRow(label, faces, ruleMarkup, { decorative = false } = {}) {
	return (
		`<li class="card-row"><span class="row-label">${label}</span><span class="row-line">${ruleMarkup}</span>` +
		`<ul class="row-faces"${decorative ? ' aria-hidden="true"' : ""}>${faces.map((faceMarkup) => "<li>" + faceMarkup + "</li>").join("")}</ul></li>`
	);
}

function renderNumberRangeLabel({ DECK, findRankFieldPath, T }) {
	const [from, to] = [DECK.rankKinds.number[0], DECK.rankKinds.number.at(-1)];
	const fill = JSON.stringify({
		from: { field: findRankFieldPath(from) },
		to: { field: findRankFieldPath(to) },
	});
	return `<span data-label="${RANK_WORDS.number}" data-label-fill='${fill}'>${T(RANK_WORDS.number, { from, to })}</span>`;
}

function renderRankLabel(kind, markup) {
	return kind === NUMBER_KIND
		? renderNumberRangeLabel(markup)
		: renderWordLine(RANK_WORDS[kind], markup.T);
}

function renderJokerFaces(draw, DECK) {
	return DECK.jokerPictureIds.map((artId, index) => draw(artId, index));
}

function renderLastCardRows(book, markup) {
	const { DECK, EFFECT_KINDS, T, getExampleArea } = markup;
	const renderRule = (key) =>
		renderGameRuleLine(GAME.lastCard, "rules.last-card." + key, book, markup);
	const renderFace = (suit, index, kind) =>
		renderPlayFace(markup, book, suit, DECK.rankKinds[kind][0], {
			kind,
			shouldShowEffects: true,
			area: getExampleArea(index),
		});
	const renderJoker = (artId, index) =>
		renderPlayFace(markup, book, JOKER_KIND_ID, DECK.rankKinds.joker[0], {
			kind: JOKER_KIND_ID,
			jokerPicture: artId,
			area: getExampleArea(index),
		});
	return [
		renderCardRow(
			renderRankLabel(NUMBER_KIND, markup),
			DECK.playSuits.map((suit, index) =>
				renderPlayFace(markup, book, suit, NUMBER_EXAMPLE_RANK, {
					area: getExampleArea(index),
				}),
			),
			renderWordLine(LINES.simple, T),
		),
		...EFFECT_KINDS.map((kind) =>
			renderCardRow(
				renderRankLabel(kind, markup),
				DECK.playSuits.map((suit, index) => renderFace(suit, index, kind)),
				renderRule(kind),
			),
		),
		renderCardRow(
			renderRankLabel(JOKER_KIND_ID, markup),
			renderJokerFaces(renderJoker, DECK),
			renderRule(JOKER_KIND_ID),
		),
	];
}

function renderLadderRows(book, markup) {
	const { DECK, COURT_KINDS, getExampleArea } = markup;
	const renderRule = (key) =>
		renderGameRuleLine(GAME.ladder, "rules.ladder." + key, book, markup);
	const renderFace = (kind, rank) =>
		DECK.playSuits.map((suit, index) =>
			renderPlayFace(markup, book, suit, rank, {
				kind,
				area: getExampleArea(index),
			}),
		);
	return [
		renderCardRow(
			renderRankLabel(NUMBER_KIND, markup),
			renderFace(NUMBER_KIND, NUMBER_EXAMPLE_RANK),
			renderRule("number"),
		),
		...COURT_KINDS.map((kind) =>
			renderCardRow(
				renderRankLabel(kind, markup),
				renderFace(kind, DECK.rankKinds[kind][0]),
				renderRule(COURT_ROW),
			),
		),
		renderCardRow(
			renderRankLabel("ace", markup),
			renderFace("ace", DECK.rankKinds.ace[0]),
			renderRule("ace"),
		),
	];
}

function renderCollectRows(book, markup) {
	const { DECK, COURT_KINDS, T } = markup;
	const renderFace = (suit, rank, kind) =>
		renderCollectCardFace(markup, suit, rank, kind);
	const renderJoker = (artId) => renderCollectJokerFace(markup, artId, book);
	const renderPictureRow = (label, faces, ruleMarkup) =>
		renderCardRow(label, faces, ruleMarkup, { decorative: true });
	return [
		renderPictureRow(
			renderRankLabel(NUMBER_KIND, markup),
			DECK.playSuits.map((suit) =>
				renderFace(suit, NUMBER_EXAMPLE_RANK, NUMBER_KIND),
			),
			renderWordLine(LINES.simple, T),
		),
		...COURT_KINDS.map((kind) =>
			renderPictureRow(
				renderRankLabel(kind, markup),
				DECK.playSuits.map((suit) =>
					renderFace(suit, DECK.rankKinds[kind][0], kind),
				),
				renderWordLine(LINES.middle, T),
			),
		),
		renderPictureRow(
			renderRankLabel("ace", markup),
			DECK.playSuits.map((suit) =>
				renderFace(suit, DECK.rankKinds.ace[0], "ace"),
			),
			renderWordLine(LINES.hard, T),
		),
		renderPictureRow(
			renderRankLabel(JOKER_KIND_ID, markup),
			renderJokerFaces(renderJoker, DECK),
			renderGameRuleLine(GAME.collect, COLLECT_JOKER_LINE, book, markup),
		),
	];
}

function renderFlashRows(book, markup) {
	const { DECK, T, prepareFlashCardExample } = markup;
	const rule = book.games[GAME.flash];
	const difficulty = {
		low: LINES.simple,
		middle: LINES.simple,
		[COURT_ROW]: LINES.middle,
		ace: LINES.hard,
	};
	return BANDS.map((band) => {
		const examples = DECK.playSuits.map((suit) =>
			prepareFlashCardExample(rule, band, suit),
		);
		const [{ worth: points }] = examples;
		const faces = examples.map((example) =>
			renderRulesFlashCard(markup, example),
		);
		const label = `<span data-label="score.points" data-label-fill='{"count":${points}}'>${T("score.points", { count: points }, points)}</span>`;
		return renderCardRow(label, faces, renderWordLine(difficulty[band], T));
	});
}
