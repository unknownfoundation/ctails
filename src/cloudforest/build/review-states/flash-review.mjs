// Registered Flash scenes play legal picks on the same seeded opening board.
import { SIGNAL_30_STATE } from "../../consts/resource-addresses.mjs";
import {
	ACTION_CHOOSE,
	ACTION_NEXT,
	ACTION_SHOW,
	ANSWER_MODE_ALOUD,
	END_BOARD_EMPTY,
	PAGE_SCREEN,
	VERDICT_LATE,
	VERDICT_RIGHT,
	VERDICT_WRONG,
	ZONE_LAID,
} from "../../consts/game-vocabulary.mjs";
import { findFlashQuestionForSlot } from "../../engine/find-flash-question-for-slot.mjs";
import { calculateFlashPoints } from "../../features/table/table.mjs";
import { readForestParameterNames } from "../content/page-addresses.mjs";
import { forest } from "../content/page-data.mjs";
import { flashGame } from "./deferred-games.mjs";
import { listEndOutcomes } from "./end-reviews.mjs";
import { buildReviewPosition, coverStates } from "./review-position.mjs";
import { calculateScoreBands } from "./scripted-end.mjs";

const BOARD_SEED = 2037;

// The Flash question specimen exercises the longest clue that a legal opening pick can show.
const selectLongestClueSlot = (position, pages, reviewParameters) => {
	const {
		flash: { index, questions },
		pool,
		zones,
	} = position.table;
	const cards = new Map(forest.cards.map((card) => [card.id, card]));
	const findCard = (id) => cards.get(id);
	const calculateClueLength = (id) => {
		const slot = zones[ZONE_LAID].indexOf(id);
		const question = findFlashQuestionForSlot({
			board: index,
			questions,
			capacity: pool.length,
			slot,
			used: new Set(),
			card: findCard,
		});
		return pages[question].prompt.clue?.length ?? 0;
	};
	const byClue = position
		.actions(ACTION_CHOOSE)
		.map((action) => action.id)
		.sort(
			(first, second) =>
				calculateClueLength(second) - calculateClueLength(first),
		);
	if (!byClue.length)
		throw new Error(
			`Flash review has no matching question for ${reviewParameters}`,
		);
	return byClue[0];
};

// Play higher-value cards first so the final scoring turns have equal stakes.
const buildFlashEnding = (position, reviewParameters) => {
	const opening = position.table;
	const seatCount = opening.seats.length;
	const outcome = reviewParameters.get(readForestParameterNames().outcome);
	if (
		reviewParameters.get(readForestParameterNames().end) !== END_BOARD_EMPTY ||
		!listEndOutcomes(seatCount).includes(outcome)
	)
		throw new Error(`Unreachable Flash end ${reviewParameters}`);
	const bands = calculateScoreBands(seatCount, outcome);
	const turns = opening.zones[ZONE_LAID].length * opening.flash.total;
	const remaining = new Map(
		opening.seats.map(({ id }) => [id, turns / seatCount]),
	);
	const goal = new Map(
		opening.seats.map(({ id }, index) => [
			id,
			Math.max(...bands) - bands[index],
		]),
	);
	const records = new Map(forest.cards.map((record) => [record.id, record]));
	while (!position.table.endReason) {
		const table = position.table;
		const calculateCardPoints = ({ id }) =>
			calculateFlashPoints(
				records.get(table.flash.questions[table.zones[ZONE_LAID].indexOf(id)]),
				table.rules.game,
			);
		const [choice] = position
			.actions(ACTION_CHOOSE)
			.sort(
				(first, second) =>
					calculateCardPoints(second) - calculateCardPoints(first),
			);
		const seat = table.turnSeat;
		position.move(ACTION_CHOOSE, { id: choice.id });
		position.answer(
			remaining.get(seat) <= goal.get(seat) ? VERDICT_RIGHT : VERDICT_WRONG,
		);
		remaining.set(seat, remaining.get(seat) - 1);
		position.move(ACTION_NEXT);
	}
	return position.table;
};

export const buildFlashReviewPosition = (reviewParameters) => {
	const state = reviewParameters.get(readForestParameterNames().state);
	const openingParameters = new URLSearchParams(reviewParameters);
	// Existing review addresses depict the spoken question, independently of setup's default.
	if (!openingParameters.has(readForestParameterNames().answers))
		openingParameters.set(
			readForestParameterNames().answers,
			ANSWER_MODE_ALOUD,
		);
	const position = buildReviewPosition(flashGame, openingParameters, {
		seed: BOARD_SEED,
	});
	const { move, answer } = position;
	if (
		reviewParameters.get(readForestParameterNames().screen) === PAGE_SCREEN.end
	) {
		if (
			reviewParameters.has(readForestParameterNames().end) ||
			reviewParameters.has(readForestParameterNames().outcome)
		)
			return buildFlashEnding(position, reviewParameters);
		while (!position.table.endReason) {
			move(ACTION_CHOOSE);
			answer(VERDICT_RIGHT);
			move(ACTION_NEXT);
		}
		return position.table;
	}
	if (state === "board-two") {
		const { length } = position.table.zones[ZONE_LAID];
		for (let turn = 0; turn < length; turn++) {
			move(ACTION_CHOOSE);
			answer(VERDICT_RIGHT);
			move(ACTION_NEXT);
		}
		return position.table;
	}
	if (state === "pick") return position.table;
	move(ACTION_CHOOSE, {
		id: selectLongestClueSlot(position, forest.pages, reviewParameters),
	});
	if (state === SIGNAL_30_STATE) return position.warning(state);
	if (coverStates.includes(state)) return position.cover(state);
	if (state === VERDICT_LATE) answer(VERDICT_LATE);
	if (state === "shown") move(ACTION_SHOW);
	if (state === "marked") answer(VERDICT_RIGHT);
	return position.table;
};
