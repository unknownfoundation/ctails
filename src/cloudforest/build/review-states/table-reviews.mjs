// Build-time table positions. Play the same legal actions as the controls, then
// share identical checkpoint fields between addresses in each game's review part.

import { END_OUTCOME, END_REVIEW } from "./end-reviews.mjs";
import { formatPackedJson } from "../../../shared/build/packed-parts.mjs";
import { listTableAddressParameters } from "../../adapters/address.mjs";
import {
	ACE_KIND,
	JACK_KIND,
	JOKER_KIND_ID,
	KING_KIND,
	QUEEN_KIND,
} from "../../consts/deck-vocabulary.mjs";
import {
	ACTION_NEXT,
	ACTION_PAUSE,
	ACTION_PLAY,
	ACTION_RESUME,
	ACTION_SHOW,
	ANSWER_MODE_ALOUD,
	GAME,
	PAGE_SCREEN,
	VERDICT_LATE,
	VERDICT_RIGHT,
	VERDICT_WRONG,
} from "../../consts/game-vocabulary.mjs";
import {
	REVIEW_PART_PREFIX,
	SIGNAL_STATE_PREFIX,
} from "../../consts/resource-addresses.mjs";
import { collectGame } from "../../features/table/table.mjs";
import { configuredSeats } from "../content/content.mjs";
import { readForestParameterNames } from "../content/page-addresses.mjs";
import { faceIds, forest } from "../content/page-data.mjs";
import { config } from "../content/page-settings.mjs";
import { HOME_ADDRESS } from "../paths.mjs";
import { buildCollectReviewPosition } from "./collect-review.mjs";
import { buildCycleReview, cycleReviewStates } from "./cycle-review.mjs";
import { flashGame, ladderGame, lastCardGame } from "./deferred-games.mjs";
import { buildFlashReviewPosition } from "./flash-review.mjs";
import { buildLadderReviewPosition } from "./ladder-review.mjs";
import { stressFaceNames } from "./review-faces.mjs";
import {
	applyReviewTableAction,
	buildReviewPosition,
	coverStates,
} from "./review-position.mjs";
import { buildScriptedEnd } from "./scripted-end.mjs";

const REVIEW_QUEEN = "queen";

const reviewGames = {
	[GAME.lastCard]: lastCardGame,
	[GAME.ladder]: ladderGame,
	[GAME.collect]: collectGame,
	[GAME.flash]: flashGame,
};

const RESUMED_STATE = "resumed";

const SEED_SEARCH_LIMIT = 4096;

const SHARED_SECOND_SEATS = 3;

let areaOrder, faceAreas, reviewAreas, reviewCards, stressAreas;

const applyReviewState = (position, state) => {
	const outcome =
		state === VERDICT_WRONG || state === "special-miss"
			? VERDICT_WRONG
			: VERDICT_RIGHT;
	if (state === "suit" || state === "remove") {
		position.answer(VERDICT_RIGHT);
		position.move(ACTION_NEXT);
	} else if (state.startsWith(SIGNAL_STATE_PREFIX)) {
		position.warning(state);
	} else if (coverStates.includes(state)) {
		position.cover(state);
	} else if (state === RESUMED_STATE) {
		position.move(ACTION_PAUSE);
		position.move(ACTION_RESUME);
	} else if (state === VERDICT_LATE) {
		position.answer(VERDICT_LATE);
	} else if (position.table.question.mode === ANSWER_MODE_ALOUD) {
		if (state === "shown") position.move(ACTION_SHOW);
		else position.answer(outcome);
	} else if (state === "picked") {
		position.pick(outcome);
	} else if (
		[
			VERDICT_RIGHT,
			VERDICT_WRONG,
			REVIEW_QUEEN,
			"special-miss",
			"jack",
			"king",
			"reverse",
		].includes(state)
	) {
		position.answer(outcome);
	}
	return position.table;
};

