// Cloud Forest cases for physical places and question admission.
import { startPageInputs } from "../../../../../../../src/cloudforest/build/page-inputs.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildSeededRandom } from "../../../../../../../src/shared/adapters/build-seeded-random.mjs";
import { buildSeatAnswerCounts as countSeatAnswers } from "../../../../../../../src/cloudforest/features/table/engine/questions/answer-counts.mjs";
import {
	config,
	deck,
} from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { findGameRules as rules } from "../../../../../../../src/cloudforest/build/content/rules.mjs";
import {
	requireAdmissibleQuestions,
	findQuestionCandidates as questionCandidates,
	buildQuestionAttempt,
	applyQuestionVerdict,
	requireValidQuestionLedger,
} from "../../../../../../../src/cloudforest/features/table/engine/questions/question-ledger.mjs";
import { buildCardPlace as cardPlace } from "../../../../../../../src/cloudforest/features/table/engine/deck/card-places.mjs";
import { dealOpeningHands } from "../../../../../../../src/cloudforest/features/table/engine/deck/card-deck.mjs";
import { applyQuestionBinding } from "../../../../../../../src/cloudforest/features/table/engine/questions/question-ledger.mjs";
import { lastCardGame } from "../../../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { ladderGame as ladder } from "../../../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { card } from "../../../../../../support/cloudforest/fixtures.mjs";
import { startBoardGame } from "../../../../../../support/cloudforest/board-game-position.mjs";

startPageInputs();

const question = (id, area = "storage", band = "low", pointer = id) => ({
	id,
	area,
	band,
	rests_on: [pointer],
});
const place = (rank = "2") =>
	cardPlace(
		{ id: "place-1", rank, caption: "storage", suit: "cone", effect: "skip" },
		deck,
	);
const bands = () => rules("last-card").answerBandsByType;
const ledger = (...questions) => requireAdmissibleQuestions(questions);
const options = (seat) => ({
	seat,
	bands: bands(),
	random: buildSeededRandom(87),
});
function judge(previous, id, outcome, seat = "north") {
	const opened = buildQuestionAttempt(previous, place(), options(seat));
	assert.equal(opened.attempt.questionId, id);
	return applyQuestionVerdict(opened.ledger, outcome);
}

