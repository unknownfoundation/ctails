// The review's question, setup, rules and table cases at the two approved widths.

import assert from "node:assert/strict";
import { readSiteWord } from "../../../../src/cloudforest/build/content/locales.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { buildTableBoardView as buildBoardView } from "../../../../src/cloudforest/features/table/managers/board-presentation.mjs";
import { formatHtmlText } from "../../../../src/shared/markup/escape.mjs";
import { test } from "../../shared/support/register-case.mjs";
import {
	forestIndex,
	forestOrigin,
	openTable,
} from "../support/table-page.mjs";
import { openTablePreview } from "../support/table-preview.mjs";
import { registerClockQuestionAndVerdictCases } from "./register-clock-question-and-verdict-cases.mjs";
import { registerPlateAndHoverCases } from "./register-plate-and-hover-cases.mjs";
import { registerRulesSetupAndLeaveCases } from "./register-rules-setup-and-leave-cases.mjs";

const SHADOW_7PX_0PX_PATTERN = /7px 7px 0px 0px$/;

const MATCH_TEXT_PATTERN = /0:(10|0[1-9])/;

const LEFT_PATTERN = /30 s left/i;

const RING_0PX_3PX_PATTERN = /0px 0px 0px 3px inset/;

readPageInputs();

const WIDTHS = [360, 1440];

const TOLERANCE = 1;

const near = (actual, expected, tolerance = TOLERANCE) =>
	Math.abs(actual - expected) <= tolerance;

const verdict = "?screen=table&game=last-card&state=wrong";

const RULES_PAGES = ["last-card", "ladder", "collect", "flash"];

const table = "?screen=table&game=last-card&state=your-turn";

const collect = "?screen=table&game=collect&state=your-turn";

const PHONE = WIDTHS[0];

const DESKTOP = WIDTHS[1];

const CONTENT_GAP = 16;

const CHOICE_GAP = 12;

// The footer starts one content gap after the reading, and the action sits one window row gap below the rule.
const ACTION_GAP = 2 * CONTENT_GAP;

const PLAYER_TWO = ".players li:nth-child(2) .draw-animal";

const previewSession = { page: undefined };

const read = async (measure, ...args) => {
	return await previewSession.page.js(
		`(${measure})(...${JSON.stringify(args)})`,
	);
};

const open = async (query, width) => {
	await openTable({ page: previewSession.page, query, width });
	await previewSession.page.settle();
};

const openRules = async (game, width, fragment = "") => {
	assert.ok(
		await previewSession.page.load(
			new URL(`rules-${game}.html${fragment}`, forestIndex).href,
			{
				width,
				height: width === PHONE ? 740 : 900,
				wait: 300,
				origin: forestOrigin,
			},
		),
		game,
	);
	assert.deepEqual(previewSession.page.errors(), [], game);
};

const pairedVerdict = () => {
	const picks = ["ebs", "efs"];
	const right = ["s3", "efs"];
	const card = {
		id: "pair",
		suit: "which",
		kind: "which",
		print: "low",
		right,
		choiceLabels: {
			ebs: "Amazon Elastic Block Store",
			efs: "Amazon Elastic File System",
			s3: "Amazon S3",
		},
		page: {
			prompt: {
				ask: "Which two services fit?",
				clue: "The workload needs shared file and object storage.",
			},
			soup: [
				"../cloudsoup/storage/amazon-s3/index.html",
				"../cloudsoup/storage/amazon-efs/index.html",
			],
			soupNames: ["Amazon S3", "Amazon EFS"],
			sources: [
				"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
			],
			explanation: "The storage interfaces differ.",
		},
		stripHidden: true,
	};
	const question = {
		id: card.id,
		mode: "pick",
		picks,
		required: 2,
		choices: ["s3", ...picks],
		revealed: true,
		judged: true,
	};
	return buildBoardView({
		table: { game: "collect", question, results: [{ outcome: "wrong" }] },
		actions: [],
		cards: new Map([[card.id, card]]),
		names: {},
		formatWord: (key, slots, count) =>
			readSiteWord(key, count).replace(
				/\{(\w+)\}/g,
				(match, slot) => slots?.[slot] ?? match,
			),
		hasWord: () => false,
		escape: formatHtmlText,
		render: (parts) => parts,
	}).question();
};

