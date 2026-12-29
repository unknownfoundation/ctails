// A fact's page is offered once under the right answer; a wrong choice keeps only the links that differ from it.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildAnswerLinks } from "../../../../../../src/cloudballoon/features/quiz/engine/evidence.mjs";
import { buildAnswerSourceLinks } from "../../../../../../src/shared/sources/source-policy.mjs";
import { renderSourceLinks } from "../../../../../../src/shared/sources/source-links.mjs";
import {
	buildQuestionView,
	buildRenderedVerdictLinks,
} from "../../../../../../src/cloudballoon/features/quiz/managers/question-presentation.mjs";
import { renderChoiceFace } from "../../../../../../src/cloudballoon/features/quiz/views/render-choice-face.mjs";
import { formatHtmlText } from "../../../../../../src/shared/markup/escape.mjs";
import { formatWord } from "../../../../../../src/cloudballoon/build/content/locales.mjs";
import { checkBalloonVerdictLinks } from "../../../../../browser/cloudballoon/support/verdict-links.mjs";
import { balloonActionCases } from "../../../../../browser/cloudballoon/support/quiz-actions.mjs";

const firstWrongChoice = (reviewQuestion) => {
	const { choices } = buildQuestionView({
		question: reviewQuestion,
		order: ["b", "c", "a"],
		services,
		formatWord,
		escape: formatHtmlText,
		renderFace: renderChoiceFace,
		render: renderSourceLinks,
		verdict: { outcome: "wrong", pickedIds: ["b"] },
	});
	return choices.slice(0, choices.indexOf("</li>"));
};

const HREF_CLOUDSOUP_PATTERN = /href="[^"]*cloudsoup/;

const VERDICT_SOURCE_ROW_LEAVES_PATTERN =
	/^Verdict source row leaves the explanation\./;

const CLASS_CHOICE_SAY_DIFFERENCE_PATTERN =
	/<p class="choice-say"[^>]*\.difference\.text">It covers one zone.<\/p>/;

const HREF_HTTPS_DOCS_AWS_PATTERN =
	/href="https:\/\/docs\.aws\.amazon\.com\/example\/right\.html"/;

const DIV_CLASS_SOURCE_LINKS_PATTERN = /^<div class="source-links">/;

const DIV_CLASS_SOURCE_LINKS_EXPRESSION =
	/^<div class="source-links source-links-compact">/;

const FIRST_PATTERN = /<a\b/;

const CLASS_CHOICE_SAY_COVERS_PATTERN =
	/<p class="choice-say"[^>]*>It covers one zone.<\/p>/;

const PHONE_WIDTH = 360;

const VERDICT_HEIGHT = 40;

const ROW_OVERFLOW = 10;

const VERDICT_TOP = 578;

const VERDICT_BOTTOM = 618;

const EXPLANATION_BOX = {
	left: 32,
	right: 328,
	top: 522,
	bottom: VERDICT_BOTTOM,
};

const VERDICT_PLATE_BOX = { left: 32, right: 328, top: 445, bottom: 514 };

const VERDICT_CHIPS = [
	{ name: "Cloud Soup", left: EXPLANATION_BOX.left, right: 120 },
	{ name: "AWS page", left: 128, right: 208 },
	{ name: "Search the web", left: 216, right: EXPLANATION_BOX.right },
];

const NARROW_CHIP_METRICS = {
	lines: 2,
	size: "16px 700 8px",
	padding: [4, 4],
	minimumHeight: 32,
	markGap: 1,
	markSize: 12,
};

const OTHER_WRONG_CHOICE_INDEX = 3;

it("accepts taller verdict faces and rejects a missed edge hit", async () => {
	const labels = ["Cloud Soup", "AWS page", "Search the web"];
	const targets = labels.map((label) => ({
		label,
		height: VERDICT_HEIGHT,
		hits: [label, label, label],
	}));
	let openedExample;
	const loadAddress = (address) => {
		openedExample = new URL(address).searchParams.get("example");
	};
	const checkReady = (reachedState) => {
		assert.ok(reachedState());
	};
	const page = {
		open: loadAddress,
		until: checkReady,
		read: () => targets,
	};
	const isReady = () => openedExample === "evidence";
	const [, run] = balloonActionCases({
		page,
		url: "file:///cloudballoon/index.html",
		reachedState: isReady,
		width: PHONE_WIDTH,
	}).find(([name]) =>
		name.startsWith("the evidence verdict gives Search the web"),
	);

	await run();
	targets[2].hits[2] = "AWS page";
	await assert.rejects(run, { code: "ERR_ASSERTION" });
});

