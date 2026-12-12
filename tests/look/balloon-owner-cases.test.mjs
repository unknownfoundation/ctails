// The owners' Balloon cases on the built quiz at phone and desktop widths.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { browser } from "../lib/browser.mjs";
import { builtAddress, PORT, VIEWS } from "./built-address.mjs";

const THEMES = ["light", "dark"];
const MODALS = [
	"state=setup",
	"state=setup&load=loading",
	"state=setup&load=failed",
	"state=question&dialog=leave",
	"state=question&dialog=away",
	"state=home&dialog=about",
];
const VERDICTS = [
	"state=right",
	"state=wrong",
	"state=late",
	"state=paired-services",
	"state=statements",
];
const REMOVED_HEADINGS = ["Groups in this quiz", "Right answers by service"];
// BN.04 reads the first three verdict states (right, wrong, late); each of their questions has three choices.
const SINGLE_QUESTION_VERDICTS = 3;
const CHOICES_PER_QUESTION = 3;
const COMPACT_PAD = "16px";
const COMPACT_TOP_PAD = "8px";
const SHEET_EDGE_TOLERANCE = 1;
const NARROW_PHONE = { ...VIEWS[0], width: 320 };
const S3_CARD = "../cloudsoup/storage/amazon-s3/index.html";
const S3_PAGES = "https://docs.aws.amazon.com/AmazonS3/latest/userguide/";
const CHOICES = {
	notifications: [
		"Sends notifications when certain events happen in an S3 bucket",
		"EventNotifications.html",
	],
	replication: [
		"Copies objects asynchronously to buckets in the same or other Regions or accounts",
		"replication.html",
	],
	website: [
		"Built to speed distant transfers into general purpose buckets through Amazon CloudFront edge locations",
		"transfer-acceleration.html",
	],
};

let tab;
before(async () => {
	tab = await browser(PORT, {
		settled: true,
		steady: true,
		watchConsole: true,
	});
});
after(async () => {
	await tab?.close();
});

async function readView(query, view, theme, measure) {
	await tab.send("Emulation.setEmulatedMedia", {
		features: [{ name: "prefers-color-scheme", value: theme }],
	});
	await tab.load(builtAddress("cloudballoon", "index.html?" + query), view);
	const reading = await tab.js("(" + measure.toString() + ")()");
	if (reading === undefined || tab.errors().length)
		throw new Error(query + ": " + JSON.stringify(tab.errors()));
	return reading;
}

function readModal() {
	const modal = document.querySelector("dialog:modal");
	const row = modal.querySelector(".dialog-sheet-actions");
	const foot = row.closest(".dialog-sheet-foot");
	const content = modal.querySelector("h2").getBoundingClientRect();
	const bounds = foot?.getBoundingClientRect();
	const style = foot && getComputedStyle(foot);
	const buttons = [...row.querySelectorAll(".btn:not([hidden])")].map(
		(button) => button.getBoundingClientRect(),
	);
	return {
		edges: bounds
			? [bounds.left - content.left, bounds.right - content.right]
			: null,
		rule: style && [
			style.borderTopWidth,
			style.borderTopStyle,
			style.borderTopColor,
			style.paddingTop,
		],
		rowFits:
			bounds &&
			buttons.every(
				(button) =>
					button.left >= bounds.left &&
					button.right <= bounds.right &&
					button.top === buttons[0].top,
			),
	};
}

function readLinkOffsets() {
	return [...document.querySelectorAll(".is-current .choices > li")]
		.flatMap((choice) => {
			const row = choice.querySelector(".source-links");
			if (!row) return [];
			const left = choice
				.querySelector(".choice > span")
				.getBoundingClientRect().left;
			return [
				[...row.children]
					.map((link) => link.getBoundingClientRect())
					.filter(
						(box, index, boxes) =>
							index === 0 || box.top > boxes[index - 1].top + 1,
					)
					.map((box) => box.left - left),
			];
		})
		.flat();
}

function readResult() {
	for (const entry of document.querySelectorAll(".missed details"))
		entry.open = true;
	const report = [
		...document.querySelectorAll(".end-ordinary, .end-summit"),
	].find((part) => part.checkVisibility());
	const headings = [...report.querySelectorAll("h3")].map((heading) =>
		heading.textContent.trim(),
	);
	const links = [...report.querySelectorAll(".source-links")].flatMap((row) => {
		const first = row.querySelector(".source-link");
		return first
			? [
					first.getBoundingClientRect().left -
						row
							.closest("details")
							.querySelector("summary")
							.getBoundingClientRect().left,
				]
			: [];
	});
	return { headings, links };
}