const showPairedVerdict = async () => {
	const { body } = pairedVerdict();
	await previewSession.page.js(
		`document.querySelector('.question-content').innerHTML=${JSON.stringify(body)}`,
	);
};

const rows = (selector) => {
	return [...document.querySelectorAll(selector)].map((element) =>
		element.getBoundingClientRect().toJSON(),
	);
};

const questionOrder = () => {
	const box = (selector) =>
		document
			.querySelector(`#question-window ${selector}`)
			?.getBoundingClientRect()
			.toJSON();
	const clock = box(".timer-bar"),
		ask = box(".ask"),
		clue = box(".question-statement") ?? box(".clue"),
		choices = box(".choices"),
		action = box(".question-actions button");
	const gaps = [ask.top - clock.bottom];
	if (clue) gaps.push(clue.top - ask.bottom);
	if (clue && choices) gaps.push(choices.top - clue.bottom);
	const items = [
		...document.querySelectorAll("#question-window .choice-item"),
	].map((element) => element.getBoundingClientRect());
	return {
		clock: clock.height,
		offset: clock.top - box(".question-panel").top,
		gaps,
		actionGap: action.top - box(".question-body").bottom,
		choices: items
			.slice(1)
			.map((item, index) => item.top - items[index].bottom),
	};
};

const recordedAnswer = () => {
	const said = document.querySelector("#question-window .said");
	const range = document.createRange();
	range.selectNodeContents(said);
	const lines = [...range.getClientRects()].filter((rect) => rect.width);
	const sheet = document
		.querySelector("#question-window")
		.getBoundingClientRect();
	const first = lines[0];
	return {
		height:
			Math.max(...lines.map((rect) => rect.bottom)) -
			Math.min(...lines.map((rect) => rect.top)),
		oneLine: lines.every(
			(rect) => rect.top < first.bottom && rect.bottom > first.top,
		),
		inside:
			said.getBoundingClientRect().right <= sheet.right &&
			getComputedStyle(said).textOverflow === "ellipsis",
		recorded: parseFloat(getComputedStyle(said.querySelector("b")).fontSize),
		correct: parseFloat(
			getComputedStyle(document.querySelector("#question-window .answer b"))
				.fontSize,
		),
	};
};

test.describe("Cloud Forest question window", () => {
	openTablePreview((preview) => {
		previewSession.page = preview;
	});

	const testAtWidths = (title, run) => {
		test(title, async () => {
			for (const width of WIDTHS) {
				await run(width);
				assert.deepEqual(previewSession.page.errors(), []);
			}
		});
	};

	registerClockQuestionAndVerdictCases({
		testAtWidths,
		open,
		matchTextPattern: MATCH_TEXT_PATTERN,
		leftPattern: LEFT_PATTERN,
		read,
		questionOrder,
		near,
		contentGap: CONTENT_GAP,
		actionGap: ACTION_GAP,
		choiceGap: CHOICE_GAP,
		verdict,
		recordedAnswer,
		showPairedVerdict,
		rows,
		liveBindings: previewSession,
	});

	registerRulesSetupAndLeaveCases({
		testAtWidths,
		rulesPages: RULES_PAGES,
		openRules,
		read,
		near,
		open,
		rows,
		playerTwo: PLAYER_TWO,
		desktop: DESKTOP,
		phone: PHONE,
		ring0Px3PxPattern: RING_0PX_3PX_PATTERN,
		table,
		collect,
		liveBindings: previewSession,
	});

	registerPlateAndHoverCases({
		testAtWidths,
		table,
		open,
		near,
		desktop: DESKTOP,
		collect,
		read,
		rows,
		shadow7Px0PxPattern: SHADOW_7PX_0PX_PATTERN,
		liveBindings: previewSession,
	});
});

