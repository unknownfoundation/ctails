// Build-time table positions. Play the same legal actions as the controls, then
// share identical checkpoint fields between addresses in each game's review part.
import { MILLISECONDS_PER_SECOND } from "../../../shared/consts/time.mjs";
import { JOKER_KIND_ID } from "../../engine/deck/deck-vocabulary.mjs";
import { formatPackedJson } from "../../../shared/build/packed-parts.mjs";
import { buildCycleReview, cycleReviewStates } from "./cycle-review.mjs";
import {
	advanceReviewTable,
	findReviewAction,
	pickReviewAnswer,
	buildReviewPosition,
} from "./review-position.mjs";
import { buildLadderReviewPosition } from "./ladder-review.mjs";
import { buildCollectReviewPosition } from "./collect-review.mjs";
import { collectGame, buildTableEngine } from "../../features/table/table.mjs";
import { ladderGame } from "./deferred-rules.mjs";
import { buildScriptedEnd } from "./scripted-end.mjs";
import { buildSeededRandom } from "../../../shared/adapters/build-seeded-random.mjs";
import { forest, ruleBook, faceIds } from "../content/page-data.mjs";
import { config } from "../content/page-settings.mjs";
import { findPlayer, configuredSeats } from "../content/content.mjs";
import { buildSeatsForTable } from "../../engine/table-seats.mjs";
import { lastCardGame } from "./deferred-rules.mjs";
import {
	STATE_RESULT,
	VERDICT_RIGHT,
	VERDICT_WRONG,
	GAME,
	ANSWERS_ALOUD,
	VERDICT_LATE,
	ACTION_PAUSE,
	ACTION_HIDE,
	ACTION_SLEEP,
	ACTION_VISIBLE,
	ACTION_RESUME,
	ACTION_CLOCK,
	ACTION_CONFIRM,
	ACTION_SHOW,
	ACTION_MARK,
	ACTION_NEXT,
	ACTION_PLAY,
	PAGE_SCREEN,
	COVER_PAUSED,
	COVER_SLEPT,
} from "../../consts/game-vocabulary.mjs";

const REVIEW_QUEEN = "queen";
const DEFAULT_REVIEW_FACE = "when8";

const reviewGameRules = {
	[GAME.lastCard]: lastCardGame,
	ladder: ladderGame,
	collect: collectGame,
};
const queenState = REVIEW_QUEEN;
const RESUMED_STATE = "resumed";
const SEATS_QUERY = "seats";
const SEED_SEARCH_LIMIT = 4096;
const SHARED_SECOND_SEATS = 3;
let areaOrder, faceAreas, reviewAreas, reviewCards, stressAreas;

export function startTableReviews() {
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
		["clue", "explanation"].map((face) => [
			face,
			forest.cards.find((card) => card.id === faceIds[face]).area,
		]),
	);
}

export function buildReviewTable(gameId, parameters) {
	const state = parameters.get("state"),
		screen = parameters.get("screen");
	if (cycleReviewStates.includes(state))
		return buildCycleReview(reviewGameRules[gameId], parameters, reviewCards);
	if (gameId !== GAME.lastCard)
		return buildScheduledReviewTable(gameId, parameters, screen);
	return buildLastCardReviewTable(gameId, parameters, { state, screen });
}

