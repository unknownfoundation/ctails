// Cloud Forest cases for physical places and question admission.
import { startPageInputs } from "../../../../../../../src/cloudforest/build/page-inputs.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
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
import { card } from "../../../../../../fixtures/cloudforest/table-fixtures.mjs";
import { startBoardGame } from "../../../../../../fixtures/cloudforest/board-game-position.mjs";

const QUESTION_ID_MISSING_REPEATED_PATTERN =
	/Question ID is missing or repeated: same/;
const NO_OPEN_ATTEMPT_VERDICT_PATTERN = /No open attempt for verdict right/;
const NO_OPEN_ATTEMPT_VERDICT_EXPRESSION =
	/No open attempt for verdict unknown/;
const NO_OPEN_ATTEMPT_VERDICT_TEXT_PATTERN =
	/No open attempt for verdict wrong/;
const QUESTION_EVIDENCE_MISSING_SHARED_PATTERN =
	/Question evidence is missing or shared: a/;
const QUESTION_EVIDENCE_MISSING_SHARED_EXPRESSION =
	/Question evidence is missing or shared: b/;
const FRESH_FIRST_PATTERN = /fresh-first/;
const VERDICT_PATTERN = /verdict/;
const QUESTION_SUPPLY_PATTERN = /question supply/;

startPageInputs();