function readVerdict() {
	const card = document.querySelector(".is-current");
	return {
		choices: [...card.querySelectorAll(".choices > li")].map((row) => {
			const button = row.querySelector(".choice");
			const reason = row.querySelector(".choice-say");
			const sources = [...row.querySelectorAll(".source-link")];
			return {
				id: button.dataset.choice.split("-").at(-1),
				reason: reason?.textContent,
				followsReason: reason
					? sources.every((link) =>
							Boolean(
								reason.compareDocumentPosition(link) &
									Node.DOCUMENT_POSITION_FOLLOWING,
							),
						)
					: false,
				citations: sources
					.filter((link) => !link.hasAttribute("data-web-search"))
					.map((link) => link.getAttribute("href")),
				webSearch: sources.filter((link) =>
					link.hasAttribute("data-web-search"),
				).length,
			};
		}),
		common: Boolean(card.querySelector(".verdict-explanation")),
	};
}

function readVerdictActions() {
	const card = document.querySelector(".is-current .c-card");
	const actions = card.querySelector(".question-actions");
	const choices = card.querySelector(".choices").getBoundingClientRect();
	const { left, right, top, width } = actions.getBoundingClientRect();
	const { borderTopWidth, borderTopStyle, borderTopColor, paddingTop } =
		getComputedStyle(actions);
	const next = actions.querySelector(".next:not([hidden])");
	const button = next.getBoundingClientRect();
	return {
		edges: [left - choices.left, right - choices.right],
		rule: [borderTopWidth, borderTopStyle, borderTopColor, paddingTop],
		width,
		belowRule: button.top > top,
		buttonRight: button.right - right,
		label: next.innerText.trim(),
	};
}

function readCompactActionPadding() {
	return [
		...document.querySelectorAll(
			"dialog:modal .dialog-sheet-actions-natural .btn > span",
		),
	].map((face) => {
		const { paddingInlineStart, paddingInlineEnd, paddingBlockStart } =
			getComputedStyle(face);
		return [paddingInlineStart, paddingInlineEnd, paddingBlockStart];
	});
}

function readResultRule() {
	const report = document.querySelector(".end-ordinary");
	const foot = report.querySelector(".dialog-sheet-foot");
	const actions = foot.matches(".dialog-sheet-actions")
		? foot
		: foot.querySelector(".dialog-sheet-actions");
	const { left, right } = report
		.querySelector(".missed")
		.getBoundingClientRect();
	const rule = foot.getBoundingClientRect();
	const row = actions.getBoundingClientRect();
	const { borderTopWidth, borderTopStyle, borderTopColor, paddingTop } =
		getComputedStyle(foot);
	return {
		edges: [rule.left - left, rule.right - right],
		rule: [borderTopWidth, borderTopStyle, borderTopColor, paddingTop],
		rowWidth: row.width,
		ruleWidth: rule.width,
	};
}

function readConfirmationWidths() {
	const modal = document.querySelector("dialog:modal");
	const width = () => modal.getBoundingClientRect().width;
	const actual = width();
	const consequence = modal.querySelector('[id$="-consequence"]');
	if (consequence)
		consequence.textContent = consequence.textContent.trim().split(/\s+/)[0];
	const short = width();
	modal.style.inlineSize = "max-content";
	const naturalShort = width();
	modal.style.inlineSize = "var(--compact-sheet-width)";
	return { actual, short, naturalShort, cap: width() };
}

