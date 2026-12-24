// Legal moves on the generated deck keep gallery positions reachable in live play.
import { MILLISECONDS_PER_SECOND } from "../../shared/consts/time.mjs";
import { ANSWERS_ALOUD } from "../consts/game-vocabulary.mjs";
import { VERDICT_RIGHT } from "../consts/game-vocabulary.mjs";
import { buildSeededRandom } from "../../shared/adapters/build-seeded-random.mjs";
import { forest, ruleBook } from "./page-data.mjs";
import { SEATS, findSeatedPlayer } from "./content.mjs";
import { findDefaultOfferCount, selectedOffer } from "../engine/offer.mjs";
import { seatsForTable } from "../engine/table-seats.mjs";
import { createTableEngine } from "../features/table/table.mjs";

const HEIGHT_PARAM = "height";
const SERVICES_PARAM = "services";

export const COVER_STATES = ["paused", "away", "back", "slept"];

export function advanceReviewTable(engine, table, action, now) {
	return engine.step(table, {
		...action,
		tableId: table.tableId,
		revision: table.revision,
		now,
	});
}

export function findReviewAction(readLegalActions, type, fields) {
	return readLegalActions.find(
		(action) =>
			action.type === type &&
			Object.entries(fields).every(([key, value]) => action[key] === value),
	);
}

export function pickReviewAnswer(table, source, outcome, move) {
	if (outcome !== VERDICT_RIGHT)
		move("pick", {
			choice: table().question.choices.find(
				(choice) => !source.right.includes(choice),
			),
		});
	const question = table().question;
	for (const choice of source.right.slice(
		0,
		question.required - question.picks.length,
	))
		move("pick", { choice });
}

export function buildReviewPosition(game, params, options = {}) {
	const rule = ruleBook.games[game.id];
	const PARAM_SEATS = "seats";
	const count = Number(params.get(PARAM_SEATS) ?? SEATS.length);
	const animals = Array.from(
		{ length: count },
		(_, slot) => findSeatedPlayer(slot)?.animal,
	);
	const seats = seatsForTable(count, animals);
	const engine = createTableEngine({
		game,
		rule,
		shared: ruleBook.shared,
		seeded: buildSeededRandom,
		cards: options.cards ?? forest.cards,
		areaOrder: forest.parts.map((p) => p.id),
		fingerprint: forest.fingerprint,
	});
	const offer = selectedOffer({
		rule,
		cards: options.cards ?? forest.cards,
		seats: count,
		answerSeconds: ruleBook.shared.timer.chosen,
		game,
	});
	const draft = {
		game: game.id,
		seats,
		way: params.get("answers") ?? rule.ways[0],
		answerSeconds: ruleBook.shared.timer.chosen,
		...(rule.heights && {
			height: Number(
				params.get(HEIGHT_PARAM) ?? findDefaultOfferCount(rule, offer),
			),
		}),
		...(rule.listKits && {
			services: Number(
				params.get(SERVICES_PARAM) ?? findDefaultOfferCount(rule, offer),
			),
		}),
	};
	let now = 0;
	const inputs = { seed: options.seed ?? 0, tableId: "review-" + game.id, now };
	let { table } = engine.start(draft, inputs);
	if (!table) throw new Error("Unavailable review " + game.id + " " + params);
	const readLegalActions = (type) =>
		engine.legalActions(table).filter((action) => action.type === type);
	function move(type, fields = {}, elapsed = 0) {
		const action = findReviewAction(engine.legalActions(table), type, fields);
		if (!action)
			throw new Error(
				"No " + type + " for " + game.id + " " + params + " in " + table.phase,
			);
		now += elapsed;
		const next = advanceReviewTable(engine, table, action, now);
		if (next.table === table) throw new Error("Rejected review move " + type);
		table = next.table;
		return next.events;
	}
	function answer(outcome) {
		if (outcome === "late") return move("clock", {}, table.answerLeftMs);
		if (table.question.mode === ANSWERS_ALOUD) {
			move("show");
			return move("mark", { outcome });
		}
		const source = (options.cards ?? forest.cards).find(
			(card) => card.id === table.question.id,
		);
		pickReviewAnswer(() => table, source, outcome, move);
		return move("confirm");
	}
	function cover(state) {
		for (const type of {
			paused: ["pause"],
			away: ["hide"],
			back: ["hide", "visible"],
			slept: ["sleep", "wake"],
		}[state] ?? [])
			move(type);
		return table;
	}
	function advanceToFirstWarning() {
		move(
			"clock",
			{},
			table.answerLeftMs -
				ruleBook.shared.timer.signals[0] * MILLISECONDS_PER_SECOND,
		);
		return table;
	}
	return {
		cover,
		firstWarning: advanceToFirstWarning,
		canRestore: () => engine.validate(table),
		get table() {
			return table;
		},
		actions: readLegalActions,
		move,
		answer,
	};
}