const buildPackedReviewPosition = (table, fields) => {
	return Object.fromEntries(
		Object.entries(table).map(([key, value]) => {
			let choices = fields[key];
			if (choices === null || choices === undefined) {
				choices = [];
				fields[key] = choices;
			}
			const text = JSON.stringify(value);
			let index = choices.findIndex((entry) => JSON.stringify(entry) === text);
			if (index < 0) index = choices.push(value) - 1;
			return [key, index];
		}),
	);
};

const buildDeferredReviewTable = (gameId, parameters, screen) => {
	if (screen === PAGE_SCREEN.end) {
		const { table } = buildReviewPosition(reviewGames[gameId], parameters, {
			cards: reviewCards,
		});
		return buildScriptedEnd(table, reviewGames[gameId], {
			cards: reviewCards,
			end: parameters.get(readForestParameterNames().end) ?? END_REVIEW.early,
			outcome:
				parameters.get(readForestParameterNames().outcome) ??
				(table.seats.length === 1 ? END_OUTCOME.oneSeat : END_OUTCOME.one),
		});
	}
	if (gameId === GAME.ladder) return buildLadderReviewPosition(parameters);
	return buildCollectReviewPosition(parameters);
};

const readLastCardReviewInputs = (parameters) => {
	const value =
		parameters.get(readForestParameterNames().seats) ??
		(parameters.has(readForestParameterNames().face)
			? config.seats.chosen
			: String(configuredSeats.length));
	const stressArea = stressAreas.get(
		parameters.get(readForestParameterNames().face),
	);
	const areas =
		stressArea && !faceAreas.has(stressArea)
			? areaOrder.filter((area) => faceAreas.has(area) || area === stressArea)
			: reviewAreas;
	const cards =
		areas === reviewAreas
			? reviewCards
			: forest.cards.filter((card) => areas.includes(card.area));
	return { areas, cards, seatCount: Number(value) };
};

const findReviewOpening = ({
	engine,
	draft,
	inputs,
	parameters,
	state,
	wanted,
	effectState,
	needsQuestion,
}) => {
	let table;
	const readLegalActions = () => engine.listLegalActions(table);
	const advance = (action) =>
		applyReviewTableAction({ engine, table, action, now: inputs.now }).table;
	for (let seed = 0; seed < SEED_SEARCH_LIMIT; seed++) {
		table = engine.start(draft, { ...inputs, seed }).table;
		if (!table)
			throw new Error(`Unavailable review ${draft.game} ${parameters}`);
		if (
			parameters.has(readForestParameterNames().turn) &&
			table.turnSeat !== parameters.get(readForestParameterNames().turn)
		)
			continue;
		const openingTable = table;
		if (
			state === "joker-ready" &&
			!readLegalActions().some(
				(action) =>
					action.type === ACTION_PLAY &&
					openingTable.cardPlaces[action.id].kind === JOKER_KIND_ID,
			)
		)
			continue;
		if (!needsQuestion) break;
		const previews = readLegalActions()
			.filter((action) => action.type === ACTION_PLAY)
			.filter((action) => {
				const place = openingTable.cardPlaces[action.id];
				return (
					(!effectState || place.kind === effectState) &&
					(!wanted || openingTable.cardQuestions[action.id] === wanted)
				);
			});
		const opened = previews
			.map(advance)
			.find((position) => !wanted || position.question.id === wanted);
		if (opened) {
			table = opened;
			break;
		}
		if (seed === SEED_SEARCH_LIMIT - 1)
			throw new Error(`No review question for ${parameters}`);
	}
	return table;
};

