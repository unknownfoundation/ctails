// Exercises the page's dialog and notice events against a sitting with a scripted clock.
// Its notice double needs the probe's original binding names, so the logic probe requests code before minification.

import assert from "node:assert/strict";
import { it } from "node:test";
import { createContext, runInContext } from "node:vm";
import { buildBrowserBundle } from "../../../../../../scripts/shared/browser-bundles/build-browser-bundle.mjs";
import { BUNDLE_SETTINGS } from "../../../../../../scripts/shared/config/bundles.mjs";
import { ROOT } from "../../../../../../scripts/shared/testing/roots.mjs";
import {
	applySittingInput,
	buildSittingOpening,
} from "../../../../../../src/cloudballoon/features/quiz/engine/sitting.mjs";
import { resolveCountdownSignal } from "../../../../../../src/shared/controls/resolve-countdown-signal.mjs";
import {
	question,
	rules,
	storeOf,
} from "../../../../../fixtures/cloudballoon/quiz-fixtures.mjs";
import { withNoticeBinding } from "../../../../../support/shared/notice-binding.mjs";

const { text: probe } = buildBrowserBundle(
	ROOT,
	{
		output: "dialog-clock-probe.js",
		minify: false,
		contents: `
  import { writeQuizPageBindings } from './src/cloudballoon/adapters/page-elements.mjs';
  import { readQuizElements } from './src/cloudballoon/features/quiz/quiz.mjs';
  import { bindPageNotices } from './src/shared/windows/page-notices.mjs';
  import { bindQuizVisit, startQuizVisit } from './src/cloudballoon/features/quiz/managers/quiz-visit.mjs';
  import { bindQuizClock, startAnswerClock, applyClockState, showTimer } from './src/cloudballoon/features/quiz/managers/answer-timer.mjs';
  import { bindQuestionDispatch } from './src/cloudballoon/features/quiz/managers/question-controls.mjs';
  import { bindQuizSession, applyQuizInput } from './src/cloudballoon/features/quiz/managers/quiz-session.mjs';
  import { bindQuizDialogs, showDialog, hideOpenDialog } from './src/cloudballoon/features/quiz/managers/dialogs.mjs';
  import { bindQuizAbout, openAbout } from './src/cloudballoon/features/quiz/managers/about.mjs';
  import { bindQuizLeave } from './src/cloudballoon/features/quiz/managers/leave-quiz.mjs';
  import { isMastheadLink } from './src/cloudballoon/features/flight/flight.mjs';
  import { sittingState, buildInputTag } from './src/cloudballoon/features/quiz/managers/sitting-state.mjs';
  import { dialogState } from './src/cloudballoon/features/quiz/managers/dialog-state.mjs';
  writeQuizPageBindings({ params: {}, reviewQuery: new URLSearchParams() }, readQuizElements);
  bindPageNotices();
  bindQuizVisit();
  bindQuizClock(applyQuizInput, showDialog);
  bindQuestionDispatch(applyQuizInput);
  bindQuizSession(() => {}, {
    bindScoreFlightEndings() {},
  });
  bindQuizDialogs(applyClockState, () => {});
  bindQuizAbout();
  bindQuizLeave(isMastheadLink);
  startQuizVisit({ areas: { A: ['one', 'two'] }, rows: ['A'] });
  sittingState.sitting = session.state;
  sittingState.liveCard = document.querySelectorAll('.question')[0];
  startAnswerClock();
  Object.assign(globalThis, { sittingState, dialogState, buildInputTag, startAnswerClock, showDialog, hideOpenDialog, openAbout, showTimer });
`,
	},
	BUNDLE_SETTINGS,
);