it("the shared Balloon verdict check rejects a row moved 10 px below its explanation", () => {
	const buildVerdictLinkReport = (offset) => {
		const top = VERDICT_TOP + offset;
		const bottom = VERDICT_BOTTOM + offset;

		return {
			explanation: EXPLANATION_BOX,
			plate: VERDICT_PLATE_BOX,
			row: {
				left: EXPLANATION_BOX.left,
				right: EXPLANATION_BOX.right,
				top,
				bottom,
			},
			scrollWidth: PHONE_WIDTH,
			chips: VERDICT_CHIPS.map(({ name, left, right }) => ({
				name,
				box: { left, right, top, bottom, height: VERDICT_HEIGHT },
				...NARROW_CHIP_METRICS,
			})),
		};
	};

	assert.throws(
		() =>
			checkBalloonVerdictLinks(
				buildVerdictLinkReport(ROW_OVERFLOW),
				PHONE_WIDTH,
			),
		{
			code: "ERR_ASSERTION",
			message: new RegExp(VERDICT_SOURCE_ROW_LEAVES_PATTERN),
		},
	);
	checkBalloonVerdictLinks(buildVerdictLinkReport(0), PHONE_WIDTH);
});

const RIGHT_PAGE = "https://docs.aws.amazon.com/example/right.html";

const OTHER_PAGE = "https://docs.aws.amazon.com/example/other.html";

const line = (pointer, service, pages) => ({
	pointer,
	card: { area: "compute", service },
	pages,
});

const services = {
	"compute/first": {
		href: "../cloudsoup/first.html",
		name: "First",
		field: "cloudsoup/index.json#first",
	},
	"compute/second": {
		href: "../cloudsoup/second.html",
		name: "Second",
		field: "cloudsoup/index.json#second",
	},
};

const question = {
	id: "example",
	field: "cloudballoon/areas/compute.json#questions[0]",
	rests_on: ["right"],
	choices: [
		{
			id: "a",
			text: "A",
			is_right: true,
			statement: { text: "Right.", pointer: "right" },
		},
		{
			id: "b",
			text: "B",
			is_right: false,
			statement: { text: "Same card and page.", pointer: "same" },
		},
		{
			id: "c",
			text: "C",
			is_right: false,
			statement: { text: "Another page.", pointer: "other" },
		},
	],
	thread: [
		line("right", "first", [RIGHT_PAGE]),
		line("same", "first", [RIGHT_PAGE]),
		line("other", "first", [OTHER_PAGE]),
	],
};

const linksUnder = (index, asked = question) => {
	const html = renderSourceLinks({
		sources: buildAnswerSourceLinks(
			buildAnswerLinks({ question: asked, index, services }),
		),
		word: formatWord,
		escape: formatHtmlText,
	});

	return [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
};

describe("The links in static reading and missed answers", () => {
	it("stand under each of two wrong choices that rest on one page the right answer does not", () => {
		const twoOnOnePage = {
			...question,
			choices: [
				...question.choices,
				{
					id: "d",
					text: "D",
					is_right: false,
					statement: { text: "Also another page.", pointer: "also" },
				},
			],
			thread: [...question.thread, line("also", "first", [OTHER_PAGE])],
		};

		assert.deepEqual(linksUnder(2, twoOnOnePage), [OTHER_PAGE]);
		assert.deepEqual(linksUnder(OTHER_WRONG_CHOICE_INDEX, twoOnOnePage), [
			OTHER_PAGE,
		]);
	});
	it("stand twice under each of two right answers that rest on the same card and page", () => {
		const pair = {
			...question,
			rests_on: ["right", "also"],
			choices: [
				question.choices[0],
				{
					id: "d",
					text: "D",
					is_right: true,
					statement: { text: "Right too.", pointer: "also" },
				},
				question.choices[2],
			],
			thread: [
				question.thread[0],
				line("also", "first", [RIGHT_PAGE]),
				question.thread[2],
			],
		};

		assert.deepEqual(linksUnder(0, pair), [
			"../cloudsoup/first.html",
			RIGHT_PAGE,
		]);
		assert.deepEqual(linksUnder(1, pair), [
			"../cloudsoup/first.html",
			RIGHT_PAGE,
		]);
	});
	it("stand twice under the right answer, once under a differing choice, and not at all under a choice that repeats the right answer's", () => {
		assert.deepEqual(linksUnder(0), ["../cloudsoup/first.html", RIGHT_PAGE]);
		assert.deepEqual(linksUnder(2), [OTHER_PAGE]);
		assert.deepEqual(linksUnder(1), []);
	});
	it("keeps each fact’s AWS citation when two choices refer to different sections of one page", () => {
		const fragments = {
			...question,
			thread: [
				line("right", "first", [`${RIGHT_PAGE}#right`]),
				line("same", "second", [`${RIGHT_PAGE}#same`]),
				question.thread[2],
			],
		};

		assert.deepEqual(linksUnder(0, fragments), [
			"../cloudsoup/first.html",
			RIGHT_PAGE,
		]);
		assert.deepEqual(linksUnder(1, fragments), [
			"../cloudsoup/second.html",
			RIGHT_PAGE,
		]);
	});

	it("keep a differing card when the page is the right answer's", () => {
		const moved = {
			...question,
			thread: [
				question.thread[0],
				line("same", "second", [RIGHT_PAGE]),
				question.thread[2],
			],
		};
		const html = renderSourceLinks({
			sources: buildAnswerSourceLinks(
				buildAnswerLinks({ question: moved, index: 1, services }),
			),
			word: formatWord,
			escape: formatHtmlText,
		});

		assert.deepEqual(
			[...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]),
			["../cloudsoup/second.html"],
		);
	});
});