function buildLastCardReviewTable(gameId, parameters, { state, screen }) {
	const { engine, draft, cards, seats } = buildLastCardReviewInputs(
		gameId,
		parameters,
	);
	const effectState =
		{
			suit: JOKER_KIND_ID,
			remove: REVIEW_QUEEN,
			queen: REVIEW_QUEEN,
			"special-miss": "king",
			jack: "jack",
			king: "king",
			reverse: "ace",
		}[state] ?? parameters.get("card");
	const face =
		parameters.get("face") ??
		parameters.get("card") ??
		(!effectState ? DEFAULT_REVIEW_FACE : null);
	const wanted = face ? faceIds[face] : null;
	const findCard = (id) => cards.find((card) => card.id === id);
	let now = 0,
		table;
	const readLegalActions = () => engine.listLegalActions(table);
	const applyReviewMove = (type, fields = {}) => {
		const action = findReviewAction(readLegalActions(), type, fields);
		if (!action)
			throw new Error(`Review ${parameters} has no ${type} in ${table.phase}`);
		table = advanceReviewTable({ engine, table, action, now }).table;
	};
	const needsQuestion = state && !["choose", "joker-ready"].includes(state);
	table = findReviewOpening({
		engine,
		draft,
		gameId,
		parameters,
		state,
		wanted,
		effectState,
		needsQuestion,
		now,
	});
	const outcome =
		state === VERDICT_WRONG || state === "special-miss"
			? VERDICT_WRONG
			: VERDICT_RIGHT;
	const pickAnswer = (answerOutcome) =>
		pickReviewAnswer({
			table: () => table,
			source: findCard(table.question.id),
			outcome: answerOutcome,
			move: applyReviewMove,
		});
	if (screen === PAGE_SCREEN.end)
		return buildScriptedEnd(table, reviewGameRules[gameId], {
			cards,
			end: parameters.get("end") ?? "early",
			outcome:
				parameters.get("outcome") ??
				(seats.length === SHARED_SECOND_SEATS ? "shared-second" : "one"),
		});
	if (!needsQuestion) return table;
	if (state === "suit" || state === "remove") {
		answerAndEnterEffect();
		return table;
	}
	function answerAndEnterEffect() {
		if (draft.way === ANSWERS_ALOUD) {
			applyReviewMove(ACTION_SHOW);
			applyReviewMove(ACTION_MARK, { outcome: VERDICT_RIGHT });
		} else {
			pickAnswer(VERDICT_RIGHT);
			applyReviewMove(ACTION_CONFIRM);
		}
		applyReviewMove(ACTION_NEXT);
	}
	applyReviewState({
		state,
		way: draft.way,
		outcome,
		pickAnswer,
		applyReviewMove,
		readTable: () => table,
		advanceClock: (elapsed) => {
			now += elapsed;
		},
	});
	return table;
}

export function buildPackedReviewPosition(table, fields) {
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
}

export function buildReviewTables(rows) {
	const groups = {};
	for (const { page, state: address } of rows) {
		const parameters = new URLSearchParams(address);
		const gameId = parameters.get("game") ?? GAME.lastCard;
		if (
			gameId !== GAME.lastCard &&
			!parameters.has("state") &&
			parameters.get("screen") !== PAGE_SCREEN.end
		)
			continue;
		if (
			page !== "cloudforest/index.html" ||
			!Object.hasOwn(reviewGameRules, gameId) ||
			parameters.has("step") ||
			parameters.get("screen") === PAGE_SCREEN.setup ||
			!["state", "screen", "turn", "critter", SEATS_QUERY].some((reviewKey) =>
				parameters.has(reviewKey),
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
			`review-${gameId}`,
			formatPackedJson(group),
		]),
	);
}

function buildScheduledReviewTable(gameId, parameters, screen) {
	if (screen === PAGE_SCREEN.end) {
		const { table } = buildReviewPosition(reviewGameRules[gameId], parameters, {
			cards: reviewCards,
		});
		return buildScriptedEnd(table, reviewGameRules[gameId], {
			cards: reviewCards,
			end: parameters.get("end") ?? "early",
			outcome:
				parameters.get("outcome") ??
				(table.seats.length === 1 ? "one-seat" : "one"),
		});
	}
	if (gameId === GAME.ladder) return buildLadderReviewPosition(parameters);
	return buildCollectReviewPosition(parameters);
}

