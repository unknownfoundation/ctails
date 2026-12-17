// Exercise the verdict and event handler with their page, clock and sound effects held still.
import { PAGE_ASSETS } from "../../../scripts/build/render-pages/settings.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import { REPOSITORY_LAYOUT } from "../../../scripts/shared/config/repository-layout.mjs";
import { BUNDLE_SETTINGS } from "../../../scripts/shared/config/bundles.mjs";
import { readSiteBuild } from "../../../src/shared/build/places.mjs";
import { parseScript } from "../../../scripts/shared/syntax/read-program.mjs";
import {
	resolveSourceUrl,
	copyFixtureFiles,
	ROOT,
} from "../../../scripts/shared/testing/roots.mjs";
import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as answerTimer from "../../../src/cloudballoon/features/quiz/managers/answer-timer.mjs";
import * as core from "../../../src/cloudballoon/adapters/core.mjs";
import { buildBrowserBundle } from "../../../scripts/shared/browser-bundles/build-browser-bundle.mjs";
import { listBrowserScriptSourcePaths } from "../../../scripts/shared/browser-bundles/list-browser-modules.mjs";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../scripts/shared/testing/fixtures/check-tree.mjs";
import { runInNewContext } from "node:vm";
import { formatHtmlText } from "../../../src/shared/markup/escape.mjs";
import {
	explanationMark,
	questionView,
} from "../../../src/cloudballoon/features/quiz/question-view.mjs";
import { questionSource } from "../../../src/cloudballoon/engine/evidence.mjs";
import { reportView } from "../../../src/cloudballoon/features/quiz/report-view.mjs";
import { say } from "../../../src/cloudballoon/pages/locales.mjs";
import {
	QUESTION_POOL as pool,
	SERVICES_BY_CARD_KEY as SERVICES,
} from "../../../src/cloudballoon/pages/read-catalogue.mjs";
import { parse, readTextContent } from "../../../src/shared/build/html.mjs";
import { renderChoiceFace } from "../../../src/shared/controls/render-choice-face.mjs";
import { renderSourceLinks } from "../../../src/shared/sources/source-links.mjs";
import {
	controls,
	start,
	step,
} from "../../../src/cloudballoon/engine/sitting.mjs";
import { createAnswerHistory as answers } from "../../../src/cloudballoon/adapters/answer-history.mjs";
import { areas, envelope, gzip, madePage } from "./startup-fixture.mjs";
import {
	question,
	rules,
	resolveCountdownSignal,
	storeOf,
} from "./fixtures.mjs";

const src = new URL("../../../src/cloudballoon/", import.meta.url);
const source = (path) =>
	readFileSync(resolveSourceUrl(new URL(path, src)), "utf8");
const manifest = readSiteBuild(
	"cloudballoon",
	undefined,
	REPOSITORY_LAYOUT.distributionFolder,
);
const inputs = listBrowserScriptSourcePaths(ROOT, manifest.scripts);
const fixtureRoot = buildCheckFixtureTree();
after(stopFixtureTrees);
copyFixtureFiles(fixtureRoot, inputs);
const replaceModule = (file, body) =>
	writeFileSync(join(fixtureRoot, "src/cloudballoon", file), body);
