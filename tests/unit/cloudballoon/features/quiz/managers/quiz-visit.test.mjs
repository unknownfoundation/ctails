import assert from "node:assert/strict";
import { it } from "node:test";
import {
	answerHistory,
	applyQuizLength,
	applyQuizTime,
	bindQuizVisit,
	findQuizRow,
	quizCatalogue,
	readQuizOffer,
	startQuizVisit,
	visitSelection,
} from "../../../../../../src/cloudballoon/features/quiz/managers/quiz-visit.mjs";
import { supplyQuizDocument } from "../../../../../fixtures/cloudballoon/browser-values.mjs";
import {
	rules,
	storeOf,
} from "../../../../../fixtures/cloudballoon/quiz-fixtures.mjs";

const UNAVAILABLE_LENGTH_PATTERN = /Unavailable length 60/;

const UNAVAILABLE_QUESTION_TIME_PATTERN = /Unavailable question time 45/;

it("takes the row Set the quiz names and registers one storage listener for the visit", (test) => {
	const listeners = [];
	const rows = [
		{ dataset: { area: "compute" } },
		{ dataset: { area: "storage" } },
	];
	supplyQuizDocument(test, {
		nodes: { "#dialog-set": { dataset: { area: "storage" } } },
		lists: { ".quiz-row": rows },
		window: { addEventListener: (type) => listeners.push(type) },
	});
	bindQuizVisit();
	assert.equal(visitSelection.row, rows[1]);
	assert.equal(findQuizRow("other"), undefined);
	assert.deepEqual(listeners, ["storage"]);
});

it("offers the preferred length and time of the visit, which the visitor changes only to an available choice", (test) => {
	supplyQuizDocument(test, { rules });
	startQuizVisit(
		{ areas: {}, fingerprint: "visit" },
		{ requestedLength: 40, origin: { localStorage: storeOf() } },
	);

	assert.deepEqual(readQuizOffer(100), {
		length: 40,
		seconds: 30,
		durationMs: 30_000,
	});
	assert.equal(readQuizOffer(25).length, 20, "a small pool lowers the offer");

	applyQuizLength(100, 60);
	assert.equal(readQuizOffer(100).length, 60);
	assert.throws(
		() => applyQuizLength(30, 60),
		new RegExp(UNAVAILABLE_LENGTH_PATTERN),
	);
	assert.equal(
		readQuizOffer(100).length,
		60,
		"a refused length changes nothing",
	);

	applyQuizTime(120);
	assert.equal(readQuizOffer(100).durationMs, 120_000);
	assert.throws(
		() => applyQuizTime(45),
		new RegExp(UNAVAILABLE_QUESTION_TIME_PATTERN),
	);
	assert.equal(readQuizOffer(100).durationMs, 120_000);
});

it("starts a visit with the loaded catalogue, its answer history and the buttons that waited for it enabled", (test) => {
	const buttons = [{ disabled: true }, { disabled: true }];
	const catalogue = {
		areas: { storage: ["storage/000"] },
		fingerprint: "visit",
	};
	supplyQuizDocument(test, {
		rules,
		lists: { "button[disabled]": buttons },
	});

	const store = storeOf();
	startQuizVisit(catalogue, {
		requestedLength: 20,
		origin: { localStorage: store },
	});

	assert.equal(quizCatalogue, catalogue);
	assert.deepEqual(
		buttons.map((button) => button.disabled),
		[false, false],
	);
	answerHistory.saveAnsweredId("storage", "storage/000");
	assert.deepEqual(answerHistory.readAnsweredIds("storage"), ["storage/000"]);
	assert.equal(store.length, 1, "the visit writes to the store it was given");
});