const page = () => {
	let at = 0,
		interval = null,
		focused = null;
	const elements = new Map(),
		announcements = [];
	const element = (selector) => {
		if (!elements.has(selector))
			elements.set(selector, {
				ownerDocument: elements.get("document"),
				id: selector.slice(1),
				matches() {
					return false;
				},
				hidden: true,
				dataset: {},
				style: {
					setProperty(key, value) {
						this[key] = value;
					},
				},
				toggleAttribute: () => undefined,
				addEventListener(type, handler) {
					this[type === "close" ? "closeListener" : type] = handler;
				},
				focus() {
					focused = selector;
				},
				scrollIntoView: () => undefined,
				showModal() {
					this.open = true;
				},
				close() {
					this.open = false;
					this.closeListener?.();
				},
				querySelector(target) {
					return element(target);
				},
				querySelectorAll() {
					return [];
				},
				isConnected: true,
				append(line) {
					announcements.push(line.textContent);
				},
				cloneNode() {
					return this;
				},
				replaceChildren: () => undefined,
			});
		return elements.get(selector);
	};
	const session = buildSittingOpening({
		sittingId: "quiz",
		scope: "A",
		questions: [question("one"), question("two")],
		choiceOrders: { one: ["a", "b", "c"], two: ["a", "b", "c"] },
		rules,
		signalAt: resolveCountdownSignal,
		at,
	});
	const document = element("document");
	document.createElement = () => ({ dataset: {} });
	document.hidden = false;
	document.documentElement = { classList: { add: () => undefined } };
	const firstQuiz = element("first quiz");
	firstQuiz.dataset.area = "A";
	const storage = storeOf();
	const listeners = new Map();
	const window = {
		addEventListener(type, listener) {
			listeners.set(type, listener);
		},
		localStorage: storage,
	};
	const notices = [];
	document.querySelector = element;
	document.querySelectorAll = (selector) => {
		if (selector === ".quiz-row") {
			return [firstQuiz];
		}
		if (selector === ".question") {
			return [element("card")];
		}
		if (selector === "#dialog-set, #dialog-leave, #dialog-away") {
			return selector.split(", ").map(element);
		}
		return [];
	};
	element("#rules").textContent = JSON.stringify(rules);
	element("#script-words").textContent = JSON.stringify(
		Object.fromEntries(
			["timer.tenSecondsLeft", "notice.lost", "notice.unavailable"]
				.map((key) => [key, key])
				.concat([["timer.clock", "{minutes}:{seconds}"]]),
		),
	);
	window.notices = {
		show: (message) => notices.push(message.label),
		withdraw: () => undefined,
	};
	const context = createContext({
		document,
		window,
		session,
		step: applySittingInput,
		URLSearchParams,
		performance: { now: () => at },
		setInterval: (fn) => {
			interval = fn;
			return 1;
		},
		clearInterval: () => {
			interval = null;
		},
		getComputedStyle: () => ({ getPropertyValue: () => "1000ms" }),
	});
	const run = (code) => runInContext(code, context);
	run(withNoticeBinding(probe));
	return {
		run,
		announcements,
		notices,
		document,
		element,
		focus: () => focused,
		corruptAnswer() {
			storage.setItem("cloudballoon.answered.A", "{");
			listeners.get("storage")();
		},
		refuseStorage() {
			storage.getItem = () => {
				throw new DOMException("Refused", "SecurityError");
			};
			listeners.get("storage")();
		},
		advance(ms) {
			at += ms;
		},
		tick() {
			interval?.();
		},
		left: () => run("sittingState.sitting.remainingMs"),
		ticking: () => interval !== null,
	};
};