replaceModule(
	"adapters/core.mjs",
	`
  export const $ = (...args) => globalThis.$(...args);
  export const $$ = (...args) => globalThis.$$(...args);
  export const put = (...args) => globalThis.put(...args);
  export const say = (...args) => globalThis.say(...args);
  export const sound = { play: (...args) => globalThis.sound?.play(...args) };
  export const { ANSWER, CHOICES, CHOICE, CONFIRM_TWO, CONFIRM_WORD, NEXT, NEXT_WORD, STEM, questionCards, end, world } = globalThis;
`,
);
replaceModule(
	"features/quiz/managers/answer-timer.mjs",
	`
  export const isClockAway = () => false;
  export const acknowledgeClockReturn = () => {};
  export const syncClockForVisibility = () => {};
  export const runClock = () => {};
  export const stopClock = () => {};
  export const drawTimer = () => {};
  export const syncClock = () => {};
  export const announceSignal = () => {};
  export const clockAvailable = () => true;
`,
);
replaceModule(
	"features/quiz/managers/quiz-visit.mjs",
	`export const historyManager = { add: (...args) => globalThis.historyManager?.add(...args) };`,
);
replaceModule(
	"features/quiz/managers/verdict-presentation.mjs",
	`export const showVerdict = (...args) => globalThis.onVerdict?.(...args);`,
);
replaceModule(
	"features/quiz/managers/report-presentation.mjs",
	`export const showEnd = () => {};`,
);
replaceModule(
	"features/flight/managers/score-flight.mjs",
	`
  export const bindScoreFlightEndings = () => {};
  export const land = () => {};
  export const setScore = () => {};
`,
);
const { text: questionScript } = buildBrowserBundle(
	fixtureRoot,
	{
		output: "question-probe.js",
		contents: `
  import { bindQuizSession, consume, dispatch } from './src/cloudballoon/features/quiz/managers/quiz-session.mjs';
  import { connectQuestionInput, showQuestion } from './src/cloudballoon/features/quiz/managers/question-controls.mjs';
  import { sittingState } from './src/cloudballoon/features/quiz/managers/sitting-state.mjs';
  connectQuestionInput(dispatch);
  bindQuizSession(() => {});
  sittingState.liveCard = {classList:{add(){}}};
  sittingState.sitting = {choiceOrders:{fixture:[]}};
  Object.assign(globalThis, { consume, showQuestion, sittingState });
`,
	},
	BUNDLE_SETTINGS,
);
function feature(choices = []) {
	const element = {
		outerHTML: "",
		addEventListener() {},
		replaceChildren() {},
		getAttribute() {
			return "q1-progress question-time";
		},
		setAttribute() {},
		remove() {},
		classList: { add() {}, remove() {}, toggle() {} },
		dataset: {},
	};
	const context = {
		$: () => element,
		$$: () => [],
		world: { dataset: {}, classList: { remove() {} } },
		window: element,
		document: element,
		end: element,
		questionCards: [{ cloneNode: () => element }],
		controls: () => ({ question: { id: "fixture", choices } }),
		evidence: () => ({ choices }),
		verdictAnswerLinks: () => () => "",
		renderSourceLinks() {},
		say,
		explanationMark,
		questionSource,
		pendingSignals: [],
		SIGNAL_LOG: ".signal-log",
		STEM: ".stem",
		TIMER: ".timer",
		formatHtmlText: formatHtmlText,
		put() {},
		drawTimer() {},
		stopClock() {},
		registerPageMainAction() {},
		ANSWER: "",
		CHOICES: ".choices",
		CHOICE: "",
		CONFIRM_TWO: "",
		CONFIRM_WORD: "",
		NEXT: "",
		NEXT_WORD: "",
	};
	runInNewContext(questionScript, context);
	return { context, element };
}

