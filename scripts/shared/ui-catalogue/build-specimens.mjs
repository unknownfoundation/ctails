import { ROW_FRAMES } from "./settings.mjs";
// Specimens supply content and state to the family renderers, or the same
// markup contract used by product views where the family owns only CSS.
import { renderChoiceFace } from "../../../src/shared/controls/render-choice-face.mjs";
import { renderNoticeHost } from "../../../src/shared/windows/render-notice-host.mjs";
import {
	renderConfirmationSheet,
	renderReadingSheet,
	renderRuledSheetActions,
} from "../../../src/shared/windows/sheet.mjs";
import {
	renderSourceLinks,
	renderSectionSources,
} from "../../../src/shared/sources/source-links.mjs";
import { renderWebSearch } from "../../../src/shared/sources/render-web-search.mjs";
import {
	renderFoot,
	renderFootScene,
} from "../../../src/shared/build/foot.mjs";
import { renderBar } from "../../../src/shared/build/render-bar.mjs";
import { formatHtmlText } from "../../../src/shared/markup/escape.mjs";
import { readFamilyWord } from "../../../src/shared/build/words.mjs";
import aboutWords from "../../../src/shared/locales/about.mjs";
import { drawing } from "../../../src/cloudballoon/build/content/drawings.mjs";
import { renderServiceIcon } from "../../../src/cloudballoon/build/templates/quiz/service-icon.mjs";
import { QUIZ_VERDICT_GLYPHS } from "../../../src/cloudballoon/build/templates/quiz/verdict-heading.mjs";
import { renderFoot as renderSunsetFoot } from "../../../src/cloudsunset/build/templates/foot-view.mjs";

const ASSET_FOLDER = "src/shared/assets/";
const SHEET_ACTIONS = {
	id: "example",
	question: "Continue?",
	consequence: "You can return to this page.",
	safe: { label: "Cancel", action: "cancel" },
	commit: { label: "Continue", action: "continue" },
	ruledActions: true,
};
const STATES = Object.freeze(["Normal", "Hover", "Focus", "Pressed"]);
const STATE_MARKS = Object.freeze({
	hover: "catalogue-hover is-hover",
	focus: "catalogue-focus is-focus",
	pressed: "catalogue-active is-down",
});
const FIRST_CLASS = /class="/;
const SITE_LOGO = /src="[^"]*logos\/([^"]+)"/g;
const SOURCE_CLASS =
	/class="(?=source-link\b|section-source\b|web-search-mark\b)/g;
const BAR_CLASS = /class="(?=fam-item|family-button)/g;
const FOOT_CLASS =
	/class="(?=foot-maker"|foot-link"|press-control foot-about")/g;
const NOTICE_CLOSE_CLASS = /class="(?=notice-close")/;
const ANCHOR_ADDRESS = /(<a\b[^>]*?\shref=)"[^"]*"/g;

const renderState = (markup, state, pattern) => {
	const mark = STATE_MARKS[state.toLowerCase()];
	if (!mark) return markup;
	return markup.replace(pattern, (match) => match + mark + " ");
};

const renderStates = (render, names = STATES) =>
	names.map((name) => ({ name, markup: render(name) }));

const renderAction = (state, isQuiet = false) => {
	const sheet = renderConfirmationSheet(SHEET_ACTIONS);
	const buttons = sheet.match(/<button\b[\s\S]*?<\/button>/g);
	const button = buttons[isQuiet ? 0 : 1];
	return state === "Disabled"
		? button.replace("<button ", "<button disabled ")
		: renderState(button, state, FIRST_CLASS);
};

const renderChoice = (state, role = "radio") => {
	const picked = ["Picked", "Right", "Wrong"].includes(state);
	const status = ["Picked", "Right", "Answer", "Wrong", "Locked"].includes(
		state,
	)
		? state.toLowerCase()
		: "rest";
	const variant = state === "Capped" ? " is-capped" : "";
	const button = `<button type="button" class="choice${variant}" role="${role}" aria-checked="${picked}" data-state="${status}"${state === "Disabled" ? " disabled" : ""}>${renderChoiceFace({ text: "<span>Amazon S3</span>", note: state === "Answer" ? '<span class="choice-note">Answer</span>' : "" })}</button>`;
	return `<svg width="0" height="0" aria-hidden="true"><defs>${QUIZ_VERDICT_GLYPHS}</defs></svg><ul class="choices"><li role="none">${renderState(button, state, FIRST_CLASS)}</li></ul>`;
};

