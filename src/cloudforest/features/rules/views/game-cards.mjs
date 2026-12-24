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
const lines = {
	simple: "deck.simple",
	middle: "deck.middle",
	hard: "deck.hard",
};
const rankWords = {
	[NUMBER_KIND]: "deck.rowNumbers",
	jack: "deck.rowJack",
	queen: "deck.rowQueen",
	king: "deck.rowKing",
	ace: "deck.rowAce",
	joker: "deck.rowJokers",
};

const renderRowsByGame = {
	[GAME.lastCard]: renderLastCardRows,
	[GAME.ladder]: renderLadderRows,
	[GAME.collect]: renderCollectRows,
	[GAME.flash]: renderFlashRows,
};
const renderWordLine = (key, renderWord) =>
	`<span data-label="${key}">${renderWord(key)}</span>`;

export function renderGameCards(game, book, markup) {
	const { renderWord } = markup;
	const renderRows = renderRowsByGame[game];
	if (!renderRows) throw new Error(`No card rows for the game ${game}`);
	return `  <section class="plank game-cards" aria-labelledby="cards-heading">
    <h2 id="cards-heading" data-label="deck.cards">${renderWord("deck.cards")}</h2>
    <ul class="card-rows">
${renderRows(book, markup).join("\n")}
    </ul>
  </section>

`;
}

function renderCardRow({
	label,
	faces,
	ruleMarkup,
	options: { decorative = false } = {},
}) {
	return (
		`<li class="card-row"><span class="row-label">${label}</span><span class="row-line">${ruleMarkup}</span>` +
		`<ul class="row-faces"${decorative ? ' aria-hidden="true"' : ""}>${faces.map((faceMarkup) => `<li>${faceMarkup}</li>`).join("")}</ul></li>`
	);
}

function renderNumberRangeLabel({ deck, findRankFieldPath, renderWord }) {
	const [from, to] = [deck.rankKinds.number[0], deck.rankKinds.number.at(-1)];
	const fill = JSON.stringify({
		from: { field: findRankFieldPath(from) },
		to: { field: findRankFieldPath(to) },
	});
	return `<span data-label="${rankWords.number}" data-label-fill='${fill}'>${renderWord(rankWords.number, { from, to })}</span>`;
}

function renderRankLabel(kind, markup) {
	return kind === NUMBER_KIND
		? renderNumberRangeLabel(markup)
		: renderWordLine(rankWords[kind], markup.renderWord);
}

function renderJokerFaces(draw, deck) {
	return deck.jokerPictureIds.map((artId, index) => draw(artId, index));
}

function renderLastCardRows(book, markup) {
	const { deck, effectKinds, renderWord, findExampleArea } = markup;
	const renderRule = (key) =>
		renderGameRuleLine({
			game: GAME.lastCard,
			key: `rules.last-card.${key}`,
			book,
			markup,
		});
	const renderFace = (suit, index, kind) =>
		renderPlayFace({
			markup,
			book,
			suit,
			rank: deck.rankKinds[kind][0],
			options: {
				kind,
				shouldShowEffects: true,
				area: findExampleArea(index),
			},
		});
	const renderJoker = (artId, index) =>
		renderPlayFace({
			markup,
			book,
			suit: JOKER_KIND_ID,
			rank: deck.rankKinds.joker[0],
			options: {
				kind: JOKER_KIND_ID,
				jokerPicture: artId,
				area: findExampleArea(index),
			},
		});
	return [
		renderCardRow({
			label: renderRankLabel(NUMBER_KIND, markup),
			faces: deck.playSuits.map((suit, index) =>
				renderPlayFace({
					markup,
					book,
					suit,
					rank: NUMBER_EXAMPLE_RANK,
					options: {
						area: findExampleArea(index),
					},
				}),
			),
			ruleMarkup: renderWordLine(lines.simple, renderWord),
		}),
		...effectKinds.map((kind) =>
			renderCardRow({
				label: renderRankLabel(kind, markup),
				faces: deck.playSuits.map((suit, index) =>
					renderFace(suit, index, kind),
				),
				ruleMarkup: renderRule(kind),
			}),
		),
		renderCardRow({
			label: renderRankLabel(JOKER_KIND_ID, markup),
			faces: renderJokerFaces(renderJoker, deck),
			ruleMarkup: renderRule(JOKER_KIND_ID),
		}),
	];
}

