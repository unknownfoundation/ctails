import { REPOSITORY_LAYOUT } from "../../../scripts/shared/config/repository-layout.mjs";
import { BUNDLE_SETTINGS } from "../../../scripts/shared/config/bundles.mjs";
import { readSiteBuild } from "../../../src/shared/build/places.mjs";
import {
	copyFixtureFiles,
	ROOT,
} from "../../../scripts/shared/testing/roots.mjs";
import { after } from "node:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildBrowserBundle } from "../../../scripts/shared/browser-bundles/build-browser-bundle.mjs";
import { listBrowserScriptSourcePaths } from "../../../scripts/shared/browser-bundles/list-browser-modules.mjs";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../scripts/shared/testing/fixtures/check-tree.mjs";
import { runInNewContext } from "node:vm";
import { formatHtmlText } from "../../../src/shared/markup/escape.mjs";
import { renderExplanationMark } from "../../../src/cloudballoon/features/quiz/views/question-markup.mjs";
import { buildQuestionSource } from "../../../src/cloudballoon/features/quiz/engine/evidence.mjs";
import { formatWord } from "../../../src/cloudballoon/build/content/locales.mjs";
import {
	ANSWER,
	CHOICE,
	CHOICES,
	CONFIRM_TWO,
	NEXT,
	NEXT_WORD,
	STEM,
	TIMER,
} from "../../../src/cloudballoon/features/quiz/consts/quiz-selectors.mjs";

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
  export const readQuizElement = (...args) => globalThis.readQuizElement(...args);
  export const listQuizElements = (...args) => globalThis.listQuizElements(...args);
  export const writeWord = (...args) => globalThis.writeWord(...args);
  export const formatWord = (...args) => globalThis.formatWord(...args);
  export const sound = { play: (...args) => globalThis.sound?.play(...args) };
  export const { questionCards, end, world } = globalThis;
`,
);
replaceModule(
	"features/quiz/managers/answer-timer.mjs",
	`
  export const isClockAway = () => false;
  export const applyClockReturn = () => {};
  export const applyClockVisibility = () => {};
  export const startAnswerClock = () => {};
  export const stopClock = () => {};
  export const showTimer = () => {};
  export const applyClockState = () => {};
  export const showClockSignal = () => {};
  export const isClockAvailable = () => true;
`,
);
replaceModule(
	"features/quiz/managers/quiz-visit.mjs",
	`export const answerHistory = { saveAnsweredId: (...args) => globalThis.answerHistory?.saveAnsweredId(...args) };`,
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
  export const showLanding = () => {};
  export const showFlightScore = () => {};
`,
);
const { text: questionScript } = buildBrowserBundle(
	fixtureRoot,
	{
		output: "question-probe.js",
		contents: `
  import { bindQuizSession, applySittingTransition, applyQuizInput } from './src/cloudballoon/features/quiz/managers/quiz-session.mjs';
  import { bindQuestionDispatch, showQuestion } from './src/cloudballoon/features/quiz/managers/question-controls.mjs';
  import { sittingState } from './src/cloudballoon/features/quiz/managers/sitting-state.mjs';
  bindQuestionDispatch(applyQuizInput);
  bindQuizSession(() => {}, {
    bindScoreFlightEndings() {},
    stopEnding() {},
    showLanding() {},
    showFlightScore() {},
  });
  sittingState.liveCard = {classList:{add(){}}};
  sittingState.sitting = {choiceOrders:{fixture:[]}};
  Object.assign(globalThis, { applySittingTransition, showQuestion, sittingState });
`,
	},
	BUNDLE_SETTINGS,
);
export function feature(choices = []) {
	const element = {
		outerHTML: "",
		addEventListener: () => undefined,
		replaceChildren: () => undefined,
		getAttribute() {
			return "question-1-progress question-time";
		},
		setAttribute: () => undefined,
		remove: () => undefined,
		querySelector() {
			return element;
		},
		querySelectorAll() {
			return [];
		},
		classList: {
			add: () => undefined,
			remove: () => undefined,
			toggle: () => undefined,
		},
		dataset: {},
	};
	const context = {
		readQuizElement: () => element,
		listQuizElements: () => [],
		world: { dataset: {}, classList: { remove: () => undefined } },
		window: element,
		document: element,
		end: element,
		questionCards: [{ cloneNode: () => element }],
		controls: () => ({ question: { id: "fixture", choices } }),
		evidence: () => ({ choices }),
		buildRenderedVerdictLinks: () => () => "",
		renderSourceLinks: () => undefined,
		formatWord,
		renderExplanationMark,
		buildQuestionSource,
		pendingSignals: [],
		SIGNAL_LOG: ".signal-log",
		STEM,
		TIMER,
		formatHtmlText: formatHtmlText,
		writeWord: () => undefined,
		showTimer: () => undefined,
		stopClock: () => undefined,
		bindPageMainAction: () => undefined,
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