describe("question adapter", () => {
	it("every unknown event fails by name and both start events have explicit handling", () => {
		const { context } = feature();
		const fire = (type) => context.consume({ state: null, events: [{ type }] });
		for (const type of ["started", "retryStarted"])
			assert.doesNotThrow(() => fire(type));
		assert.throws(() => fire("newQuizEvent"), /newQuizEvent/);
	});

	it("N100 a removed and reselected choice leaves the other choice selected before Confirm", () => {
		const { context } = feature();
		const paired = question("pair");
		paired.choices[0].is_right = true;
		const initial = start({
			sittingId: "visit",
			scope: "A",
			questions: [paired],
			choiceOrders: { pair: ["a", "b", "c"] },
			at: 0,
			rules,
			signalAt: resolveCountdownSignal,
		}).state;
		const confirm = {
			setAttribute(name, value) {
				this[name] = value;
			},
		};
		const choices = ["a", "c"].map((choice) => ({
			dataset: { choice },
			classList: { toggle() {} },
			setAttribute(name, value) {
				this[name] = value;
			},
		}));
		Object.assign(context, {
			controls,
			$: () => confirm,
			$$: () => choices,
		});
		let state = initial;
		for (const [choice, expected] of [
			["a", ["true", "false"]],
			["c", ["true", "true"]],
			["a", ["false", "true"]],
			["a", ["true", "true"]],
		]) {
			const transition = step(state, {
				type: "pick",
				choice,
				id: "pair",
				sittingId: "visit",
				round: 1,
				at: 0,
			});
			context.consume(transition);
			assert.deepEqual(
				choices.map((button) => button["aria-checked"]),
				expected,
			);
			assert.equal(transition.state.phase, "question");
			state = transition.state;
		}
		assert.equal(confirm["aria-disabled"], "false");
		assert.deepEqual(state.results, {});
	});

	it("N104 the quiet answer consumer leaves an existing live history in place", () => {
		const { context } = feature();
		const storeKey = "cloudballoon.answered.A";
		const liveRecord = JSON.stringify({
			v: 2,
			fingerprint: "fixture",
			ids: ["one", "two"],
		});
		const store = storeOf({ [storeKey]: liveRecord });
		const areas = { A: ["one", "two"] };
		const areaHistory = () => answers({ store, areas, fingerprint: "fixture" });
		context.historyManager = areaHistory();
		context.onVerdict = () => {};
		const initial = start({
			sittingId: "review",
			scope: "A",
			questions: [question("one")],
			choiceOrders: { one: ["a", "b", "c"] },
			at: 0,
			rules,
			signalAt: resolveCountdownSignal,
		}).state;
		const answered = step(initial, {
			type: "pick",
			choice: "c",
			id: "one",
			sittingId: "review",
			round: 1,
			at: 0,
		});
		assert.equal(answered.state.results.one.outcome, "right");

		context.consume(answered, true);
		assert.equal(store.getItem(storeKey), liveRecord);
		assert.deepEqual(areaHistory().answered("A"), ["one", "two"]);

		context.consume(answered);
		assert.deepEqual(areaHistory().answered("A"), ["two", "one"]);
	});

	it("R10 the choice click handler ignores selected text and records one verdict on a plain click", () => {
		const { context, element } = feature();
		const initial = start({
			sittingId: "review",
			scope: "A",
			questions: [question("one")],
			choiceOrders: { one: ["a", "b", "c"] },
			at: 0,
			rules,
			signalAt: resolveCountdownSignal,
		}).state;
		const verdicts = [];
		const text = {};
		let selectedText = "selected words";
		Object.assign(element, {
			classList: { add() {}, remove() {} },
			dataset: {},
			remove() {},
			cloneNode() {
				return this;
			},
			addEventListener(type, listener) {
				this[type] = listener;
			},
		});
		Object.assign(context, {
			initial,
			controls,
			step,
			verdicts,
			performance: { now: () => 0 },
			getSelection: () => ({ anchorNode: text, toString: () => selectedText }),
			questionView,
			renderChoiceFace,
			runClock() {},
			world: { dataset: {}, classList: { remove() {} } },
		});
		context.sittingState.sitting = initial;
		context.onVerdict = (event) => verdicts.push(event);
		context.showQuestion(true);
		const choice = {
			matches: (selector) => selector === context.CHOICE,
			contains: (node) => node === text,
			dataset: { choice: "a" },
		};
		const click = () =>
			element.click({ target: { closest: () => choice }, detail: 1 });

		click();
		assert.deepEqual(verdicts, []);

		selectedText = "";
		click();
		click();
		assert.equal(verdicts.length, 1);
		assert.equal(verdicts[0].outcome, "wrong");
		assert.deepEqual(Array.from(verdicts[0].pickedIds), ["a"]);
	});

	it("N103 only the expiry cue plays the terminal horn", () => {
		const { context } = feature();
		const played = [];
		context.sound = { play: (name) => played.push(name) };
		context.onVerdict = () => {};
		context.consume({
			state: { phase: "verdict" },
			events: [{ type: "answered", right: false }, { type: "verdict" }],
		});
		assert.deepEqual(played, []);
		context.consume({
			state: { phase: "verdict" },
			events: [{ type: "timeUp" }, { type: "verdict" }],
		});
		context.consume({ state: { phase: "verdict" }, events: [] });
		assert.deepEqual(played, ["late"]);
	});
});

it("Balloon builds and bundles the same HTML escaper, which rejects missing values", () => {
	for (const value of [null, undefined])
		assert.throws(() => formatHtmlText(value), TypeError);
	assert.equal(formatHtmlText('&<>"'), "&amp;&lt;&gt;&quot;");
	assert.equal(formatHtmlText(0), "0");
	assert.equal(formatHtmlText(""), "");
	assert.ok(inputs.includes("src/shared/markup/escape.mjs"));
});