const renderNotice = (isError, hasRetry) =>
	renderNoticeHost(readFamilyWord)
		.replace(
			'class="page-notice"',
			`class="page-notice notice-specimen" data-kind="${isError ? "error" : "info"}"`,
		)
		.replace(
			'id="notice-message"></p>',
			'id="notice-message">This is a notice.</p>',
		)
		.replace(
			"data-notice-retry",
			`data-notice-retry${hasRetry ? "" : " hidden"}`,
		)
		.replace(
			'class="notice-close-slot"',
			`class="notice-close-slot"${isError ? "" : " hidden"}`,
		)
		.replace(
			"data-notice-acknowledge",
			`data-notice-acknowledge${hasRetry ? " hidden" : ""}`,
		);

const TIMER_FIGURES = new Map([
	["none", "1:15"],
	["60", "1:00"],
	["30", "0:30"],
	["10", "0:10"],
	["paused", "0:30"],
	["up", "0:00"],
]);
const renderTimer = (signal) => {
	const figure = TIMER_FIGURES.get(signal);
	return `<div class="timer is-still" data-signal="${signal}" style="--left:0.35"><div class="timer-top"><span class="timer-say"><span class="timer-glyph"><i></i><i></i></span>Time left</span><span class="timer-figure">${figure}</span></div><div class="bar" aria-hidden="true"><span class="bar-fill"></span><span class="pips"><i></i><i></i><i></i></span></div></div>`;
};

const renderRow = (isOpen) =>
	`<ul class="rows"><li class="row${isOpen ? " is-open" : ""}"><div class="row-head"><div class="row-name">Amazon S3</div><span class="row-line">Object storage</span><button class="row-knob press-control" aria-expanded="${isOpen}"><span class="press-face"><span class="plus"></span></span></button></div><div class="row-card"${isOpen ? "" : " hidden"}><p>Store objects in a bucket.</p><ul><li>Objects</li></ul></div></li></ul>`;

const renderPress = (state, isRow = false) => {
	const markup = `<label class="press-control${isRow ? " press-row" : ""}"><input type="checkbox" hidden${state === "Disabled" ? " disabled" : ""}><span class="press-face">Choose</span></label>`;
	return renderState(markup, state, FIRST_CLASS);
};

const renderMasthead = ({ product, logo }, isLarge, state) => {
	const name = readFamilyWord("bar.products." + product);
	const content = `<img class="masthead-logo" src="${logo}" alt=""><span class="masthead-name"><span class="masthead-cloud">Cloud</span> <span class="masthead-wordmark">${name}</span></span>`;
	const heading = isLarge
		? `<h1 class="masthead-content">${content}</h1>`
		: renderState(
				`<a href="#specimen" class="masthead-content">${content}</a>`,
				state,
				FIRST_CLASS,
			);
	return `<div class="masthead-block masthead-${isLarge ? "large" : "small"}">${heading}</div>`;
};

const renderSourceSpecimen = (state, kind) => {
	const word = readFamilyWord;
	const awsPage = {
		name: "Amazon S3",
		address:
			"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
	};
	const cards = [
		{ name: "Amazon S3", address: "../cloudsoup/storage/index.html#s3" },
	];
	if (kind === "wrapped")
		return renderElement(
			"div",
			"catalogue-wrapped",
			renderSourceLinks({
				cards: [
					{ ...cards[0], name: "Amazon Simple Storage Service (Amazon S3)" },
				],
				namedCards: true,
				word,
				escape: formatHtmlText,
			}),
		);
	const webSearch = renderWebSearch({
		subject: {
			type: "section",
			kind: "comps",
			service: "Amazon S3",
			subHeading: "Storage",
			items: ["Bucket"],
		},
		word,
		escape: formatHtmlText,
		mark: kind === "section",
	});
	const markup =
		kind === "section"
			? renderSectionSources({
					pages: [awsPage],
					word,
					escape: formatHtmlText,
				}) + webSearch
			: renderSourceLinks({
					cards,
					awsPage,
					word,
					escape: formatHtmlText,
					webSearch,
					compact: kind === "compact",
					large: kind === "large",
				});
	return renderState(markup, state, SOURCE_CLASS);
};

const buildRow = (name, files, states) => ({
	name,
	files,
	states,
	...ROW_FRAMES.find((setting) => setting.name === name),
});
const one = (markup) => [{ name: "Normal", markup }];
const renderElement = (tag, className, body) =>
	`<${tag}${className ? ' class="' + className + '"' : ""}>${body}</${tag}>`;

