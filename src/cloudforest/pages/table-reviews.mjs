// Build-time table positions. Play the same legal actions as the controls, then
// share identical checkpoint fields between addresses in each game's review part.
import { MILLISECONDS_PER_SECOND } from "../../shared/consts/time.mjs";
import { JOKER_KIND_ID } from "../engine/deck/deck-vocabulary.mjs";
import { constants, gzipSync } from "node:zlib";
import { buildCycleReview, cycleReviewStates } from "./cycle-review.mjs";
import {
	advanceReviewTable,
	findReviewAction,
	pickReviewAnswer,
	buildReviewPosition,
} from "./review-position.mjs";
import { buildLadderReviewPosition } from "./ladder-review.mjs";
import { buildCollectReviewPosition } from "./collect-review.mjs";
import { collectGame, buildTableEngine } from "../features/table/table.mjs";
import { ladderGame } from "./scheduled-rules.mjs";
import { buildScriptedEnd } from "./scripted-end.mjs";
import { buildSeededRandom } from "../../shared/adapters/build-seeded-random.mjs";
import { forest, ruleBook, faceIds } from "./page-data.mjs";
import { config } from "./page-settings.mjs";
import { findPlayer, seats as configuredSeats } from "./content.mjs";
import { buildSeatsForTable } from "../engine/table-seats.mjs";
import { lastCardGame } from "./scheduled-rules.mjs";
import { spokenWay } from "../engine/offer.mjs";
import {
	STATE_RESULT,
	VERDICT_RIGHT,
	VERDICT_WRONG,
	GAME,
} from "../consts/game-vocabulary.mjs";

const REVIEW_QUEEN = "queen";

const modules = {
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
		return buildCycleReview(modules[gameId], parameters, reviewCards);
	if (gameId !== GAME.lastCard) {
		if (screen === "end") {
			const { table } = buildReviewPosition(modules[gameId], parameters, {
				cards: reviewCards,
			});
			return buildScriptedEnd(table, modules[gameId], {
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
		game: modules[gameId],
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
		(!effectState ? "when8" : null);
	const wanted = face ? faceIds[face] : null;
	const findCard = (id) => cards.find((card) => card.id === id);
	let now = 0,
		table;
	const readLegalActions = () => engine.listLegalActions(table);
	const applyReviewMove = (type, fields = {}) => {
		const action = findReviewAction(readLegalActions(), type, fields);
		if (!action)
			throw new Error(
				"Review " + parameters + " has no " + type + " in " + table.phase,
			);
		table = advanceReviewTable(engine, table, action, now).table;
	};
	const advance = (action) =>
		advanceReviewTable(engine, table, action, now).table;
	const needsQuestion = state && !["choose", "joker-ready"].includes(state);
	for (let seed = 0; seed < SEED_SEARCH_LIMIT; seed++) {
		table = engine.start(draft, {
			now,
			seed,
			tableId: "review-" + gameId,
		}).table;
		if (!table)
			throw new Error("Unavailable review " + gameId + " " + parameters);
		if (parameters.has("turn") && table.turnSeat !== parameters.get("turn"))
			continue;
		if (
			state === "joker-ready" &&
			!readLegalActions().some(
				(action) =>
					action.type === "play" &&
					table.cardPlaces[action.id].kind === JOKER_KIND_ID,
			)
		)
			continue;
		if (!needsQuestion) break;
		const previews = readLegalActions()
			.filter((action) => action.type === "play")
			.filter((action) => {
				const place = table.cardPlaces[action.id];
				return (
					(!effectState || place.kind === effectState) &&
					(!wanted || table.cardQuestions[action.id] === wanted)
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
			throw new Error("No review question for " + parameters);
	}
	const outcome =
		state === VERDICT_WRONG || state === "special-miss"
			? VERDICT_WRONG
			: VERDICT_RIGHT;
	const pickAnswer = (outcome) =>
		pickReviewAnswer(
			() => table,
			findCard(table.question.id),
			outcome,
			applyReviewMove,
		);
	if (screen === "end")
		return buildScriptedEnd(table, modules[gameId], {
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
		if (draft.way === spokenWay) {
			applyReviewMove("show");
			applyReviewMove("mark", { outcome: VERDICT_RIGHT });
		} else {
			pickAnswer(VERDICT_RIGHT);
			applyReviewMove("confirm");
		}
		applyReviewMove("next");
	}
	if (state === "played") return table;
	if (state?.startsWith("signal")) {
		now +=
			table.answerLeftMs -
			Number(state.slice("signal".length)) * MILLISECONDS_PER_SECOND;
		applyReviewMove("clock");
		return table;
	}
	if (state === "late") {
		now += table.answerLeftMs;
		applyReviewMove("clock");
		return table;
	}
	if (draft.way === spokenWay) {
		const cover = { paused: "pause", away: "hide" }[state];
		if (cover) {
			applyReviewMove(cover);
			return table;
		}
		applyReviewMove("show");
		if (state !== "shown") applyReviewMove("mark", { outcome: outcome });
		return table;
	}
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
		applyReviewMove("confirm");
	const cover = {
		paused: "pause",
		away: "hide",
		back: "hide",
		slept: "sleep",
		resumed: "pause",
	}[state];
	if (cover) applyReviewMove(cover);
	if (state === "back") applyReviewMove("visible");
	if (state === RESUMED_STATE) applyReviewMove("resume");
	return table;
}

export function buildPackedReviewPosition(table, fields) {
	return Object.fromEntries(
		Object.entries(table).map(([key, value]) => {
			let choices = fields[key];
			if (choices == null) {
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
			parameters.get("screen") !== "end"
		)
			continue;
		if (
			page !== "cloudforest/index.html" ||
			!Object.hasOwn(modules, gameId) ||
			parameters.has("step") ||
			parameters.get("screen") === "setup" ||
			!["state", "screen", "turn", "critter", SEATS_QUERY].some((key) =>
				parameters.has(key),
			)
		)
			continue;
		const table = buildReviewTable(gameId, parameters);
		let group = groups[gameId];
		if (group == null) {
			group = { fields: {}, positions: {} };
			groups[gameId] = group;
		}
		parameters.sort();
		const key = gameId === GAME.lastCard ? address : parameters.toString();
		group.positions[key] = buildPackedReviewPosition(table, group.fields);
	}
	return Object.fromEntries(
		Object.entries(groups).map(([gameId, group]) => [
			"review-" + gameId,
			gzipSync(JSON.stringify(group), {
				level: constants.Z_BEST_COMPRESSION,
			}).toString("base64"),
		]),
	);
}