describe("Physical places and question admission", () => {
	it("1.01 binds only on selection, using the chosen caption and type", () => {
		const physical = place();
		const admitted = ledger(
			question("other", "networking"),
			question("hard", "storage", "ace"),
			question("simple"),
		);
		assert.equal(physical.questionId, undefined);
		assert.equal(
			buildQuestionAttempt(admitted, physical, options("north")).attempt
				.questionId,
			"simple",
		);
	});
	it("1.02 a moved place keeps its ID and binds again for its new owner", () => {
		const hands = { north: [place()], south: [] };
		const first = buildQuestionAttempt(
			ledger(question("a"), question("b")),
			hands.north[0],
			options("north"),
		);
		hands.south.push(hands.north.shift());
		const second = buildQuestionAttempt(
			applyQuestionVerdict(first.ledger, "wrong"),
			hands.south[0],
			options("south"),
		);
		assert.equal(second.attempt.placeId, first.attempt.placeId);
		assert.notEqual(second.attempt.questionId, first.attempt.questionId);
		assert.equal(second.attempt.seat, "south");
	});
	it("1.03 number, courts, ace and joker resolve to simple, middle, hard and hard", () => {
		assert.deepEqual(
			["2", "J", "Q", "K", "A", "joker"].map((rank) => place(rank).type),
			["simple", "middle", "middle", "middle", "hard", "hard"],
		);
		assert.equal(place("7").printedBand, "low");
		assert.equal(place("8").printedBand, "middle");
		assert.equal(place("joker").suit, undefined);
		assert.ok(deck.jokerPictureIds.includes(place("joker").artId));
	});
	it("a low card takes the nearest higher band in its own area", () => {
		const admitted = ledger(
			question("ace", "storage", "ace"),
			question("decoy", "networking", "low"),
			question("middle", "storage", "middle"),
		);
		assert.deepEqual(
			questionCandidates(admitted, place(), options("north")).map(
				(row) => row.id,
			),
			["middle"],
		);
	});

	it("a middle card takes a lower band before a higher one", () => {
		const admitted = ledger(
			question("court", "storage", "court"),
			question("low", "storage", "low"),
		);
		assert.deepEqual(
			questionCandidates(admitted, place("8"), options("north")).map(
				(row) => row.id,
			),
			["low"],
		);
	});

	it("two questions cannot share an ID even with different evidence", () => {
		assert.throws(
			() =>
				ledger(
					question("same", "storage", "low", "first"),
					question("same", "storage", "ace", "second"),
				),
			/Question ID is missing or repeated: same/,
		);
	});

	it("1.04 a remapped band changes the candidate pool, leaving type and effect intact", () => {
		const physical = place("J");
		const admitted = ledger(
			question("court", "storage", "court"),
			question("ace", "storage", "ace"),
		);
		const ids = (answerBands) =>
			questionCandidates(admitted, physical, { bands: answerBands }).map(
				(row) => row.id,
			);
		assert.deepEqual(ids(bands()), ["court"]);
		assert.deepEqual(ids({ ...bands(), middle: ["ace"] }), ["ace"]);
		assert.deepEqual([physical.type, physical.effect], ["middle", "skip"]);
	});
	it("1.05 fresh questions are offered before returns for either verdict", () => {
		let admitted = judge(ledger(question("miss")), "miss", "wrong");
		admitted = requireAdmissibleQuestions(
			[...Object.values(admitted.questions), question("fresh")],
			admitted.attempts,
		);
		assert.deepEqual(
			questionCandidates(admitted, place(), options("north")).map(
				(row) => row.id,
			),
			["fresh"],
		);
		admitted = judge(admitted, "fresh", "right");
		assert.deepEqual(
			questionCandidates(admitted, place(), options("north")).map(
				(row) => row.id,
			),
			["miss", "fresh"],
		);
		assert.deepEqual(
			questionCandidates(
				judge(admitted, "miss", "right"),
				place(),
				options("north"),
			).map((row) => row.id),
			["fresh"],
		);
	});
	it("1.06 the oldest eligible missed opening returns first", () => {
		let admitted = judge(ledger(question("z")), "z", "late");
		admitted = requireAdmissibleQuestions(
			[...Object.values(admitted.questions), question("a")],
			admitted.attempts,
		);
		admitted = judge(admitted, "a", "wrong");
		judge(admitted, "z", "right");
	});
	it("1.07 a repeated miss remains eligible after each pass", () => {
		const admitted = judge(
			judge(ledger(question("a")), "a", "wrong"),
			"a",
			"late",
			"south",
		);
		assert.equal(
			buildQuestionAttempt(admitted, place(), options("north")).attempt
				.questionId,
			"a",
		);
		assert.deepEqual(
			admitted.attempts.map(({ seat, outcome }) => [seat, outcome]),
			[
				["north", "wrong"],
				["south", "late"],
			],
		);
		assert.deepEqual(
			countSeatAnswers([{ id: "north" }, { id: "south" }], admitted.attempts),
			{
				north: { rightAnswers: 0, missedAnswers: 1 },
				south: { rightAnswers: 0, missedAnswers: 1 },
			},
		);
	});
	it("an open question blocks another until its verdict", () => {
		const opened = buildQuestionAttempt(
			ledger(question("a"), question("b")),
			place(),
			{ ...options("north"), random: () => 0 },
		);
		assert.equal(opened.attempt.questionId, "a");
		assert.deepEqual(
			questionCandidates(opened.ledger, place(), options("south")),
			[],
		);
		assert.equal(
			buildQuestionAttempt(opened.ledger, place(), options("south")),
			null,
		);
		const judged = applyQuestionVerdict(opened.ledger, "wrong");
		assert.deepEqual(
			questionCandidates(judged, place(), options("south")).map(({ id }) => id),
			["b"],
		);
	});

	it("a verdict must belong to one open question and use a known outcome", () => {
		const initial = ledger(question("a"));
		assert.throws(
			() => applyQuestionVerdict(initial, "right"),
			/No open attempt for verdict right/,
		);
		const opened = buildQuestionAttempt(initial, place(), options("north"));
		assert.throws(
			() => applyQuestionVerdict(opened.ledger, "unknown"),
			/No open attempt for verdict unknown/,
		);
		const judged = applyQuestionVerdict(opened.ledger, "right");
		assert.throws(
			() => applyQuestionVerdict(judged, "wrong"),
			/No open attempt for verdict wrong/,
		);
		assert.equal(opened.ledger.attempts[0].outcome, null);
		assert.equal(judged.attempts[0].outcome, "right");
	});

	it("a question must have distinct evidence of its own", () => {
		assert.throws(
			() => ledger({ ...question("a"), rests_on: [] }),
			/Question evidence is missing or shared: a/,
		);
		assert.throws(
			() => ledger({ ...question("a"), rests_on: ["line", "line"] }),
			/Question evidence is missing or shared: a/,
		);
		assert.throws(
			() =>
				ledger(
					question("a", "storage", "low", "line"),
					question("b", "storage", "low", "line"),
				),
			/Question evidence is missing or shared: b/,
		);
	});

	it("a saved pass admits each question once and keeps only its final opening pending", () => {
		const admitted = ledger(question("a"), question("b"));
		const attempt = (questionId, outcome) => ({
			questionId,
			outcome,
			placeId: "place-1",
			seat: "north",
			choices: [],
		});
		const verify = (attempts) =>
			requireValidQuestionLedger({ ...admitted, attempts }, (rule) => {
				throw new Error(rule);
			});
		assert.doesNotThrow(() =>
			verify([attempt("a", "wrong"), attempt("b", null)]),
		);
		assert.throws(
			() => verify([attempt("a", "wrong"), attempt("a", "right")]),
			/fresh-first/,
		);
		assert.throws(
			() => verify([attempt("a", null), attempt("b", "right")]),
			/verdict/,
		);
		assert.throws(
			() => verify([attempt("absent", "right")]),
			/question supply/,
		);
	});

	it("1.09 both hand starts deal the shared count and emit receipts in starter order", () => {
		for (const id of ["last-card", "ladder"]) {
			const stock = Array.from({ length: 12 }, (_, index) => id + "-" + index);
			const result = dealOpeningHands({
				stock,
				seats: ["north", "south"],
				starter: "south",
				handSize: config.handSize,
			});
			assert.deepEqual(
				result.hands.south,
				stock.filter((_, index) => index % 2 === 0),
			);
			assert.deepEqual(
				result.hands.north,
				stock.filter((_, index) => index % 2 === 1),
			);
			assert.deepEqual(
				result.receipts,
				stock.map((placeId, index) => ({
					placeId,
					seat: index % 2 ? "north" : "south",
				})),
			);
		}
	});
});