const buildButtonRows = (read) => [
	buildRow(
		"Main button",
		["controls/button.css"],
		renderStates((state) => renderAction(state), [...STATES, "Disabled"]),
	),
	buildRow(
		"Quiet button",
		["controls/button.css"],
		renderStates((state) => renderAction(state, true), [...STATES, "Disabled"]),
	),
	buildRow(
		"Press control",
		["controls/press.css", "controls/button.css"],
		renderStates((state) => renderPress(state), [...STATES, "Disabled"]),
	),
	buildRow(
		"Press row",
		["controls/press.css"],
		renderStates((state) => renderPress(state, true), [...STATES, "Disabled"]),
	),
	buildRow(
		"Wide button",
		["controls/button.css"],
		renderStates(
			(state) =>
				renderAction(state).replace(
					"action-button",
					"action-button wide-button",
				),
			[...STATES, "Disabled"],
		),
	),
	buildRow(
		"Button with mark",
		["controls/button.css"],
		renderStates(
			(state) =>
				renderAction(state)
					.replace("action-button", "action-button action-mark")
					.replace(
						"<span>Continue",
						"<span>" +
							read("src/cloudsoup/assets/drawings/arrow-next.svg") +
							"Continue",
					),
			[...STATES, "Disabled"],
		),
	),
	buildRow(
		"Counter",
		["controls/question-progress.css"],
		one(renderElement("span", "counter", "3 / 10")),
	),
	buildRow(
		"Choice",
		["controls/choice.css"],
		renderStates(
			(state) => renderChoice(state),
			[
				...STATES,
				"Picked",
				"Right",
				"Answer",
				"Wrong",
				"Locked",
				"Capped",
				"Disabled",
			],
		),
	),
	buildRow(
		"Multiple choice",
		["controls/choice.css"],
		renderStates(
			(state) => renderChoice(state, "checkbox"),
			[
				...STATES,
				"Picked",
				"Right",
				"Answer",
				"Wrong",
				"Locked",
				"Capped",
				"Disabled",
			],
		),
	),
];

const buildControlRows = ({ icon, read }) => [
	buildRow(
		"Disclosure row",
		["controls/row.css"],
		[
			{ name: "Closed", markup: renderRow(false) },
			{ name: "Open", markup: renderRow(true) },
		],
	),
	buildRow(
		"Named service",
		["controls/service.css"],
		one(`<span class="named-service">${icon} Amazon S3</span>`),
	),
	buildRow(
		"Small service label",
		["controls/service.css"],
		one(`<span class="named-service small">${icon} Amazon S3</span>`),
	),
	buildRow(
		"Letter tile",
		["controls/letter-tile.css"],
		one(
			'<span class="service-icon letter-tile">' +
				// the specimen keeps the final line break of the drawing file
				drawing("letter-tile", { letter: "S" }) +
				"\n" +
				"</span>",
		),
	),
	buildRow(
		"Kind signs",
		["controls/service.css"],
		one(
			'<ul class="signs"><li><svg class="sign" viewBox="0 0 16 16"><circle class="what-symbol" cx="8" cy="8" r="7"/></svg>What</li><li><svg class="sign" viewBox="0 0 16 16"><rect class="when-symbol" width="16" height="16"/></svg>When</li><li><svg class="sign" viewBox="0 0 16 16"><path class="which-symbol" d="M8 0 16 16H0Z"/></svg>Which</li><li><svg class="sign" viewBox="0 0 16 16"><path class="how-symbol" d="M8 0 16 8 8 16 0 8Z"/></svg>How</li></ul>',
		),
	),
	buildRow(
		"Status mark",
		["controls/status-marks.css"],
		one(
			'<span class="status-mark">' +
				read("src/cloudsoup/assets/drawings/half-sun.svg") +
				"Closing</span>",
		),
	),
	buildRow(
		"Question pick count",
		["controls/choice.css"],
		one('<p class="rule-line">Pick two <span class="count">1 of 2</span></p>'),
	),
	buildRow(
		"Timer",
		["controls/timer.css", "controls/timer.motion.css"],
		["none", "60", "30", "10", "paused", "up"].map((signal) => ({
			name: signal,
			markup: renderTimer(signal),
		})),
	),
	buildRow(
		"Verdict mark",
		["controls/verdict-mark.css"],
		[
			{
				name: "Right",
				markup:
					'<svg class="verdict-mark" viewBox="0 0 24 24"><path d="M2 12 9 19 22 5 19 2 9 14 5 9Z"/></svg>',
			},
			{
				name: "Wrong",
				markup:
					'<svg class="verdict-mark" viewBox="0 0 24 24"><path d="m3 0 9 9 9-9 3 3-9 9 9 9-3 3-9-9-9 9-3-3 9-9-9-9Z"/></svg>',
			},
		],
	),
];