const buildLastCardReviewTable = (gameId, parameters, { state, screen }) => {
	const { areas, cards, seatCount } = readLastCardReviewInputs(parameters);
	const effectState =
		{
			suit: JOKER_KIND_ID,
			remove: QUEEN_KIND,
			queen: QUEEN_KIND,
			"special-miss": KING_KIND,
			jack: JACK_KIND,
			king: KING_KIND,
			reverse: ACE_KIND,
		}[state] ?? parameters.get(readForestParameterNames().card);
	const face =
		parameters.get(readForestParameterNames().face) ??
		parameters.get(readForestParameterNames().card) ??
		(!effectState ? config.cardReviews.defaultFace : null);
	const wanted = face ? faceIds[face] : null;
	const needsQuestion = state && !["choose", "joker-ready"].includes(state);
	const position = buildReviewPosition(reviewGames[gameId], parameters, {
		cards,
		areas,
		seatCount,
		selectOpening: ({ engine, draft, inputs }) =>
			findReviewOpening({
				engine,
				draft,
				inputs,
				parameters,
				state,
				wanted,
				effectState,
				needsQuestion,
			}),
	});
	if (screen === PAGE_SCREEN.end)
		return buildScriptedEnd(position.table, reviewGames[gameId], {
			cards,
			end: parameters.get(readForestParameterNames().end) ?? END_REVIEW.early,
			outcome:
				parameters.get(readForestParameterNames().outcome) ??
				(seatCount === SHARED_SECOND_SEATS
					? END_OUTCOME.sharedSecond
					: END_OUTCOME.one),
		});
	if (needsQuestion && state !== "played") applyReviewState(position, state);
	return position.table;
};

const buildReviewTable = (gameId, parameters) => {
	const state = parameters.get(readForestParameterNames().state),
		screen = parameters.get(readForestParameterNames().screen);
	if (gameId === GAME.flash) return buildFlashReviewPosition(parameters);
	if (cycleReviewStates.includes(state))
		return buildCycleReview(reviewGames[gameId], parameters, reviewCards);
	if (gameId !== GAME.lastCard)
		return buildDeferredReviewTable(gameId, parameters, screen);
	return buildLastCardReviewTable(gameId, parameters, { state, screen });
};

export const buildTableReviewRecords = () => {
	areaOrder = forest.parts.map((parameters) => parameters.id);
	const defaultFaces = new Set([...Object.values(config.cardReviews.faces)]);
	faceAreas = new Set(
		forest.cards
			.filter((card) => defaultFaces.has(card.id))
			.map((card) => card.area),
	);
	reviewAreas = areaOrder.filter((area) => faceAreas.has(area));
	reviewCards = forest.cards.filter((card) => faceAreas.has(card.area));
	stressAreas = new Map(
		stressFaceNames.map((face) => [
			face,
			forest.cards.find((card) => card.id === faceIds[face]).area,
		]),
	);
};

export const buildReviewTables = (rows) => {
	const groups = {};
	for (const { page, state: address } of rows) {
		const parameters = new URLSearchParams(address);
		const gameId =
			parameters.get(readForestParameterNames().game) ?? GAME.lastCard;
		if (
			gameId !== GAME.lastCard &&
			!parameters.has(readForestParameterNames().state) &&
			parameters.get(readForestParameterNames().screen) !== PAGE_SCREEN.end
		)
			continue;
		if (
			page !== HOME_ADDRESS ||
			!Object.hasOwn(reviewGames, gameId) ||
			parameters.has(readForestParameterNames().step) ||
			parameters.get(readForestParameterNames().screen) === PAGE_SCREEN.setup ||
			!listTableAddressParameters(readForestParameterNames()).some(
				(name) =>
					name !== readForestParameterNames().game && parameters.has(name),
			)
		)
			continue;
		const table = buildReviewTable(gameId, parameters);
		let group = groups[gameId];
		if (group === null || group === undefined) {
			group = { fields: {}, positions: {} };
			groups[gameId] = group;
		}
		parameters.sort();
		const key = gameId === GAME.lastCard ? address : parameters.toString();
		group.positions[key] = buildPackedReviewPosition(table, group.fields);
	}
	return Object.fromEntries(
		Object.entries(groups).map(([gameId, group]) => [
			REVIEW_PART_PREFIX + gameId,
			formatPackedJson(group),
		]),
	);
};
