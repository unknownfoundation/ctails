// Rendered cases for the windows of Cloud Forest and Cloud Balloon: where a window keeps its actions, how its settings
// differ from them, what the question window and the pause hold, and the shapes of Forest's controls.
import assert from "node:assert/strict";
import { registerForestSetupAndQuestionWindowCases } from "./register-forest-setup-and-question-window-cases.mjs";
import { registerForestChoiceAndSourceWindowCases } from "./register-forest-choice-and-source-window-cases.mjs";
import { registerForestRulesAndResultsWindowCases } from "./register-forest-rules-and-results-window-cases.mjs";
import { buildBalloonSetupAndWindowCases } from "./build-balloon-setup-and-window-cases.mjs";
import { buildBalloonQuestionReadingCases } from "./build-balloon-question-reading-cases.mjs";
import { buildBalloonChoiceWindowCases } from "./build-balloon-choice-window-cases.mjs";

const QUESTIONS_PATTERN = /\b\d+\s+questions?\b/i;

const QUESTIONS_EXPRESSION = /^\d+ questions$/;

const QUESTIONS_TEXT_PATTERN = /^\d+ questions?$/;

const SHADOW_0PX_PATTERN =
	/^rgb\(\d+, \d+, \d+\) \d+(\.\d+)?px \d+(\.\d+)?px 0px 0px$/;

const MATCH_TEXT_PATTERN = /^[^:]+: .+$/;

const PHONE = { width: 360, height: 740, mobile: true };

const TABLET = { width: 840, height: 900, mobile: false };

const DESKTOP = { width: 1440, height: 900, mobile: false };

const MID_DESKTOP = { width: 1000, height: 900, mobile: false };

const WIDTHS = [PHONE, TABLET, DESKTOP];

// the four games on the page of the games, in one row on a wide screen; the three choices of a question of types
const GAMES_ON_OFFER = 4;

const CHOICES_OF_A_QUESTION = 3;

const HALF_PIXEL = 0.5;

const ONE_PIXEL = 1;

const CONTRAST_AA = 4.5;

const BUTTON_HEIGHT = 44;

// readings of the bar a quarter second apart across three quarters of a second: a bar that steps once a second stands still in two of them
const BAR_SETTLE = 1100;

const BAR_GAP = 250;

const BAR_READINGS = 4;

// long enough for the clock to tick twice, so a bar that steps once a second has stepped
// three whole rows of quizzes stand on the first phone screen under the title and the clear action
const PHONE_FIRST_SCREEN_ROWS = 3;

// the four names of a question's kind (src/shared/locales/kind.mjs); none stands on a Balloon page
const KIND_WORDS = [
	"How it works",
	"What it is",
	"When to take it",
	"Which to pick",
];

const GAME_STATES = [
	["last-card", "?screen=table&game=last-card&state=question"],
	["collect", "?screen=table&game=collect&state=question"],
	["ladder", "?screen=table&game=ladder&state=question"],
	["flash", "?screen=table&game=flash&state=question"],
];

const CONTROL_SHAPE_ADDRESSES = [
	"?screen=setup&step=players&game=last-card",
	"?screen=setup&step=game&game=last-card",
	"?screen=table&game=last-card&state=picked",
	"?screen=question&state=right",
	"?screen=table&game=last-card&state=question&pause=pressed",
	"",
	"?screen=table&game=last-card&state=your-turn",
];

const DASH_CHECK_ADDRESSES = [
	"",
	"?screen=setup&step=game&game=collect&seats=4&areas=identity",
	"?screen=setup&step=players&game=last-card",
	"?screen=table&game=last-card&state=picked",
	"?screen=table&game=last-card&state=question&pause=pressed",
];