const buildWindowRows = () => [
	buildRow(
		"Reading window",
		["windows/sheet-shapes.css", "styles/surfaces.css"],
		[
			{
				name: "Reading",
				markup: renderReadingSheet({
					id: "reading",
					heading: "About this page",
					close: "Close",
					body: renderElement(
						"div",
						"about-sheet-body",
						renderElement(
							"p",
							"about-tagline",
							"Read the page at your own pace.",
						) +
							renderElement(
								"section",
								"",
								renderElement("h3", "", "Sources") +
									renderSourceSpecimen("Normal", "normal"),
							),
					),
					initiallyOpen: true,
					ruledActions: true,
				}),
				behavior: "reading",
			},
			{
				name: "Modal",
				markup: renderReadingSheet({
					id: "reading",
					heading: "About this page",
					close: "Close",
					body: "<p>Read the page at your own pace.</p>",
					ruledActions: true,
				}),
			},
		],
	),
	buildRow(
		"Confirmation window",
		["windows/sheet-shapes.css"],
		[
			{ name: "Normal", markup: renderConfirmationSheet(SHEET_ACTIONS) },
			{
				name: "Urgent",
				markup: renderConfirmationSheet({ ...SHEET_ACTIONS, urgent: true }),
			},
			{
				name: "Compact actions",
				markup: renderConfirmationSheet({
					...SHEET_ACTIONS,
					compactActions: true,
				}),
			},
		],
	),
	buildRow(
		"Setup window actions",
		["windows/sheet-shapes.css"],
		one(
			`<dialog class="dialog-sheet" id="setup"><h2>Setup</h2><p>Choose your settings.</p>${renderRuledSheetActions(renderAction("Normal", true) + renderAction("Normal")).replace("dialog-sheet-actions", "dialog-sheet-actions dialog-sheet-actions-setup")}</dialog>`,
		),
	),
	buildRow(
		"Dividing line before buttons",
		["windows/sheet-shapes.css"],
		[
			{
				name: "Window",
				markup: renderRuledSheetActions(
					renderAction("Normal", true) + renderAction("Normal"),
				),
			},
			{
				name: "Question",
				markup: renderElement(
					"article",
					"question",
					renderElement(
						"div",
						"question-actions dialog-sheet-actions",
						renderAction("Normal").replace(
							"action-button",
							"action-button next",
						),
					),
				),
			},
		],
	),
	buildRow(
		"Notice",
		["windows/notice.css", "windows/notice.motion.css"],
		[
			{ name: "Information", markup: renderNotice(false, false) },
			{ name: "Error", markup: renderNotice(true, false) },
			{ name: "Retry", markup: renderNotice(true, true) },
			{
				name: "Close hover",
				markup: renderState(
					renderNotice(true, false),
					"Hover",
					NOTICE_CLOSE_CLASS,
				),
			},
			{
				name: "Close focus",
				markup: renderState(
					renderNotice(true, false),
					"Focus",
					NOTICE_CLOSE_CLASS,
				),
			},
			{
				name: "Entering",
				markup: renderNotice(false, false).replace(
					'class="page-notice',
					'data-enter class="page-notice',
				),
			},
			{
				name: "Leaving",
				markup: renderNotice(false, false).replace(
					'class="page-notice',
					'data-leave class="page-notice',
				),
			},
		],
	),
	buildRow(
		"Credits",
		["windows/credits.css"],
		one(
			renderElement(
				"ul",
				"credits",
				renderElement(
					"li",
					"credit",
					"<h5>Fonts</h5><dl><dt>Licence</dt><dd>Open Font Licence</dd><dt>Source</dt><dd>" +
						renderElement("em", "gap-mark", "Recorded source") +
						"</dd></dl>",
				),
			),
		),
	),
];

