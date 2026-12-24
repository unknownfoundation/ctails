// Cloud Forest cases for physical places and question admission.

import assert from "node:assert/strict";
import { it } from "node:test";
import {
	config,
	deck,
} from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { readPageInputs } from "../../../../../../../src/cloudforest/build/page-inputs.mjs";
import {
	ladderGame as ladder,
	lastCardGame,
} from "../../../../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { buildIndexedCardPlace } from "../../../../../../../src/cloudforest/engine/card-places.mjs";
import { buildSeatAnswerCounts as countSeatAnswers } from "../../../../../../../src/cloudforest/features/table/engine/questions/answer-counts.mjs";
import {
	applyQuestionBinding,
	applyQuestionVerdict,
	buildQuestionAttempt,
	findQuestionCandidates as questionCandidates,
	requireAdmissibleQuestions,
} from "../../../../../../../src/cloudforest/features/table/engine/questions/question-ledger.mjs";
import { buildSeededRandom } from "../../../../../../../src/shared/adapters/build-seeded-random.mjs";
import { startBoardGame } from "../../../../../../fixtures/cloudforest/board-game-position.mjs";
import {
	card,
	readFixtureGameRules as rules,
} from "../../../../../../fixtures/cloudforest/table-fixtures.mjs";

const QUESTION_ID_MISSING_REPEATED_PATTERN =
	/Question ID is missing or repeated: same/;

const QUESTION_EVIDENCE_MISSING_SHARED_PATTERN =
	/Question evidence is missing or shared: a/;

const QUESTION_EVIDENCE_MISSING_SHARED_EXPRESSION =
	/Question evidence is missing or shared: b/;

readPageInputs();

const question = ({ id, area = "storage", band = "low", pointer = id }) => ({
	id,
	area,
	band,
	rests_on: [pointer],
});

const place = (rank = "2") =>
	buildIndexedCardPlace(
		{
			rank,
			suit: "cone",
			...(rank === "joker" && { artId: deck.jokerPictureIds[0] }),
		},
		1,
		deck,
	);

const bands = () => rules("last-card").answerBandsByType;

const ledger = (...questions) => requireAdmissibleQuestions(questions);

const candidateOptions = {
	bands: bands(),
	accepts: (candidate) => candidate.area === "storage",
};

const options = (seat, previous, physical) => ({
	seat,
	random: buildSeededRandom(87),
	candidates: questionCandidates(previous, physical, candidateOptions),
	choices: () => [],
	answered: new Set(),
});

const judge = ({ previous, id, outcome, seat = "north" }) => {
	const physical = place();
	const opened = buildQuestionAttempt(
		previous,
		physical,
		options(seat, previous, physical),
	);
	assert.equal(opened.attempt.questionId, id);
	return applyQuestionVerdict(opened.ledger, outcome);
};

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

it("a low card takes the nearest higher band among accepted questions", () => {
	const admitted = ledger(
		question({ id: "ace", area: "storage", band: "ace" }),
		question({ id: "decoy", area: "networking", band: "low" }),
		question({ id: "middle", area: "storage", band: "middle" }),
	);
	assert.deepEqual(
		questionCandidates(admitted, place(), candidateOptions).map(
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
		questionCandidates(admitted, place("8"), candidateOptions).map(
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

it("a remapped band changes the candidate pool, leaving type intact", () => {
	const physical = place("J");
	const admitted = ledger(
		question({ id: "court", area: "storage", band: "court" }),
		question({ id: "ace", area: "storage", band: "ace" }),
	);
	const ids = (answerBands) =>
		questionCandidates(admitted, physical, {
			...candidateOptions,
			bands: answerBands,
		}).map((row) => row.id);
	assert.deepEqual(ids(bands()), ["court"]);
	assert.deepEqual(ids({ ...bands(), middle: ["ace"] }), ["ace"]);
	assert.equal(physical.type, "middle");
});

it("fresh questions are offered before returns for either verdict", () => {
	let admitted = judge({
		previous: ledger(question({ id: "miss" })),
		id: "miss",
		outcome: "wrong",
	});
	admitted = {
		...requireAdmissibleQuestions([
			...Object.values(admitted.questions),
			question({ id: "fresh" }),
		]),
		attempts: admitted.attempts,
	};
	assert.deepEqual(
		questionCandidates(admitted, place(), candidateOptions).map(
			(row) => row.id,
		),
		["fresh"],
	);
	admitted = judge({ previous: admitted, id: "fresh", outcome: "right" });
	assert.deepEqual(
		questionCandidates(admitted, place(), candidateOptions).map(
			(row) => row.id,
		),
		["miss", "fresh"],
	);
	assert.deepEqual(
		questionCandidates(
			judge({ previous: admitted, id: "miss", outcome: "right" }),
			place(),
			candidateOptions,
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
	admitted = {
		...requireAdmissibleQuestions([
			...Object.values(admitted.questions),
			question({ id: "a" }),
		]),
		attempts: admitted.attempts,
	};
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
		buildQuestionAttempt(admitted, place(), options("north", admitted, place()))
			.attempt.questionId,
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

it("settles the open question without changing the prior ledger", () => {
	const initial = ledger(question({ id: "a" }));
	const physical = place();
	const opened = buildQuestionAttempt(
		initial,
		physical,
		options("north", initial, physical),
	);
	const judged = applyQuestionVerdict(opened.ledger, "right");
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

it("both hand starts deal the shared count and emit receipts in starter order", () => {
	for (const game of [lastCardGame, ladder]) {
		const { table, events } = startBoardGame(game, {
			seats: 2,
			count: 5,
			random: () => () => 0.999999,
		});
		const other = table.seats.find(({ id }) => id !== table.starter).id;
		const receipts = events.filter(({ type }) => type === "cardDealt");
		assert.equal(receipts.length, config.handSize * 2);
		const expectedIds = Array.from(
			{ length: config.handSize * 2 },
			(_, index) => `place-${index}`,
		);
		assert.deepEqual(
			receipts.map(({ id }) => id),
			expectedIds,
		);
		assert.deepEqual(
			receipts.map(({ seat }) => seat),
			Array.from({ length: receipts.length }, (_, index) =>
				index % 2 ? other : table.starter,
			),
		);
		assert.deepEqual(
			table.zones[`hand:${table.starter}`],
			expectedIds.filter((_, index) => index % 2 === 0),
		);
		assert.deepEqual(
			table.zones[`hand:${other}`],
			expectedIds.filter((_, index) => index % 2 === 1),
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
		type: "hard",
		printedBand: "ace",
	};
	for (const questionId of ["court", "middle", "low"]) {
		assert.deepEqual(
			questionCandidates(questionLedger, targetPlace, {
				bands: supplyBands,
				accepts: () => true,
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
	const joker = { id: "joker", type: "hard" };
	assert.deepEqual(
		questionCandidates(questionLedger, joker, {
			bands: supplyBands,
			accepts: () => true,
		}).map((currentQuestion) => currentQuestion.id),
		["court"],
	);
});

it("played questions return only after all unplayed questions, irrespective of verdict", () => {
	const questions = ["low-1", "low-2", "low-3"].map((id) => card(id));
	const questionLedger = {
		...requireAdmissibleQuestions(questions),
		attempts: [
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
		],
	};
	const targetPlace = {
		id: "next",
		type: "simple",
		printedBand: "low",
	};
	const candidates = () =>
		questionCandidates(questionLedger, targetPlace, {
			bands: supplyBands,
			accepts: () => true,
		}).map((currentQuestion) => currentQuestion.id);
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