function renderLadderRows(book, markup) {
	const { deck, courtKinds, findExampleArea } = markup;
	const renderRule = (key) =>
		renderGameRuleLine({
			game: GAME.ladder,
			key: `rules.ladder.${key}`,
			book,
			markup,
		});
	const renderFace = (kind, rank) =>
		deck.playSuits.map((suit, index) =>
			renderPlayFace({
				markup,
				book,
				suit,
				rank,
				options: {
					kind,
					area: findExampleArea(index),
				},
			}),
		);
	return [
		renderCardRow({
			label: renderRankLabel(NUMBER_KIND, markup),
			faces: renderFace(NUMBER_KIND, NUMBER_EXAMPLE_RANK),
			ruleMarkup: renderRule("number"),
		}),
		...courtKinds.map((kind) =>
			renderCardRow({
				label: renderRankLabel(kind, markup),
				faces: renderFace(kind, deck.rankKinds[kind][0]),
				ruleMarkup: renderRule(COURT_ROW),
			}),
		),
		renderCardRow({
			label: renderRankLabel("ace", markup),
			faces: renderFace("ace", deck.rankKinds.ace[0]),
			ruleMarkup: renderRule("ace"),
		}),
	];
}

function renderCollectRows(book, markup) {
	const { deck, courtKinds, renderWord } = markup;
	const renderFace = (suit, rank, kind) =>
		renderCollectCardFace({ markup, suit, rank, kind });
	const renderJoker = (artId) => renderCollectJokerFace(markup, artId, book);
	const renderPictureRow = (label, faces, ruleMarkup) =>
		renderCardRow({ label, faces, ruleMarkup, options: { decorative: true } });
	return [
		renderPictureRow(
			renderRankLabel(NUMBER_KIND, markup),
			deck.playSuits.map((suit) =>
				renderFace(suit, NUMBER_EXAMPLE_RANK, NUMBER_KIND),
			),
			renderWordLine(lines.simple, renderWord),
		),
		...courtKinds.map((kind) =>
			renderPictureRow(
				renderRankLabel(kind, markup),
				deck.playSuits.map((suit) =>
					renderFace(suit, deck.rankKinds[kind][0], kind),
				),
				renderWordLine(lines.middle, renderWord),
			),
		),
		renderPictureRow(
			renderRankLabel("ace", markup),
			deck.playSuits.map((suit) =>
				renderFace(suit, deck.rankKinds.ace[0], "ace"),
			),
			renderWordLine(lines.hard, renderWord),
		),
		renderPictureRow(
			renderRankLabel(JOKER_KIND_ID, markup),
			renderJokerFaces(renderJoker, deck),
			renderGameRuleLine({
				game: GAME.collect,
				key: COLLECT_JOKER_LINE,
				book,
				markup,
			}),
		),
	];
}

function renderFlashRows(book, markup) {
	const { deck, renderWord, buildFlashCardExample } = markup;
	const rule = book.games[GAME.flash];
	const difficulty = {
		low: lines.simple,
		middle: lines.simple,
		[COURT_ROW]: lines.middle,
		ace: lines.hard,
	};
	return BANDS.map((band) => {
		const examples = deck.playSuits.map((suit) =>
			buildFlashCardExample(rule, band, suit),
		);
		const [{ worth: points }] = examples;
		const faces = examples.map((example) =>
			renderRulesFlashCard(markup, example),
		);
		const label = `<span data-label="score.points" data-label-fill='{"count":${points}}'>${renderWord("score.points", { count: points }, { count: points })}</span>`;
		return renderCardRow({
			label,
			faces,
			ruleMarkup: renderWordLine(difficulty[band], renderWord),
		});
	});
}
