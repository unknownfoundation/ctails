import { REPOSITORY_LAYOUT } from "../../../../../../scripts/shared/config/repository-layout.mjs";
import { BUNDLE_SETTINGS } from "../../../../../../scripts/shared/config/bundles.mjs";
import { readSiteBuild } from "../../../../../../src/shared/build/places.mjs";
import {
	copyFixtureFiles,
	ROOT,
} from "../../../../../../scripts/shared/testing/roots.mjs";
import { after } from "node:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildBrowserBundle } from "../../../../../../scripts/shared/browser-bundles/build-browser-bundle.mjs";
import { listBrowserScriptSourcePaths } from "../../../../../../scripts/shared/browser-bundles/list-browser-modules.mjs";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../../../scripts/shared/testing/fixtures/check-tree.mjs";
import { runInNewContext } from "node:vm";
import { formatHtmlText } from "../../../../../../src/shared/markup/escape.mjs";
import { explanationMark } from "../../../../../../src/cloudballoon/features/quiz/managers/question-presentation.mjs";
import { questionSource } from "../../../../../../src/cloudballoon/features/quiz/engine/evidence.mjs";
import { say } from "../../../../../../src/cloudballoon/pages/locales.mjs";
import {
	ANSWER,
	CHOICE,
	CHOICES,
	CONFIRM_TWO,
	NEXT,
	NEXT_WORD,
	STEM,
	TIMER,
} from "../../../../../../src/cloudballoon/features/quiz/consts/quiz-selectors.mjs";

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
  export const { questionCards, end, world } = globalThis;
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
  bindQuizSession(() => {}, {
    bindScoreFlightEndings() {},
    clearEnding() {},
    land() {},
    setScore() {},
  });
  sittingState.liveCard = {classList:{add(){}}};
  sittingState.sitting = {choiceOrders:{fixture:[]}};
  Object.assign(globalThis, { consume, showQuestion, sittingState });
`,
	},
	BUNDLE_SETTINGS,
);
export function feature(choices = []) {
	const element = {
		outerHTML: "",
		addEventListener() {},
		replaceChildren() {},
		getAttribute() {
			return "q1-progress question-time";
		},
		setAttribute() {},
		remove() {},
		querySelector() {
			return element;
		},
		querySelectorAll() {
			return [];
		},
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
		STEM,
		TIMER,
		formatHtmlText: formatHtmlText,
		put() {},
		drawTimer() {},
		stopClock() {},
		registerPageMainAction() {},
		ANSWER,
		CHOICES,
		CHOICE,
		CONFIRM_TWO,
		NEXT,
		NEXT_WORD,
	};
	runInNewContext(questionScript, context);
	return { context, element };
}