// the page side: each function is sent to the browser whole, so it holds no name of this file
const windowBoxes = (dialogSelector, optionSelector, chosenSelector) => {
	const dialog = document.querySelector(dialogSelector);
	if (!dialog?.checkVisibility()) return null;
	const box = (element) => {
		const { left, top, right, bottom } = element.getBoundingClientRect();
		return { left, top, right, bottom };
	};
	const style = getComputedStyle(dialog);
	const probe = document.createElement("span");
	probe.style.padding = "var(--panel-padding)";
	dialog.append(probe);
	const inset = parseFloat(getComputedStyle(probe).paddingLeft);
	probe.remove();
	const row = dialog.querySelector(".dialog-sheet-actions");
	const foot = row?.closest(".dialog-sheet-foot");
	const actions = row
		? [...row.querySelectorAll(".action-button")].filter((button) =>
				button.checkVisibility(),
			)
		: [];
	const headerActions = [...dialog.querySelectorAll("header .action-button")]
		.filter((button) => button.checkVisibility())
		.map((button) => {
			const { left, top, right, bottom } = button.getBoundingClientRect();
			return { left, top, right, bottom, text: button.textContent.trim() };
		});
	const face = (button) => button.querySelector(":scope > span") ?? button;
	const naturalWidth = (element) => {
		const words = document.createRange(),
			computedStyle = getComputedStyle(element);
		words.selectNodeContents(element);
		return (
			words.getBoundingClientRect().width +
			parseFloat(computedStyle.paddingLeft) +
			parseFloat(computedStyle.paddingRight)
		);
	};
	const scroller =
		dialog.querySelector(".set-pages, .set-fields, .question-body") ?? dialog;
	const options = optionSelector
		? [...dialog.querySelectorAll(optionSelector)].filter((option) =>
				option.checkVisibility(),
			)
		: [];
	const chosen = chosenSelector ? dialog.querySelector(chosenSelector) : null;
	return {
		dialog: box(dialog),
		inset,
		padding: {
			left: parseFloat(style.paddingLeft),
			right: parseFloat(style.paddingRight),
			bottom: parseFloat(style.paddingBottom),
		},
		row: row && {
			...box(row),
			ruleWidth: parseFloat(getComputedStyle(foot ?? row).borderTopWidth),
			isFooter: Boolean(foot),
		},
		headerActions,
		actions: actions.map((button) => ({
			...box(button),
			quiet: button.classList.contains("quiet-button"),
			background: getComputedStyle(face(button)).backgroundColor,
			text: button.textContent.trim(),
			natural: naturalWidth(face(button)),
		})),
		scroller: box(scroller),
		options: options.map((option) => ({
			...box(option),
			background: getComputedStyle(
				option.querySelector(":scope > span") ?? option,
			).backgroundColor,
		})),
		chosenBackground: chosen
			? getComputedStyle(chosen.querySelector(":scope > span") ?? chosen)
					.backgroundColor
			: null,
	};
};

const overlap = (first, second) => {
	return (
		Math.min(first.right, second.right) - Math.max(first.left, second.left) >
			HALF_PIXEL &&
		Math.min(first.bottom, second.bottom) - Math.max(first.top, second.top) >
			HALF_PIXEL
	);
};

const assertWindowActions = (measure, label, { settings }) => {
	assert.ok(measure, `${label}: the window is open`);
	const {
		dialog,
		inset,
		padding,
		row,
		actions,
		headerActions,
		options,
		scroller,
		chosenBackground,
	} = measure;
	assert.ok(actions.length > 0, `${label}: the window has footer actions`);
	assert.equal(headerActions.length, 0, `${label}: the header has no actions`);
	assert.ok(
		padding.left >= inset - HALF_PIXEL &&
			padding.right >= inset - HALF_PIXEL &&
			padding.bottom >= inset - HALF_PIXEL,
		label +
			": the window pads by the family inset " +
			inset +
			" (left " +
			padding.left +
			", right " +
			padding.right +
			", bottom " +
			padding.bottom +
			")",
	);
	for (const action of actions) {
		assert.ok(
			action.left >= dialog.left + padding.left - HALF_PIXEL &&
				action.right <= dialog.right - padding.right + HALF_PIXEL &&
				action.bottom <= dialog.bottom - padding.bottom + HALF_PIXEL,
			`${label}: ${action.text} lies inside the window's padding`,
		);
	}
	if (!settings) return;
	assert.ok(
		row?.isFooter && row.ruleWidth > 0,
		`${label}: the actions are the window's footer, under a rule`,
	);
	const [first, last] = [actions[0], actions.at(-1)];
	const main = actions.filter((action) => !action.quiet).at(-1);
	assert.ok(main, `${label}: a main action`);
	assert.ok(
		Math.abs(main.right - row.right) <= ONE_PIXEL,
		`${label}: the main action stands at the row's end`,
	);
	if (actions.length > 1) {
		assert.ok(
			first.quiet && Math.abs(first.left - row.left) <= ONE_PIXEL,
			`${label}: Back stands at the row's start`,
		);
		assert.ok(last === main, `${label}: the main action is last`);
	}
	for (const option of options) {
		assert.notEqual(
			main.background,
			option.background,
			`${label}: the main action is no option's colour`,
		);
		const visible = {
			left: option.left,
			right: option.right,
			top: Math.max(option.top, scroller.top),
			bottom: Math.min(option.bottom, scroller.bottom),
		};
		assert.ok(
			!overlap(visible, row),
			`${label}: the footer overlaps no option`,
		);
	}
	if (chosenBackground)
		assert.notEqual(
			main.background,
			chosenBackground,
			`${label}: the main action is not the chosen option's colour`,
		);
	for (const action of actions.filter((candidate) => candidate.quiet)) {
		assert.notEqual(
			action.background,
			options[0]?.background ?? "",
			`${label}: the quiet action is no option's colour`,
		);
	}
};