// Usage:
// Where an answer is said aloud and the table marks it, "Missed" and "Right" stand in the order every action row of the family has: the
// action that says no at the start, the one that says yes at the end. The first uses the quiet role and the second uses the main role. Neither is chosen when the pair appears.
// every game that shows the pair, with the address of its window after the answer is shown
const GAMES_WITH_THE_PAIR = [
	[
		"Last card",
		"?screen=table&game=last-card&state=answer-shown&answers=aloud",
	],
	["Collect", "?screen=table&game=collect&state=answer-shown&answers=aloud"],
	["Ladder", "?screen=table&game=ladder&state=answer-shown&answers=aloud"],
	["Flash cards", "?screen=table&game=flash&state=answer-shown"],
];

const ORDER = ["wrong", "right"];

const ROUNDING = 1;

// run in the page: the pair as drawn, in the order of the document, with the ground of each and of the window's main action
const readPair = () => {
	const buttons = [
		...document.querySelectorAll(".question-actions [data-verdict-pick]"),
	];
	const ground = (button) =>
		getComputedStyle(button.querySelector("span")).backgroundColor;
	const box = (button) => {
		const { left, top, width, height } = button.getBoundingClientRect();
		const face = button.firstElementChild,
			words = document.createRange(),
			style = getComputedStyle(face);
		words.selectNodeContents(face);
		const natural =
			words.getBoundingClientRect().width +
			parseFloat(style.paddingLeft) +
			parseFloat(style.paddingRight);
		return { left, top, width, height, natural };
	};
	const roles = ["action-button quiet-button", "action-button"].map(
		(className) => {
			const probe = document.createElement("button");
			probe.className = className;
			probe.innerHTML = "<span></span>";
			document.querySelector(".question-actions").append(probe);
			const colour = ground(probe);
			probe.remove();
			return colour;
		},
	);
	return {
		outcomes: buttons.map((button) => button.dataset.verdictPick),
		words: buttons.map((button) => button.textContent.trim()),
		boxes: buttons.map(box),
		grounds: buttons.map(ground),
		roles,
		pressed: buttons.filter(
			(button) =>
				button.getAttribute("aria-pressed") === "true" ||
				button === document.activeElement,
		).length,
		focusOn: document.activeElement?.id || document.activeElement?.tagName,
	};
};

test.describe("The pair of judgments, Missed and Right", () => {
	openTablePreview((preview) => {
		previewSession.page = preview;
	});
	const createPutsMissedFirstRightLastQuietCase =
		({ query, width }) =>
		async () => {
			await openTable({ page: previewSession.page, query, width });
			const pair = await previewSession.page.js(`(${readPair})()`);
			assert.deepEqual(pair.outcomes, ORDER);
			assert.deepEqual(pair.words, ["Missed", "Right"]);
			const [missed, right] = pair.boxes;
			assert.ok(
				missed.left < right.left || missed.top < right.top,
				"Missed stands before Right on the row",
			);
			assert.ok(
				Math.abs(missed.top - right.top) <= ROUNDING &&
					Math.abs(missed.height - right.height) <= ROUNDING,
			);
			for (const box of pair.boxes) {
				assert.ok(Math.abs(box.width - box.natural) <= ROUNDING);
			}
			assert.notEqual(pair.roles[0], pair.roles[1]);
			assert.deepEqual(pair.grounds, pair.roles);
			assert.equal(
				pair.pressed,
				0,
				"neither is chosen or focused when the pair appears; the focus is on " +
					pair.focusOn,
			);
		};
	for (const width of WIDTHS)
		for (const [game, query] of GAMES_WITH_THE_PAIR) {
			test(
				game +
					" puts Missed first and Right last, as quiet and main actions with neither chosen, at " +
					width,
				createPutsMissedFirstRightLastQuietCase({ query, width }),
			);
		}
});
