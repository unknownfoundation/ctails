// Legal moves on the generated deck keep gallery positions reachable in live play.
import { MILLISECONDS_PER_SECOND } from "../../../shared/consts/time.mjs";
import {
	ANSWERS_ALOUD,
	VERDICT_LATE,
	ACTION_PAUSE,
	ACTION_HIDE,
	ACTION_SLEEP,
	ACTION_VISIBLE,
	ACTION_WAKE,
	ACTION_CLOCK,
	ACTION_PICK,
	ACTION_CONFIRM,
	ACTION_SHOW,
	ACTION_MARK,
	COVER_PAUSED,
	COVER_SLEPT,
} from "../../consts/game-vocabulary.mjs";
import { VERDICT_RIGHT } from "../../consts/game-vocabulary.mjs";
import { buildSeededRandom } from "../../../shared/adapters/build-seeded-random.mjs";
import { forest, ruleBook } from "../content/page-data.mjs";
import { configuredSeats, findSeatedPlayer } from "../content/content.mjs";
import {
	findDefaultOfferCount,
	resolveSelectedOffer,
} from "../../engine/offer.mjs";
import { buildSeatsForTable } from "../../engine/table-seats.mjs";
import { buildTableEngine } from "../../features/table/table.mjs";

const HEIGHT_PARAM = "height";
const SERVICES_PARAM = "services";

export const coverStates = [COVER_PAUSED, "away", "back", COVER_SLEPT];

export function advanceReviewTable({ engine, table, action, now }) {
	return engine.applyTableAction(table, {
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

export function pickReviewAnswer({ table, source, outcome, move }) {
	if (outcome !== VERDICT_RIGHT)
		move(ACTION_PICK, {
			choice: table().question.choices.find(
				(choice) => !source.right.includes(choice),
			),
		});
	const question = table().question;
	for (const choice of source.right.slice(
		0,
		question.required - question.picks.length,
	))
		move(ACTION_PICK, { choice });
}

export function buildReviewPosition(game, parameters, options = {}) {
	const rule = ruleBook.games[game.id];
	const PARAM_SEATS = "seats";
	const count = Number(parameters.get(PARAM_SEATS) ?? configuredSeats.length);
	const animals = Array.from(
		{ length: count },
		(_value, slot) => findSeatedPlayer(slot)?.animal,
	);
	const seats = buildSeatsForTable(count, animals);
	const engine = buildTableEngine({
		game,
		rule,
		shared: ruleBook.shared,
		seeded: buildSeededRandom,
		cards: options.cards ?? forest.cards,
		areaOrder: forest.parts.map((part) => part.id),
		fingerprint: forest.fingerprint,
	});
	const offer = resolveSelectedOffer({
		rule,
		cards: options.cards ?? forest.cards,
		seats: count,
		answerSeconds: ruleBook.shared.timer.chosen,
		game,
	});
	const draft = {
		game: game.id,
		seats,
		way: parameters.get("answers") ?? rule.ways[0],
		answerSeconds: ruleBook.shared.timer.chosen,
		...(rule.heights && {
			height: Number(
				parameters.get(HEIGHT_PARAM) ?? findDefaultOfferCount(rule, offer),
			),
		}),
		...(rule.listKits && {
			services: Number(
				parameters.get(SERVICES_PARAM) ?? findDefaultOfferCount(rule, offer),
			),
		}),
	};
	let now = 0;
	const inputs = { seed: options.seed ?? 0, tableId: `review-${game.id}`, now };
	let { table } = engine.start(draft, inputs);
	if (!table) throw new Error(`Unavailable review ${game.id} ${parameters}`);
	const readLegalActions = (type) =>
		engine.listLegalActions(table).filter((action) => action.type === type);
	function applyReviewMove(type, fields = {}, elapsed = 0) {
		const action = findReviewAction(
			engine.listLegalActions(table),
			type,
			fields,
		);
		if (!action)
			throw new Error(
				"No " +
					type +
					" for " +
					game.id +
					" " +
					parameters +
					" in " +
					table.phase,
			);
		now += elapsed;
		const next = advanceReviewTable({ engine, table, action, now });
		if (next.table === table) throw new Error(`Rejected review move ${type}`);
		table = next.table;
		return next.events;
	}
	function answer(outcome) {
		if (outcome === VERDICT_LATE)
			return applyReviewMove(ACTION_CLOCK, {}, table.answerLeftMs);
		if (table.question.mode === ANSWERS_ALOUD) {
			applyReviewMove(ACTION_SHOW);
			return applyReviewMove(ACTION_MARK, { outcome });
		}
		const source = (options.cards ?? forest.cards).find(
			(card) => card.id === table.question.id,
		);
		pickReviewAnswer({
			table: () => table,
			source,
			outcome,
			move: applyReviewMove,
		});
		return applyReviewMove(ACTION_CONFIRM);
	}
	function applyReviewCover(state) {
		for (const type of {
			[COVER_PAUSED]: [ACTION_PAUSE],
			away: [ACTION_HIDE],
			back: [ACTION_HIDE, ACTION_VISIBLE],
			[COVER_SLEPT]: [ACTION_SLEEP, ACTION_WAKE],
		}[state] ?? [])
			applyReviewMove(type);
		return table;
	}
	function advanceToFirstWarning() {
		applyReviewMove(
			ACTION_CLOCK,
			{},
			table.answerLeftMs -
				ruleBook.shared.timer.signals[0] * MILLISECONDS_PER_SECOND,
		);
		return table;
	}
	return {
		cover: applyReviewCover,
		firstWarning: advanceToFirstWarning,
		canRestore: () => engine.isCheckpointValid(table),
		get table() {
			return table;
		},
		actions: readLegalActions,
		move: applyReviewMove,
		answer,
	};
}