const question = ({ id, area = "storage", band = "low", pointer = id }) => ({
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
function judge({ previous, id, outcome, seat = "north" }) {
	const opened = buildQuestionAttempt(previous, place(), options(seat));
	assert.equal(opened.attempt.questionId, id);
	return applyQuestionVerdict(opened.ledger, outcome);
}

it("binds only on selection, using the chosen caption and type", () => {
	const physical = place();
	const admitted = ledger(
		question({ id: "other", area: "networking" }),
		question({ id: "hard", area: "storage", band: "ace" }),
		question({ id: "simple" }),
	);
	assert.equal(physical.questionId, undefined);
	assert.equal(
		buildQuestionAttempt(admitted, physical, options("north")).attempt
			.questionId,
		"simple",
	);
});
it("a moved place keeps its ID and binds again for its new owner", () => {
	const hands = { north: [place()], south: [] };
	const first = buildQuestionAttempt(
		ledger(question({ id: "a" }), question({ id: "b" })),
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
it("number, courts, ace and joker resolve to simple, middle, hard and hard", () => {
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
		question({ id: "ace", area: "storage", band: "ace" }),
		question({ id: "decoy", area: "networking", band: "low" }),
		question({ id: "middle", area: "storage", band: "middle" }),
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
		question({ id: "court", area: "storage", band: "court" }),
		question({ id: "low", area: "storage", band: "low" }),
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
				question({
					id: "same",
					area: "storage",
					band: "low",
					pointer: "first",
				}),
				question({
					id: "same",
					area: "storage",
					band: "ace",
					pointer: "second",
				}),
			),
		new RegExp(QUESTION_ID_MISSING_REPEATED_PATTERN),
	);
});

it("a remapped band changes the candidate pool, leaving type and effect intact", () => {
	const physical = place("J");
	const admitted = ledger(
		question({ id: "court", area: "storage", band: "court" }),
		question({ id: "ace", area: "storage", band: "ace" }),
	);
	const ids = (answerBands) =>
		questionCandidates(admitted, physical, { bands: answerBands }).map(
			(row) => row.id,
		);
	assert.deepEqual(ids(bands()), ["court"]);
	assert.deepEqual(ids({ ...bands(), middle: ["ace"] }), ["ace"]);
	assert.deepEqual([physical.type, physical.effect], ["middle", "skip"]);
});
it("fresh questions are offered before returns for either verdict", () => {
	let admitted = judge({
		previous: ledger(question({ id: "miss" })),
		id: "miss",
		outcome: "wrong",
	});
	admitted = requireAdmissibleQuestions(
		[...Object.values(admitted.questions), question({ id: "fresh" })],
		admitted.attempts,
	);
	assert.deepEqual(
		questionCandidates(admitted, place(), options("north")).map(
			(row) => row.id,
		),
		["fresh"],
	);
	admitted = judge({ previous: admitted, id: "fresh", outcome: "right" });
	assert.deepEqual(
		questionCandidates(admitted, place(), options("north")).map(
			(row) => row.id,
		),
		["miss", "fresh"],
	);
	assert.deepEqual(
		questionCandidates(
			judge({ previous: admitted, id: "miss", outcome: "right" }),
			place(),
			options("north"),
		).map((row) => row.id),
		["fresh"],
	);
});
it("the oldest eligible missed opening returns first", () => {
	let admitted = judge({
		previous: ledger(question({ id: "z" })),
		id: "z",
		outcome: "late",
	});
	admitted = requireAdmissibleQuestions(
		[...Object.values(admitted.questions), question({ id: "a" })],
		admitted.attempts,
	);
	admitted = judge({ previous: admitted, id: "a", outcome: "wrong" });
	judge({ previous: admitted, id: "z", outcome: "right" });
});
it("a repeated miss remains eligible after each pass", () => {
	const admitted = judge({
		previous: judge({
			previous: ledger(question({ id: "a" })),
			id: "a",
			outcome: "wrong",
		}),
		id: "a",
		outcome: "late",
		seat: "south",
	});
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
		ledger(question({ id: "a" }), question({ id: "b" })),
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
	const initial = ledger(question({ id: "a" }));
	assert.throws(
		() => applyQuestionVerdict(initial, "right"),
		new RegExp(NO_OPEN_ATTEMPT_VERDICT_PATTERN),
	);
	const opened = buildQuestionAttempt(initial, place(), options("north"));
	assert.throws(
		() => applyQuestionVerdict(opened.ledger, "unknown"),
		new RegExp(NO_OPEN_ATTEMPT_VERDICT_EXPRESSION),
	);
	const judged = applyQuestionVerdict(opened.ledger, "right");
	assert.throws(
		() => applyQuestionVerdict(judged, "wrong"),
		new RegExp(NO_OPEN_ATTEMPT_VERDICT_TEXT_PATTERN),
	);
	assert.equal(opened.ledger.attempts[0].outcome, null);
	assert.equal(judged.attempts[0].outcome, "right");
});

it("a question must have distinct evidence of its own", () => {
	assert.throws(
		() => ledger({ ...question({ id: "a" }), rests_on: [] }),
		new RegExp(QUESTION_EVIDENCE_MISSING_SHARED_PATTERN),
	);
	assert.throws(
		() => ledger({ ...question({ id: "a" }), rests_on: ["line", "line"] }),
		new RegExp(QUESTION_EVIDENCE_MISSING_SHARED_PATTERN),
	);
	assert.throws(
		() =>
			ledger(
				question({ id: "a", area: "storage", band: "low", pointer: "line" }),
				question({ id: "b", area: "storage", band: "low", pointer: "line" }),
			),
		new RegExp(QUESTION_EVIDENCE_MISSING_SHARED_EXPRESSION),
	);
});

it("a saved pass admits each question once and keeps only its final opening pending", () => {
	const admitted = ledger(question({ id: "a" }), question({ id: "b" }));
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
		new RegExp(FRESH_FIRST_PATTERN),
	);
	assert.throws(
		() => verify([attempt("a", null), attempt("b", "right")]),
		new RegExp(VERDICT_PATTERN),
	);
	assert.throws(
		() => verify([attempt("absent", "right")]),
		new RegExp(QUESTION_SUPPLY_PATTERN),
	);
});

it("both hand starts deal the shared count and emit receipts in starter order", () => {
	for (const id of ["last-card", "ladder"]) {
		const stock = Array.from({ length: 12 }, (_, index) => `${id}-${index}`);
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

const supplyBands = {
	simple: ["low", "middle"],
	middle: ["court"],
	hard: ["ace"],
};

it("an ace place steps down to court, middle, then low as free questions run out", () => {
	const questions = ["court", "middle", "low"].map((band) =>
		card(band, { band }),
	);
	const questionLedger = requireAdmissibleQuestions(questions);
	const targetPlace = {
		id: "ace",
		caption: "one",
		type: "hard",
		printedBand: "ace",
	};
	for (const questionId of ["court", "middle", "low"]) {
		assert.deepEqual(
			questionCandidates(questionLedger, targetPlace, {
				bands: supplyBands,
			}).map((currentQuestion) => currentQuestion.id),
			[questionId],
		);
		questionLedger.attempts.push({
			questionId,
			placeId: "ace",
			seat: "seat-0",
			outcome: "right",
		});
	}
});

it("a joker with no ace binds the next free court question", () => {
	const questionLedger = requireAdmissibleQuestions([
		card("middle", { band: "middle" }),
		card("court", { band: "court" }),
	]);
	const joker = { id: "joker", caption: "one", type: "hard" };
	assert.deepEqual(
		questionCandidates(questionLedger, joker, { bands: supplyBands }).map(
			(currentQuestion) => currentQuestion.id,
		),
		["court"],
	);
});

it("played questions return only after all unplayed questions, irrespective of verdict", () => {
	const questions = ["low-1", "low-2", "low-3"].map((id) => card(id));
	const questionLedger = requireAdmissibleQuestions(questions, [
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
	const targetPlace = {
		id: "next",
		caption: "one",
		type: "simple",
		printedBand: "low",
	};
	const candidates = () =>
		questionCandidates(questionLedger, targetPlace, { bands: supplyBands }).map(
			(currentQuestion) => currentQuestion.id,
		);
	assert.deepEqual(candidates(), ["low-3"]);
	questionLedger.attempts.push({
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
			for (const [index, currentQuestion] of cards.entries()) {
				applyQuestionBinding(table, aces[index].id, () => 0);
				assert.equal(table.cardQuestions[aces[index].id], currentQuestion.id);
			}
		},
	);
}