function buildLastCardReviewInputs(gameId, parameters) {
	const value =
		parameters.get(SEATS_QUERY) ??
		(parameters.has("face") ? "2" : String(configuredSeats.length));
	const occupied = configuredSeats.slice(0, Number(value));
	const seats = buildSeatsForTable(
		occupied.length,
		occupied.map((row) => findPlayer(row.player)?.animal),
	);
	const rule = ruleBook.games[gameId];
	const stressArea = stressAreas.get(parameters.get("face"));
	const areas =
		stressArea && !faceAreas.has(stressArea)
			? areaOrder.filter((area) => faceAreas.has(area) || area === stressArea)
			: reviewAreas;
	const cards =
		areas === reviewAreas
			? reviewCards
			: forest.cards.filter((card) => areas.includes(card.area));
	const engine = buildTableEngine({
		cards,
		areaOrder: areas,
		game: reviewGameRules[gameId],
		rule,
		shared: ruleBook.shared,
		seeded: buildSeededRandom,
		fingerprint: forest.fingerprint,
	});
	const draft = {
		game: gameId,
		seats,
		areas,
		answerSeconds: ruleBook.shared.timer.chosen,
		way: parameters.get("answers") ?? rule.ways[0],
	};
	return { engine, draft, cards, seats };
}

function findReviewOpening({
	engine,
	draft,
	gameId,
	parameters,
	state,
	wanted,
	effectState,
	needsQuestion,
	now,
}) {
	let table;
	const readLegalActions = () => engine.listLegalActions(table);
	const advance = (action) =>
		advanceReviewTable({ engine, table, action, now }).table;
	for (let seed = 0; seed < SEED_SEARCH_LIMIT; seed++) {
		table = engine.start(draft, {
			now,
			seed,
			tableId: `review-${gameId}`,
		}).table;
		if (!table) throw new Error(`Unavailable review ${gameId} ${parameters}`);
		if (parameters.has("turn") && table.turnSeat !== parameters.get("turn"))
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
}

function applyReviewState({
	state,
	way,
	outcome,
	pickAnswer,
	applyReviewMove,
	readTable,
	advanceClock,
}) {
	if (state === "played") return;
	if (state?.startsWith("signal")) {
		advanceClock(
			readTable().answerLeftMs -
				Number(state.slice("signal".length)) * MILLISECONDS_PER_SECOND,
		);
		applyReviewMove(ACTION_CLOCK);
		return;
	}
	if (state === VERDICT_LATE) {
		advanceClock(readTable().answerLeftMs);
		applyReviewMove(ACTION_CLOCK);
		return;
	}
	if (way === ANSWERS_ALOUD) {
		const cover = { [COVER_PAUSED]: ACTION_PAUSE, away: ACTION_HIDE }[state];
		if (cover) {
			applyReviewMove(cover);
			return;
		}
		applyReviewMove(ACTION_SHOW);
		if (state !== "shown") applyReviewMove(ACTION_MARK, { outcome: outcome });
		return;
	}
	applyReviewPickState(state, { outcome, pickAnswer, applyReviewMove });
}

function applyReviewPickState(state, { outcome, pickAnswer, applyReviewMove }) {
	if (
		[
			"picked",
			VERDICT_RIGHT,
			VERDICT_WRONG,
			queenState,
			STATE_RESULT,
			"special-miss",
			"jack",
			"king",
			"reverse",
		].includes(state)
	)
		pickAnswer(outcome);
	if (
		[
			VERDICT_RIGHT,
			VERDICT_WRONG,
			queenState,
			STATE_RESULT,
			"special-miss",
			"jack",
			"king",
			"reverse",
		].includes(state)
	)
		applyReviewMove(ACTION_CONFIRM);
	const cover = {
		[COVER_PAUSED]: ACTION_PAUSE,
		away: ACTION_HIDE,
		back: ACTION_HIDE,
		[COVER_SLEPT]: ACTION_SLEEP,
		resumed: ACTION_PAUSE,
	}[state];
	if (cover) applyReviewMove(cover);
	if (state === "back") applyReviewMove(ACTION_VISIBLE);
	if (state === RESUMED_STATE) applyReviewMove(ACTION_RESUME);
}