// a pick a report quotes: the missed question's pick for one wrong choice that has a statement of its own
const missedPickLine = (question, choice) => {
	const result = {
		byService: {},
		missed: [{ id: question.id, pickedIds: [choice.id] }],
		timed: [],
	};
	const { missed } = reportView({
		result,
		questions: [question],
		services: SERVICES,
		say,
		escape: formatHtmlText,
		render: renderSourceLinks,
	});
	return readTextContent(
		parse(missed).children.flatMap(function find(node) {
			return node.attributes?.class === "mi-pick"
				? [node]
				: (node.children ?? []).flatMap(find);
		})[0],
	);
};
const hasOwnStatement = (choice) =>
	!choice.is_right &&
	choice.statement?.text &&
	choice.statement.text !== choice.text;
const wrongPicks = (ends) =>
	Object.values(pool.parts)
		.flatMap(({ questions }) => questions)
		.flatMap((question) =>
			question.choices
				.filter((choice) => hasOwnStatement(choice) && ends(choice.text))
				.map((choice) => ({ question, choice })),
		);

it("a picked line puts the statement after a pick that ends a sentence without a colon, and after a pick that does not with one", () => {
	const [sentence] = wrongPicks((text) => /[.!?]$/.test(text));
	const [name] = wrongPicks((text) => !/[.!?]$/.test(text));
	assert.ok(sentence && name, "the data holds a wrong pick of each kind");
	assert.equal(
		missedPickLine(sentence.question, sentence.choice),
		sentence.choice.text + " " + sentence.choice.statement.text,
	);
	assert.equal(
		missedPickLine(name.question, name.choice),
		name.choice.text + ": " + name.choice.statement.text,
	);
});

// a missed question's report for one wrong pick, as markup
const missedMarkup = (question, choice) =>
	reportView({
		result: {
			byService: {},
			missed: [{ id: question.id, pickedIds: [choice.id] }],
			timed: [],
		},
		questions: [question],
		services: SERVICES,
		say,
		escape: formatHtmlText,
		render: renderSourceLinks,
	}).missed;
const allQuestions = () =>
	Object.values(pool.parts).flatMap(({ questions }) => questions);
const wrongChoicesWithDifference = (question) =>
	question.choices.filter(
		(choice) => !choice.is_right && choice.difference?.text,
	);
const rightStatementsOf = (question) =>
	question.choices
		.filter((choice) => choice.is_right)
		.flatMap((choice) => [choice.statement?.text, choice.text]);

it("a missed question's difference is not said again where the right answer's own line already says it", () => {
	const repeating = allQuestions().flatMap((question) =>
		wrongChoicesWithDifference(question)
			.filter((choice) =>
				rightStatementsOf(question).includes(choice.difference.text),
			)
			.map((choice) => ({ question, choice })),
	);
	assert.ok(
		repeating.length > 0,
		"the data holds a wrong choice whose difference is the right answer's line",
	);
	for (const { question, choice } of repeating.slice(0, 5)) {
		const markup = missedMarkup(question, choice);
		assert.doesNotMatch(
			markup,
			/The difference:/,
			question.id + " " + choice.id,
		);
		assert.equal(
			markup.split(choice.difference.text.replace(/&/g, "&amp;")).length - 1,
			1,
			"the line stands once: " + question.id,
		);
	}
});

it("BM.03 D09 a missed answer keeps a distinct difference without a caption", () => {
	const distinct = allQuestions().flatMap((question) =>
		wrongChoicesWithDifference(question)
			.filter(
				(choice) =>
					!rightStatementsOf(question).includes(choice.difference.text),
			)
			.map((choice) => ({ question, choice })),
	);
	assert.ok(distinct.length > 0);
	const { question, choice } = distinct[0];
	const detail = missedMarkup(question, choice);
	assert.doesNotMatch(detail, /The difference:/);
	assert.ok(detail.includes(formatHtmlText(choice.difference.text)));
});