it("keeps the AWS evidence for a term with no Cloud Soup page in both readings", () => {
	const term = { area: "compute", term: "example", service: null };
	const termQuestion = {
		...question,
		situation: "A situation.",
		ask: "Which choice fits?",
		thread: [
			{ ...question.thread[0], card: term },
			...question.thread.slice(1),
		],
	};
	const records = {
		...services,
		"terms/compute/example": {
			href: null,
			name: "Example",
			field: "cloudsoup/areas/compute.json#terms[0].name",
		},
	};
	const shared = {
		question: termQuestion,
		services: records,
		word: formatWord,
		render: renderSourceLinks,
		escape: formatHtmlText,
	};
	const staticLinks = renderSourceLinks({
		sources: buildAnswerSourceLinks(buildAnswerLinks({ ...shared, index: 0 })),
		word: formatWord,
		escape: formatHtmlText,
	});
	const liveLinks = buildRenderedVerdictLinks({
		...shared,
		order: ["a", "b", "c"],
		verdict: { outcome: "wrong", pickedIds: ["b"] },
	}).get(0);

	for (const html of [staticLinks, liveLinks]) {
		assert.match(html, HREF_HTTPS_DOCS_AWS_PATTERN);
		assert.doesNotMatch(html, HREF_CLOUDSOUP_PATTERN);
	}
});

it("a choice without its own citation keeps its line alone", () => {
	const uncited = {
		...question,
		ask: "Which fits?",
		choices: question.choices.map((choice) => ({
			...choice,
			facts: [],
			statement:
				choice.id === "b" ? { text: "It covers one zone." } : choice.statement,
		})),
	};
	const first = firstWrongChoice(uncited);

	assert.match(first, CLASS_CHOICE_SAY_COVERS_PATTERN);
	assert.doesNotMatch(first, FIRST_PATTERN);
});

it("a choice whose statement repeats its text gives its recorded difference and cites that line", () => {
	const repeated = {
		...question,
		ask: "Which fits?",
		choices: question.choices.map((choice) => ({
			...choice,
			facts: [],
			...(choice.id === "b"
				? {
						statement: { ...choice.statement, text: choice.text },
						difference: { text: "It covers one zone.", pointer: "other" },
					}
				: {}),
		})),
	};
	const first = firstWrongChoice(repeated);

	assert.match(first, CLASS_CHOICE_SAY_DIFFERENCE_PATTERN);
	assert.ok(first.includes(`href="${OTHER_PAGE}"`));
	assert.ok(!first.includes(`href="${RIGHT_PAGE}"`));
});

it("each service in a pair retains its own citation to the shared page", () => {
	const paired = {
		...question,
		situation: "A situation.",
		ask: "Which choices fit?",
		rests_on: ["right", "same"],
		choices: question.choices.map((choice, index) => ({
			...choice,
			is_right: index < 2,
		})),
		thread: [
			line("right", "first", [`${RIGHT_PAGE}#one`]),
			line("same", "second", [`${RIGHT_PAGE}#two`]),
			question.thread[2],
		],
	};
	const sources = buildRenderedVerdictLinks({
		question: paired,
		order: ["a", "b", "c"],
		verdict: { outcome: "right", pickedIds: ["a", "b"] },
		services,
		word: formatWord,
		render: renderSourceLinks,
		escape: formatHtmlText,
	});

	assert.deepEqual([...sources.keys()], [0, 1, 2]);
	for (const html of sources.values())
		assert.match(html, DIV_CLASS_SOURCE_LINKS_PATTERN);

	const links = [sources.get(0), sources.get(1)].flatMap((html) =>
		[...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]),
	);

	assert.deepEqual(links.slice(0, -1), [
		"../cloudsoup/first.html",
		RIGHT_PAGE,
		"../cloudsoup/second.html",
		RIGHT_PAGE,
	]);

	const webSearch = new URL(links.at(-1).replaceAll("&amp;", "&"));

	assert.deepEqual([...webSearch.searchParams.keys()], ["q"]);
});

it("renders the single-service verdict with the family narrow source-row class", () => {
	const sources = buildRenderedVerdictLinks({
		question: {
			...question,
			situation: "A situation.",
			ask: "Which choice fits?",
		},
		order: ["a", "b", "c"],
		verdict: { outcome: "right", pickedIds: ["a"] },
		services,
		word: formatWord,
		render: renderSourceLinks,
		escape: formatHtmlText,
	});

	assert.match(sources.get(0), DIV_CLASS_SOURCE_LINKS_EXPRESSION);
});