const supplyBands = {
	simple: ["low", "middle"],
	middle: ["court"],
	hard: ["ace"],
};

it("CS.03 an ace place steps down to court, middle, then low as free questions run out", () => {
	const questions = ["court", "middle", "low"].map((band) =>
		card(band, { band }),
	);
	const ledger = requireAdmissibleQuestions(questions);
	const place = {
		id: "ace",
		caption: "one",
		type: "hard",
		printedBand: "ace",
	};
	for (const questionId of ["court", "middle", "low"]) {
		assert.deepEqual(
			questionCandidates(ledger, place, { bands: supplyBands }).map(
				(question) => question.id,
			),
			[questionId],
		);
		ledger.attempts.push({
			questionId,
			placeId: "ace",
			seat: "seat-0",
			outcome: "right",
		});
	}
});

it("CS.03 a joker with no ace binds the next free court question", () => {
	const ledger = requireAdmissibleQuestions([
		card("middle", { band: "middle" }),
		card("court", { band: "court" }),
	]);
	const joker = { id: "joker", caption: "one", type: "hard" };
	assert.deepEqual(
		questionCandidates(ledger, joker, { bands: supplyBands }).map(
			(question) => question.id,
		),
		["court"],
	);
});

it("CS.04 played questions return only after all unplayed questions, irrespective of verdict", () => {
	const questions = ["low-1", "low-2", "low-3"].map((id) => card(id));
	const ledger = requireAdmissibleQuestions(questions, [
		{
			questionId: "low-1",
			placeId: "used",
			seat: "seat-0",
			outcome: "right",
		},
		{
			questionId: "low-2",
			placeId: "used",
			seat: "seat-1",
			outcome: "wrong",
		},
	]);
	const place = {
		id: "next",
		caption: "one",
		type: "simple",
		printedBand: "low",
	};
	const candidates = () =>
		questionCandidates(ledger, place, { bands: supplyBands }).map(
			(question) => question.id,
		);
	assert.deepEqual(candidates(), ["low-3"]);
	ledger.attempts.push({
		questionId: "low-3",
		placeId: "used",
		seat: "seat-2",
		outcome: "right",
	});
	assert.deepEqual(candidates(), ["low-1", "low-2", "low-3"]);
});

for (const rule of [lastCardGame, ladder]) {
	it(
		rule.id +
			" binds an ace to court, middle and low across areas as each band runs out",
		() => {
			const cards = ["court", "middle", "low"].map((band, i) =>
				card(band, { band, area: i ? "one" : "two" }),
			);
			const { table } = startBoardGame(rule, {
				areas: ["one", "two"],
				count: 5,
				cards,
			});
			table.ledger = requireAdmissibleQuestions(cards);
			table.cardQuestions = {};
			const aces = Object.values(table.cardPlaces).filter(
				(face) => face.kind === "ace",
			);
			for (const [index, question] of cards.entries()) {
				applyQuestionBinding(table, aces[index].id, () => 0);
				assert.equal(table.cardQuestions[aces[index].id], question.id);
			}
		},
	);
}