const pressableShapes = () => {
	const TARGET = 44,
		ROUNDING_TOLERANCE = 0.5;
	const visible = (element) =>
		element.checkVisibility({ visibilityProperty: true }) &&
		!element.closest("[hidden],[inert]");
	const bad = [];
	for (const element of document.querySelectorAll(
		"button, a[href], summary, [role=button], .choice-item, .press-control, .chip",
	)) {
		if (!visible(element) || element.closest(".fam")) continue;
		for (const part of [element, element.querySelector(":scope > span")].filter(
			Boolean,
		)) {
			const { width, height } = part.getBoundingClientRect();
			if (!(width && height)) continue;
			const style = getComputedStyle(part);
			const radius = Math.max(
				...["TopLeft", "TopRight", "BottomLeft", "BottomRight"].map((corner) =>
					parseFloat(style[`border${corner}Radius`]),
				),
			);
			const isSmallRoundIcon =
				Math.abs(width - height) <= 1 && height <= TARGET;
			if (radius >= height / 2 - ROUNDING_TOLERANCE && !isSmallRoundIcon)
				bad.push(
					(element.className || element.localName) +
						" " +
						Math.round(width) +
						"x" +
						Math.round(height) +
						" r" +
						radius,
				);
		}
	}
	return bad;
};

const dashedControls = () => {
	const bad = [];
	for (const element of document.querySelectorAll("body *")) {
		if (!element.checkVisibility()) continue;
		const style = getComputedStyle(element);
		if (
			[
				"outlineStyle",
				"borderTopStyle",
				"borderBottomStyle",
				"borderLeftStyle",
				"borderRightStyle",
			].some((property) => style[property] === "dashed")
		) {
			bad.push(`${element.localName}.${element.className}`);
		}
	}
	return bad;
};

// the roles and the painted marks of the open question's choices, read in the browser
const shapeOfChoices = () => {
	const choices = [
		...document.querySelectorAll(".question.is-current .choice"),
	];
	return {
		count: choices.length,
		roles: choices.map((choice) => choice.getAttribute("role")),
		marks: choices.map((choice) => {
			const mark = choice.querySelector(".choice-mark");
			const { height } = mark.getBoundingClientRect();
			return {
				height,
				radius: parseFloat(getComputedStyle(mark).borderTopLeftRadius),
			};
		}),
	};
};

const _colourOf = (selector, property) => {
	const element = document.querySelector(selector);
	return element ? getComputedStyle(element)[property] : null;
};

