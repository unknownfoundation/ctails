// projects one elapsed reading and duration at a minute boundary.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	bindPauseControls,
	startBoardPage,
} from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import { startGameTables } from "../../../../../../src/cloudforest/adapters/game-tables.mjs";
import { bindSpokenWordField } from "../../../../../../src/cloudforest/adapters/script-words.mjs";
import config from "../../../../../../src/cloudforest/config/site.mjs";
import {
	applyQuestionClock,
	startClockDisplay,
} from "../../../../../../src/cloudforest/features/table/managers/clock-display.mjs";
import { bindQuestionWindowElements } from "../../../../../../src/cloudforest/features/table/managers/question-window.mjs";
import { applyScriptWords } from "../../../../../../src/cloudforest/shared/script-word-book.mjs";
import { buildTableClockFixture } from "../../../../../browser/cloudforest/support/table-clock.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

const HOURS_PATTERN = /H/;
it("projects one elapsed reading and duration at a minute boundary", () => {
	const { paint, title, pause } = buildTableClockFixture();
	const receives = [];
	for (const activeMs of [59999, 60000]) {
		paint({ activeMs });
		receives.push([title.textContent, title.dateTime]);
		assert.deepEqual(
			[pause.textContent, pause.dateTime],
			[title.textContent, title.dateTime],
		);
	}
	assert.deepEqual(receives, [
		["00:00:59", "PT0H0M59S"],
		["00:01:00", "PT0H1M0S"],
	]);
});

it("elapsed game time shows each second in HH:MM:SS", () => {
	const { paint, title, pause } = buildTableClockFixture();
	const readings = [];
	for (const activeMs of [751000, 752000]) {
		paint({ activeMs });
		readings.push(title.textContent, pause.textContent);
		assert.match(title.dateTime, HOURS_PATTERN);
		assert.match(pause.dateTime, HOURS_PATTERN);
	}
	assert.deepEqual(readings, ["00:12:31", "00:12:31", "00:12:32", "00:12:32"]);
});

it("the elapsed clock paints the same reading in the table and Pause", () => {
	const { paint, title, pause } = buildTableClockFixture();
	paint({ activeMs: 1860000 });
	for (const time of [title, pause])
		assert.deepEqual(
			[time.textContent, time.dateTime],
			["00:31:00", "PT0H31M0S"],
		);
});

const probeQuestionClock = (
	test,
	timer = { signals: [60, 10, 30], lastTicks: [3, 2, 1] },
) => {
	const page = builtDocument(
		'<html><body><main id="main"><div id="table"><div id="question-window"><div class="timer-figure"><span class="timer-chosen"></span></div><div class="timer-word" aria-live="polite"></div></div></div></main><div id="lantern"></div><script id="game-data" type="application/json"></script></body></html>',
	);
	page.getElementById("game-data").textContent = JSON.stringify({
		shared: { timer },
	});
	const table = page.getElementById("table"),
		lantern = page.getElementById("lantern"),
		questionWindow = page.getElementById("question-window");
	const figure = questionWindow.querySelector(".timer-chosen"),
		words = questionWindow.querySelector(".timer-word");
	const spoken = [];
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	globalThis.document = page;
	startBoardPage({ params: {} });
	startGameTables(() => "wide");
	bindPauseControls(lantern, null, null);
	bindQuestionWindowElements(questionWindow, {});
	bindSpokenWordField({
		set textContent(text) {
			if (text) spoken.push(text);
		},
	});
	applyScriptWords({
		"timer.toAnswer": { one: "timer.toAnswer" },
		"timer.secondsLeft": { one: 'timer.secondsLeft {"count":{count}}' },
		"timer.minutesLeft": { one: 'timer.minutesLeft {"count":{count}}' },
	});
	startClockDisplay();
	const paint = ({ answerMs, answerLeftMs, events = [], question = {} }) => {
		spoken.length = 0;
		const before = [
			table.dataset.signal,
			table.dataset.look,
			figure.textContent,
			words.textContent,
		];
		applyQuestionClock({ answerMs, answerLeftMs, question }, events);
		if (!question) {
			assert.equal(table.dataset.signal, "0");
			return [["table", table.dataset.signal]];
		}
		if (question.revealed) {
			assert.deepEqual(
				[
					table.dataset.signal,
					table.dataset.look,
					figure.textContent,
					words.textContent,
				],
				before,
			);
			assert.deepEqual(spoken, []);
			return [];
		}
		assert.equal(questionWindow.dataset.signal, table.dataset.signal);
		assert.equal(questionWindow.dataset.look, table.dataset.look);
		assert.equal(lantern.dataset.look, table.dataset.look);
		assert.equal(words.hasAttribute("aria-live"), false);
		return [
			["signal", table.dataset.signal, table.dataset.look, figure.textContent],
			["words", words.textContent, words.classList.contains("signal-word")],
			...spoken.map((text) => ["spoken", text]),
		];
	};
	return { paint };
};

const SPOKEN = [{ type: "signal" }];

it("shows an answer that has not reached a signal with the plain prompt and no warning", (test) => {
	const { paint } = probeQuestionClock(test);

	assert.deepEqual(paint({ answerMs: 45000, answerLeftMs: 44200 }), [
		["signal", "0", "0", "0:45"],
		["words", "timer.toAnswer", false],
	]);
});

it("names the signal an answer has reached, looks it up for the lantern and speaks it once its signal event comes", (test) => {
	const { paint } = probeQuestionClock(test);
	const warning = 'timer.secondsLeft {"count":30}';

	assert.deepEqual(paint({ answerMs: 45000, answerLeftMs: 25000 }), [
		["signal", "30", "2", "0:25"],
		["words", warning, true],
	]);
	assert.deepEqual(
		paint({ answerMs: 45000, answerLeftMs: 25000, events: SPOKEN }).at(-1),
		["spoken", warning],
	);
	assert.deepEqual(paint({ answerMs: 45000, answerLeftMs: 8000 })[0], [
		"signal",
		"10",
		"3",
		"0:08",
	]);
});

it("counts the last ticks out as the first tick's signal, and says a whole minute in minutes", (test) => {
	const { paint } = probeQuestionClock(test);

	assert.deepEqual(paint({ answerMs: 45000, answerLeftMs: 2000 }), [
		["signal", "3", "3", "0:02"],
		["words", 'timer.secondsLeft {"count":2}', false],
	]);
	assert.deepEqual(paint({ answerMs: 120000, answerLeftMs: 60000 }).at(-1), [
		"words",
		'timer.minutesLeft {"count":1}',
		true,
	]);
});

it("clears the table signal when no question stands and leaves it while a revealed question stands", (test) => {
	const { paint } = probeQuestionClock(test);

	assert.deepEqual(
		paint({ answerMs: 45000, answerLeftMs: 0, events: [], question: null }),
		[["table", "0"]],
	);
	assert.deepEqual(
		paint({
			answerMs: 45000,
			answerLeftMs: 0,
			events: [],
			question: { revealed: true },
		}),
		[],
	);
});

it("the configured single warning has look two until final ticks change it to three", (test) => {
	assert.deepEqual(config.timer.signals, [30]);
	const { paint } = probeQuestionClock(test, config.timer);
	for (const [seconds, expected] of [
		[60, ["signal", "0", "0", "1:00"]],
		[30, ["signal", "30", "2", "0:30"]],
		[10, ["signal", "10", "3", "0:10"]],
	]) {
		assert.deepEqual(
			paint({ answerMs: 120000, answerLeftMs: seconds * 1000 })[0],
			expected,
		);
	}
});