for (const [input, modifiers] of [
	["Control-click", { ctrlKey: true }],
	["Command-click", { metaKey: true }],
]) {
	it(
		input +
			" leaves the quiz running and a following same-tab click opens Leave",
		() => {
			const p = page();
			const productLink = {
				target: "",
				getAttribute: (name) =>
					name === "href" ? "../cloudforest/index.html" : null,
				href: "../cloudforest/index.html",
				closest(selector) {
					return ["a[href]", ".masthead-small"].includes(selector)
						? this
						: null;
				},
			};
			let prevented = 0;
			const click = (clickModifiers) =>
				p.document.click({
					target: productLink,
					preventDefault() {
						prevented++;
					},
					...clickModifiers,
				});
			p.run(
				'sittingState.sitting = step(sittingState.sitting, { ...buildInputTag(), type: "pick", choice: "c", at: 0 }).state',
			);
			p.run(
				'sittingState.sitting = step(sittingState.sitting, { ...buildInputTag(), type: "next", at: 0 }).state; startAnswerClock()',
			);
			const sitting = p.run("sittingState.sitting");
			assert.equal(sitting.index, 1);
			assert.equal(sitting.results.one.outcome, "right");

			click(modifiers);
			assert.equal(prevented, 0);
			assert.equal(p.element("#dialog-leave").open, undefined);
			assert.equal(p.run("sittingState.sitting"), sitting);
			assert.equal(p.ticking(), true);
			p.advance(1000);
			p.tick();
			assert.equal(p.left(), 29000);

			click({});
			assert.equal(prevented, 1);
			assert.equal(p.element("#dialog-leave").open, true);
			assert.equal(p.ticking(), false);
			p.advance(1000);
			p.tick();
			assert.equal(p.left(), 29000);
			assert.equal(p.run("sittingState.sitting.results.one.outcome"), "right");
		},
	);
}
for (const id of ["dialog-leave", "dialog-about"]) {
	it(
		id +
			" settles the elapsed time and delivers a due signal once after dismissal",
		() => {
			const p = page();
			p.advance(20000); // Ten seconds left just before the next display tick.
			p.run(
				id === "dialog-about"
					? "openAbout()"
					: 'showDialog("dialog-leave", document.querySelector(".stem"))',
			);
			assert.equal(p.left(), 10000);
			assert.equal(p.ticking(), false);
			assert.deepEqual(p.announcements, []);
			p.advance(90000);
			p.document.visibilitychange();
			assert.equal(p.ticking(), false);
			if (id === "dialog-about") p.element("#dialog-about").close();
			else p.run("hideOpenDialog()");
			assert.equal(p.left(), 10000);
			assert.deepEqual(p.announcements, ["timer.tenSecondsLeft"]);
			p.advance(1000);
			p.tick();
			assert.equal(p.left(), 9000);
			assert.equal(p.announcements.length, 1);
		},
	);
}
it("an answer notice leaves the ordinary dialog and hidden-tab pauses in charge", () => {
	const p = page();
	p.advance(20000);
	p.run("openAbout()");
	p.corruptAnswer();
	assert.deepEqual(p.notices, ["notice.lost"]);
	assert.equal(p.ticking(), false);
	p.document.hidden = true;
	p.document.visibilitychange();
	p.run("hideOpenDialog()");
	assert.equal(p.ticking(), false);
	p.advance(90000);
	p.document.hidden = false;
	p.document.visibilitychange();
	assert.equal(p.left(), 10000);
	assert.equal(p.ticking(), false);
	p.element('[data-do="resume"]').click();
	assert.equal(p.left(), 10000);
	assert.deepEqual(p.announcements, ["timer.tenSecondsLeft"]);
	assert.equal(p.ticking(), true);
});
it("Escape closes the return window and resumes the clock", () => {
	const p = page();
	p.document.hidden = true;
	p.document.visibilitychange();
	p.advance(90000);
	p.document.hidden = false;
	p.document.visibilitychange();
	assert.equal(p.element("#dialog-away").open, true);
	assert.equal(p.ticking(), false);
	p.element("#dialog-away").cancel({ preventDefault: () => undefined });
	assert.equal(p.element("#dialog-away").open, false);
	assert.equal(p.left(), 30000);
	assert.equal(p.ticking(), true);
});
it("draws the bar against this question’s budget and announces the ten-second signal once", () => {
	const p = page();
	p.run("showTimer()");
	assert.equal(p.element(".timer").style["--run"], 30000);
	p.advance(20000);
	p.tick();
	assert.equal(p.element(".timer").dataset.signal, "10");
	assert.equal(
		p.element(".timer").style["--run"],
		10000,
		"the bar runs down over the time left",
	);
	p.tick();
	assert.deepEqual(p.announcements, ["timer.tenSecondsLeft"]);
});
it("returning behind About waits for both dismissal and a Back press", () => {
	const p = page();
	p.advance(500);
	p.run("openAbout()");
	p.document.hidden = true;
	p.document.visibilitychange();
	p.advance(90000);
	p.document.hidden = false;
	p.document.visibilitychange();
	assert.equal(p.run("dialogState.dialog.id"), "dialog-about");
	p.element("#dialog-about").close();
	p.run("hideOpenDialog()");
	assert.equal(p.run("dialogState.dialog.id"), "dialog-away");
	assert.equal(p.ticking(), false);
	p.advance(90000);
	p.element('[data-do="resume"]').click();
	assert.equal(p.left(), 29500);
	p.advance(500);
	p.tick();
	assert.equal(p.left(), 29000);
});
for (const [label, report] of [
	["notice.lost", "corruptAnswer"],
	["notice.unavailable", "refuseStorage"],
]) {
	it(`${label} leaves the question clock running and the question focused`, () => {
		const p = page();
		p.element(".stem").focus();
		p[report]();
		assert.deepEqual(p.notices, [label]);
		assert.equal(p.focus(), ".stem");
		assert.equal(p.ticking(), true);
		p.advance(1000);
		p.tick();
		assert.equal(p.left(), 29000);
	});
}