const contrastOf = (selector) => {
	const element = document.querySelector(selector);
	if (!element) return null;
	// the relative luminance and the contrast ratio of WCAG 2.2 (1.4.3): the sRGB curve, its channel weights and its flare of 0.05
	const RGB_CHANNELS = 3,
		CHANNEL_MAX = 255,
		LINEAR_BELOW = 0.03928,
		LINEAR_DIVISOR = 12.92,
		CURVE_OFFSET = 0.055,
		CURVE_DIVISOR = 1.055,
		CURVE_POWER = 2.4;
	const WEIGHTS = [0.2126, 0.7152, 0.0722],
		FLARE = 0.05;
	const channels = (css) =>
		css
			.match(/[\d.]+/g)
			.slice(0, RGB_CHANNELS)
			.map(Number);
	const luminance = (rgb) =>
		rgb
			.map((value) => {
				const c = value / CHANNEL_MAX;
				return c <= LINEAR_BELOW
					? c / LINEAR_DIVISOR
					: ((c + CURVE_OFFSET) / CURVE_DIVISOR) ** CURVE_POWER;
			})
			.reduce((sum, channel, index) => sum + channel * WEIGHTS[index], 0);
	const style = getComputedStyle(element);
	const [a, b] = [
		luminance(channels(style.color)),
		luminance(channels(style.backgroundColor)),
	].sort((x, y) => y - x);
	return (a + FLARE) / (b + FLARE);
};

export const forestWindowCases = ({ test, testAtViews, page, tab, built }) => {
	registerForestSetupAndQuestionWindowCases({
		testAtViews,
		widths: WIDTHS,
		page,
		windowBoxes,
		assertWindowActions,
		phone: PHONE,
		desktop: DESKTOP,
		gameStates: GAME_STATES,
		onePixel: ONE_PIXEL,
	});

	registerForestChoiceAndSourceWindowCases({
		testAtViews,
		phone: PHONE,
		desktop: DESKTOP,
		page,
		halfPixel: HALF_PIXEL,
		contrastOf,
		built,
		tab,
		buttonHeight: BUTTON_HEIGHT,
		onePixel: ONE_PIXEL,
		contrastAa: CONTRAST_AA,
	});

	registerForestRulesAndResultsWindowCases({
		testAtViews,
		phone: PHONE,
		midDesktop: MID_DESKTOP,
		desktop: DESKTOP,
		page,
		gamesOnOffer: GAMES_ON_OFFER,
		onePixel: ONE_PIXEL,
		controlShapeAddresses: CONTROL_SHAPE_ADDRESSES,
		pressableShapes,
		dashCheckAddresses: DASH_CHECK_ADDRESSES,
		dashedControls,
		test,
	});
};

export const balloonWindowCases = ({ page, url, width }) => {
	const setup = `${url.split("?")[0]}?screen=setup`;
	const short = `${url.split("?")[0]}?screen=setup&area=identity`;
	const home = `${url.split("?")[0]}?screen=home`;
	const ready = () => document.querySelector("dialog:modal") !== null;
	const at = (state) => url.split("?")[0] + state;
	const questionShown = () =>
		document.querySelector(".question.is-current .stem") !== null &&
		document.querySelector(".world")?.classList.contains("settled");
	const opened = async (address, until) => {
		await page.open(address);
		await page.until(until, "the page did not settle");
	};
	return [
		...buildBalloonSetupAndWindowCases({
			opened,
			setup,
			assertWindowActions,
			page,
			windowBoxes,
			width,
			at,
			onePixel: ONE_PIXEL,
			halfPixel: HALF_PIXEL,
			ready,
			shadow0PxPattern: SHADOW_0PX_PATTERN,
			short,
			dashedControls,
			home,
			barSettle: BAR_SETTLE,
			barReadings: BAR_READINGS,
			barGap: BAR_GAP,
			questionsTextPattern: QUESTIONS_TEXT_PATTERN,
			phone: PHONE,
			phoneFirstScreenRows: PHONE_FIRST_SCREEN_ROWS,
		}),
		...buildBalloonQuestionReadingCases({
			opened,
			at,
			questionShown,
			page,
			kindWords: KIND_WORDS,
			onePixel: ONE_PIXEL,
			halfPixel: HALF_PIXEL,
		}),
		...buildBalloonChoiceWindowCases({
			opened,
			at,
			questionShown,
			page,
			choicesOfAQuestion: CHOICES_OF_A_QUESTION,
			matchTextPattern: MATCH_TEXT_PATTERN,
			shapeOfChoices,
			halfPixel: HALF_PIXEL,
			questionsPattern: QUESTIONS_PATTERN,
			questionsExpression: QUESTIONS_EXPRESSION,
		}),
	];
};