describe("Cloud Balloon owner cases", () => {
	for (const view of [NARROW_PHONE, ...VIEWS]) {
		it(
			"RF.01 the leave actions use compact padding at " + view.width,
			async () => {
				const pads = await readView(
					"state=question&dialog=leave",
					view,
					THEMES[0],
					readCompactActionPadding,
				);
				assert.deepEqual(pads, [
					[COMPACT_PAD, COMPACT_PAD, COMPACT_TOP_PAD],
					[COMPACT_PAD, COMPACT_PAD, COMPACT_TOP_PAD],
				]);
			},
		);
	}

	for (const view of VIEWS) {
		it(
			"RF.02 the ordinary report rule spans the content at " + view.width,
			async () => {
				const result = await readView(
					"state=end",
					view,
					THEMES[0],
					readResultRule,
				);
				assert.ok(
					result.edges.every((edge) => Math.abs(edge) <= SHEET_EDGE_TOLERANCE),
					JSON.stringify(result),
				);
				const setup = await readView("state=setup", view, THEMES[0], readModal);
				assert.deepEqual(result.rule, setup.rule);
				assert.equal(result.rowWidth, result.ruleWidth);
			},
		);

		for (const dialog of ["leave", "away"])
			it(
				"RF.05 the " +
					dialog +
					" window fits the available width at " +
					view.width,
				async () => {
					const { actual, short, naturalShort, cap } = await readView(
						"state=question&dialog=" + dialog,
						view,
						THEMES[0],
						readConfirmationWidths,
					);
					if (view === VIEWS[0]) {
						assert.equal(actual, view.width);
						assert.equal(short, view.width);
					} else {
						assert.ok(
							Math.abs(short - naturalShort) <= SHEET_EDGE_TOLERANCE,
							JSON.stringify({ actual, short, naturalShort, cap }),
						);
						assert.ok(actual <= cap + SHEET_EDGE_TOLERANCE);
						assert.ok(short < cap);
					}
				},
			);
	}

	for (const view of VIEWS)
		for (const theme of THEMES) {
			const at = view.width + " " + theme;
			it(
				"BN.01 every modal has the same full-width rule over its buttons at " +
					at,
				async () => {
					let reference;
					for (const query of MODALS) {
						const { edges, rule, rowFits } = await readView(
							query,
							view,
							theme,
							readModal,
						);
						assert.deepEqual(edges, [0, 0], query + " rule spans the content");
						const [width, style, , gap] = rule;
						assert.deepEqual(
							[width, style, gap],
							["3px", "solid", "16px"],
							query,
						);
						reference ??= rule;
						assert.deepEqual(rule, reference, query);
						assert.ok(rowFits, query + " actions are one row beneath the rule");
					}
				},
			);

			it(
				"BN.02 verdict link rows begin at the coloured plate edge at " + at,
				async () => {
					for (const query of VERDICTS) {
						const offsets = await readView(query, view, theme, readLinkOffsets);
						assert.deepEqual(
							offsets,
							offsets.map(() => 0),
							query + " left edges",
						);
						assert.ok(offsets.length > 0, query + " has source links");
					}
				},
			);

			it(
				"BN.03 both results omit the two summaries and citations align at " +
					at,
				async () => {
					for (const state of ["end", "summit"]) {
						const { headings, links } = await readView(
							"state=" + state,
							view,
							theme,
							readResult,
						);
						assert.deepEqual(
							headings.filter((heading) => REMOVED_HEADINGS.includes(heading)),
							[],
							state + " removes both summaries",
						);
						assert.deepEqual(
							links,
							links.map(() => 0),
							state + " citation edges",
						);
						assert.equal(links.length > 0, state === "end", state);
					}
				},
			);

			it(
				"BN.04 each verdict choice gives its own reason and evidence at " + at,
				async () => {
					for (const query of VERDICTS.slice(0, SINGLE_QUESTION_VERDICTS)) {
						const { choices, common } = await readView(
							query,
							view,
							theme,
							readVerdict,
						);
						assert.deepEqual(
							choices.map(({ id, reason }) => [id, reason]),
							choices.map(({ id }) => [id, CHOICES[id][0]]),
							query + " reasons belong to their choices",
						);
						assert.equal(choices.length, CHOICES_PER_QUESTION, query);
						assert.deepEqual(
							choices.map(({ citations }) => citations),
							choices.map(({ id }) => [S3_CARD, S3_PAGES + CHOICES[id][1]]),
							query + " own citations",
						);
						assert.deepEqual(
							choices.map(({ webSearch }) => webSearch),
							choices.map(({ id }) => Number(id === "notifications")),
							query,
						);
						assert.ok(
							choices.every((choice) => choice.followsReason),
							query,
						);
						assert.equal(common, false, query + " has no common explanation");
					}
				},
			);

			it(
				"BN.05 the Next question block matches the full-width Setup rule at " +
					at,
				async () => {
					const { rule } = await readView(
						"state=setup",
						view,
						theme,
						readModal,
					);
					for (const query of ["state=right", "state=wrong", "state=late"]) {
						const action = await readView(
							query,
							view,
							theme,
							readVerdictActions,
						);
						assert.deepEqual(
							[action.edges, action.rule],
							[[0, 0], rule],
							query + " has the full-width Setup rule and spacing",
						);
						assert.equal(action.label, "Next question");
						assert.ok(action.belowRule);
						assert.equal(action.buttonRight, 0);
					}
				},
			);
		}
});