it("Home names the empty areas in one sentence from one template, without a comma before or", async () => {
	const emptyAreas = ["Migration", "Cost", "Business applications"].map(
		(name, index) => ({
			field: `fixture#areas[${index}].name`,
			name,
		}),
	);
	const fixture =
		"data:text/javascript," +
		encodeURIComponent(
			`export const QUIZZES = [], unlistedFields = ${JSON.stringify(emptyAreas)};`,
		);
	const module = resolveSourceUrl(new URL("features/quiz/views/home.mjs", src));
	const content = resolveSourceUrl(
		"src/cloudballoon/pages/read-catalogue.mjs",
	).href;
	let homeSource = readFileSync(module, "utf8");
	const imports = parseScript(homeSource, "home.mjs").body.filter(
		(node) => node.type === "ImportDeclaration",
	);
	assert.ok(
		imports.some((node) => new URL(node.source.value, module).href === content),
	);
	for (const { source: specifier } of imports.reverse()) {
		const url = new URL(specifier.value, module).href;
		homeSource =
			homeSource.slice(0, specifier.start) +
			JSON.stringify(url === content ? fixture : url) +
			homeSource.slice(specifier.end);
	}
	const { home } = await import(
		"data:text/javascript," + encodeURIComponent(homeSource)
	);
	const html = home(PAGE_ASSETS.logos).match(
		/<p class="qz-none"[^>]*>[\s\S]*?<\/p>/,
	)[0];
	assert.equal(
		readSourceRecord(source("locales/home.mjs")).noQuestions,
		"No questions on {areas} yet.",
	);
	assert.equal(
		html.replace(/<[^>]*>/g, ""),
		"No questions on Migration, Cost or Business applications yet.",
	);
	assert.match(html, /data-label="home.noQuestions"/);
	const fields = JSON.parse(
		html.match(/data-label-fill="([^"]+)"/)[1].replaceAll("&quot;", '"'),
	).areas.disjunction;
	const marked = [
		...html.matchAll(/<span data-field="([^"]+)">([^<]+)<\/span>/g),
	];
	assert.deepEqual(
		marked.map((match) => match[1]),
		fields,
	);
	assert.deepEqual(
		marked.map((match) => match[2]),
		["Migration", "Cost", "Business applications"],
	);
});

it("ordinary review uses its configured length and a drawn example uses the area’s first offer", async () => {
	const catalogue = JSON.stringify({
		...envelope,
		areaIds: gzip({ ...areas, storage: areas.storage.slice(0, 7) }),
		review: { length: 5, misses: [] },
	});
	const normal = madePage("?state=question&area=storage", {
		catalogue,
		storageQuestions: 10,
	});
	await normal.ready;
	assert.equal(Number(normal.select(".world").dataset.steps), 5);
	const example = madePage("?state=longstem&area=storage&length=20", {
		catalogue,
		storageQuestions: 10,
	});
	await example.ready;
	assert.equal(Number(example.select(".world").dataset.steps), 7);
});

it("keeps away state private to the answer timer", () => {
	assert.equal(Object.hasOwn(answerTimer, "clockState"), false);
});

it("exposes the setup selector by its full name and keeps the family bar selector private", () => {
	assert.equal(core.SETUP_DIALOG, "#d-set");
	assert.equal(Object.hasOwn(core, "D_SET"), false);
	assert.equal(Object.hasOwn(core, "FAM"), false);
});

it("the entrance schedules settled after two frames even on a review address", () => {
	const { text } = buildBrowserBundle(
		ROOT,
		{
			output: "entrance-probe.js",
			contents: `
    import { initializeQuizPage } from "./src/cloudballoon/adapters/core.mjs";
    import { initializeReviewAddress } from "./src/cloudballoon/features/quiz/managers/review-address.mjs";
    import { bindQuizEntrance } from "./src/cloudballoon/features/flight/managers/entrance.mjs";
    initializeQuizPage({ params: { state: "state", dialog: "dialog" }, reviewQuery: new URLSearchParams("state=question") });
    initializeReviewAddress();
    bindQuizEntrance();
  `,
		},
		BUNDLE_SETTINGS,
	);
	const classes = new Set(),
		frames = [];
	const world = { classList: { add: (name) => classes.add(name) } };
	runInNewContext(text, {
		URLSearchParams,
		window: {},
		document: {
			querySelector: (selector) =>
				selector === ".world" ? world : { textContent: "{}" },
			querySelectorAll: () => [],
		},
		getComputedStyle: () => ({}),
		requestAnimationFrame: (callback) => frames.push(callback),
	});
	assert.equal(classes.has("settled"), false);
	assert.equal(frames.length, 1);
	frames.shift()();
	assert.equal(classes.has("settled"), false);
	assert.equal(frames.length, 1);
	frames.shift()();
	assert.equal(classes.has("settled"), true);
});