const buildSourceRows = () => [
	buildRow(
		"Source links",
		["sources/source-links.css"],
		[
			...renderStates((state) => renderSourceSpecimen(state, "normal")),
			{
				name: "Wrapped selection",
				markup: renderSourceSpecimen("Normal", "wrapped"),
				behavior: "selection",
			},
		],
	),
	buildRow(
		"Compact source links",
		["sources/source-links.css"],
		renderStates((state) => renderSourceSpecimen(state, "compact")),
	),
	buildRow(
		"Large source links",
		["sources/source-links.css"],
		renderStates((state) => renderSourceSpecimen(state, "large")),
	),
	buildRow(
		"Section sources and web search",
		["sources/source-links.css"],
		renderStates((state) => renderSourceSpecimen(state, "section")),
	),
	buildRow(
		"Card and panel surface",
		["styles/surfaces.css"],
		[
			{
				name: "Card",
				markup: renderElement(
					"div",
					"card-surface",
					"Card " +
						renderElement("span", "soft", "Secondary text") +
						renderElement("span", "visually-hidden", "Hidden words"),
				),
			},
			{ name: "Panel", markup: '<div class="panel-surface">Panel</div>' },
		],
	),
];

const buildNavigationRows = ({ bar, about, product, logo, skipClass }) => [
	buildRow(
		"Site bar",
		[
			"navigation/site-bar.css",
			"navigation/wordmarks.css",
			"styles/surfaces.css",
		],
		[
			{ name: "Sound on", markup: bar },
			{
				name: "Sound off",
				markup: bar.replace('aria-pressed="true"', 'aria-pressed="false"'),
			},
			...renderStates(
				(state) => renderState(bar, state, BAR_CLASS),
				STATES.slice(1),
			),
		],
	),
	buildRow(
		"Masthead",
		["navigation/masthead.css"],
		[
			{
				name: "Large",
				markup: renderMasthead({ product, logo }, true, "Normal"),
			},
			...renderStates((state) =>
				renderMasthead({ product, logo }, false, state),
			),
		],
	),
	buildRow(
		"Footer",
		["navigation/foot.css", "styles/surfaces.css"],
		renderStates(
			(state) =>
				'<div class="foot-page">' +
				renderState(about, state, FOOT_CLASS) +
				"</div>",
		),
	),
	buildRow(
		"Skip link",
		["navigation/skip-link.css"],
		[
			{
				name: "Rest",
				markup: `<a href="#specimen" class="${skipClass}">Skip to content</a>`,
			},
			{
				name: "Focus",
				markup: `<a href="#specimen" class="${skipClass} catalogue-focus is-focus">Skip to content</a>`,
			},
		],
	),
	buildRow(
		"Scrollbar",
		["styles/scrollbars.css"],
		one(
			'<div class="set-fields side list soup-search open table-frame dialog-sheet" id="about" style="overflow:auto;height:64px"><p>One</p><p>Two</p><p>Three</p><p>Four</p></div>',
		),
	),
];

export const buildSpecimens = ({ product, read, embedAsset }) => {
	const logoPath = `logos/cloud-${product.slice("cloud".length)}.svg`;
	const logo = embedAsset(ASSET_FOLDER + logoPath);
	const icon = renderServiceIcon(
		embedAsset(
			ASSET_FOLDER + "icons/aws/Arch_Amazon-Simple-Storage-Service_64.svg",
		),
	);
	const buildVersion = JSON.parse(read("package.json")).version;
	const about =
		product === "cloudsunset"
			? renderSunsetFoot({ buildVersion }, "src/shared/navigation/foot.html", {
					siteFoot: renderFoot,
					drawing: (name) =>
						read(`src/cloudsunset/assets/drawings/${name}.svg`),
					about: aboutWords,
					used: new Set(),
					readRawWord: readFamilyWord,
					renderLeavingMark: () => undefined,
				})
			: renderFoot({
					page: `${product}/index.html`,
					aboutWords,
					used: new Set(),
					buildVersion,
					scene: renderFootScene(
						read(`src/${product}/assets/drawings/foot-scene.svg`),
					),
					newTab: readFamilyWord("common.newTab"),
					template: read("src/shared/navigation/foot.html"),
					links: [{ href: "index.html", word: "Home" }],
				});
	const bar = renderBar(product + "/index.html", {
		templatePath: "src/shared/navigation/site-bar.html",
	}).replace(
		SITE_LOGO,
		(_match, name) => `src="${embedAsset(ASSET_FOLDER + "logos/" + name)}"`,
	);
	const skipClass = product === "cloudsunset" ? "skip-link" : "skip";
	return [
		...buildButtonRows(read),
		...buildControlRows({ icon, read }),
		...buildWindowRows(),
		...buildSourceRows(),
		...buildNavigationRows({ bar, about, product, logo, skipClass }),
	].map((row) => ({
		...row,
		states: row.states.map((state) => ({
			...state,
			markup: state.markup.replace(
				ANCHOR_ADDRESS,
				(_match, opening) => `${opening}"#specimen"`,
			),
		})),
	}));
};
