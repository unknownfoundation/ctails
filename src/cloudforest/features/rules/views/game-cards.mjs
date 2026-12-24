// A game's rules page, its cards: the cards that game deals, drawn as its table draws them, row by row from the lowest to the
// highest, each row in the four suits, with the rule line that says what the row does.
import {
	ACE_KIND,
	BANDS,
	COURT_BAND,
	DIFFICULTY_HARD,
	DIFFICULTY_MIDDLE,
	DIFFICULTY_SIMPLE,
	JACK_KIND,
	JOKER_KIND_ID,
	KING_KIND,
	NUMBER_KIND,
	QUEEN_KIND,
} from "../../../consts/deck-vocabulary.mjs";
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

const COLLECT_JOKER_LINE = "rules.collect.knowing.joker";

const lines = {
	[DIFFICULTY_SIMPLE]: "deck.simple",
	[DIFFICULTY_MIDDLE]: "deck.middle",
	[DIFFICULTY_HARD]: "deck.hard",
};

const rankWords = {
	[NUMBER_KIND]: "deck.rowNumbers",
	[JACK_KIND]: "deck.rowJack",
	[QUEEN_KIND]: "deck.rowQueen",
	[KING_KIND]: "deck.rowKing",
	[ACE_KIND]: "deck.rowAce",
	[JOKER_KIND_ID]: "deck.rowJokers",
};

const renderWordLine = (key, renderWord) =>
	`<span data-label="${key}">${renderWord(key)}</span>`;

const renderCardRow = ({
	label,
	faces,
	ruleMarkup,
	options: { decorative = false } = {},
}) => {
	return (
		`<li class="card-row"><span class="row-label">${label}</span><span class="row-line">${ruleMarkup}</span>` +
		`<ul class="row-faces"${decorative ? ' aria-hidden="true"' : ""}>${faces.map((faceMarkup) => `<li>${faceMarkup}</li>`).join("")}</ul></li>`
	);
};

const renderNumberRangeLabel = ({ deck, findRankFieldPath, renderWord }) => {
	const [from, to] = [deck.rankKinds.number[0], deck.rankKinds.number.at(-1)];
	const fill = JSON.stringify({
		from: { field: findRankFieldPath(from) },
		to: { field: findRankFieldPath(to) },
	});
	return `<span data-label="${rankWords.number}" data-label-fill='${fill}'>${renderWord(rankWords.number, { from, to })}</span>`;
};

const renderRankLabel = (kind, markup) => {
	return kind === NUMBER_KIND
		? renderNumberRangeLabel(markup)
		: renderWordLine(rankWords[kind], markup.renderWord);
};

const renderJokerFaces = (draw, deck) => {
	return deck.jokerPictureIds.map((artId, index) => draw(artId, index));
};

const renderLastCardRows = (book, markup) => {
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
			rank: deck.rankKinds[JOKER_KIND_ID][0],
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
			ruleMarkup: renderWordLine(
				lines[deck.difficultyByKind[NUMBER_KIND]],
				renderWord,
			),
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
};

const renderLadderRows = (book, markup) => {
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
			ruleMarkup: renderRule(NUMBER_KIND),
		}),
		...courtKinds.map((kind) =>
			renderCardRow({
				label: renderRankLabel(kind, markup),
				faces: renderFace(kind, deck.rankKinds[kind][0]),
				ruleMarkup: renderRule(COURT_BAND),
			}),
		),
		renderCardRow({
			label: renderRankLabel(ACE_KIND, markup),
			faces: renderFace(ACE_KIND, deck.rankKinds[ACE_KIND][0]),
			ruleMarkup: renderRule(ACE_KIND),
		}),
	];
};

const renderPictureRow = (label, faces, ruleMarkup) =>
	renderCardRow({ label, faces, ruleMarkup, options: { decorative: true } });

const renderCollectRows = (book, markup) => {
	const { deck, courtKinds, renderWord } = markup;
	const renderFace = (suit, rank, kind) =>
		renderCollectCardFace({ markup, suit, rank, kind });
	const renderJoker = (artId) => renderCollectJokerFace(markup, artId, book);
	return [
		renderPictureRow(
			renderRankLabel(NUMBER_KIND, markup),
			deck.playSuits.map((suit) =>
				renderFace(suit, NUMBER_EXAMPLE_RANK, NUMBER_KIND),
			),
			renderWordLine(lines[deck.difficultyByKind[NUMBER_KIND]], renderWord),
		),
		...courtKinds.map((kind) =>
			renderPictureRow(
				renderRankLabel(kind, markup),
				deck.playSuits.map((suit) =>
					renderFace(suit, deck.rankKinds[kind][0], kind),
				),
				renderWordLine(lines[deck.difficultyByKind[kind]], renderWord),
			),
		),
		renderPictureRow(
			renderRankLabel(ACE_KIND, markup),
			deck.playSuits.map((suit) =>
				renderFace(suit, deck.rankKinds[ACE_KIND][0], ACE_KIND),
			),
			renderWordLine(lines[deck.difficultyByKind[ACE_KIND]], renderWord),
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
};

const renderFlashRows = (book, markup) => {
	const { deck, renderWord, buildFlashCardExample } = markup;
	const rule = book.games[GAME.flash];
	return BANDS.map((band) => {
		const examples = deck.playSuits.map((suit) =>
			buildFlashCardExample({ rule, band, suit, deck }),
		);
		const [{ worth: points, type }] = examples;
		const faces = examples.map((example) =>
			renderRulesFlashCard(markup, example),
		);
		const label = `<span data-label="score.points" data-label-fill='{"count":${points}}'>${renderWord("score.points", { count: points }, { count: points })}</span>`;
		return renderCardRow({
			label,
			faces,
			ruleMarkup: renderWordLine(lines[type], renderWord),
		});
	});
};

const renderRowsByGame = {
	[GAME.lastCard]: renderLastCardRows,
	[GAME.ladder]: renderLadderRows,
	[GAME.collect]: renderCollectRows,
	[GAME.flash]: renderFlashRows,
};

export const renderGameCards = (game, book, markup) => {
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
};
