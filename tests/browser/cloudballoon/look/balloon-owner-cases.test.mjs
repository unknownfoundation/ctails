// The owners' Balloon cases on the built quiz at phone and desktop widths.
import assert from "node:assert/strict";
import { test } from "../../shared/register-case.mjs";
import { VIEWS } from "../../shared/look/built-address.mjs";
import { openBalloonOwnerPreview } from "./balloon-owner-preview.mjs";
import { assertBalloonModalRule, readModal } from "./balloon-modal-rule.mjs";
import {
	assertVerdictEvidence,
	VERDICT_QUESTIONS,
} from "../addresses/verdict-evidence.mjs";

const VERDICTS = [
	...VERDICT_QUESTIONS,
	"state=paired-services",
	"state=statements",
];
const REMOVED_HEADINGS = ["Groups in this quiz", "Right answers by service"];

const COMPACT_PAD = "16px";
const COMPACT_TOP_PAD = "8px";
const SHEET_EDGE_TOLERANCE = 1;
const NARROW_PHONE = { ...VIEWS[0], width: 320 };

const readView = openBalloonOwnerPreview();

const readLinkOffsets = () => {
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
};

const readResult = () => {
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
};

const readVerdictActions = () => {
	const card = document.querySelector(".is-current .card-surface");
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
};

const readCompactActionPadding = () => {
	return [
		...document.querySelectorAll(
			"dialog:modal .dialog-sheet-actions-natural .action-button > span",
		),
	].map((face) => {
		const { paddingInlineStart, paddingInlineEnd, paddingBlockStart } =
			getComputedStyle(face);
		return [paddingInlineStart, paddingInlineEnd, paddingBlockStart];
	});
};

const readResultRule = () => {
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
};

const readConfirmationWidths = () => {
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
};

test.describe("Cloud Balloon owner cases", () => {
	for (const view of [NARROW_PHONE, ...VIEWS]) {
		test(
			"RF.01 the leave actions use compact padding at " + view.width,
			async () => {
				const pads = await readView(
					"state=question&dialog=leave",
					view,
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
		test(
			"RF.02 the ordinary report rule spans the content at " + view.width,
			async () => {
				const result = await readView("state=end", view, readResultRule);
				assert.ok(
					result.edges.every((edge) => Math.abs(edge) <= SHEET_EDGE_TOLERANCE),
					JSON.stringify(result),
				);
				const setup = await readView("state=setup", view, readModal);
				assert.deepEqual(result.rule, setup.rule);
				assert.equal(result.rowWidth, result.ruleWidth);
			},
		);

		for (const dialog of ["leave", "away"])
			test(
				"RF.05 the " +
					dialog +
					" window fits the available width at " +
					view.width,
				async () => {
					const { actual, short, naturalShort, cap } = await readView(
						"state=question&dialog=" + dialog,
						view,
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

	for (const view of VIEWS) {
		const at = view.width;
		if (!process.env.CTALES_PLAYWRIGHT)
			test(
				"BN.01 every modal has the same full-width rule over its buttons at " +
					at,
				async () =>
					assertBalloonModalRule((query, measure) =>
						readView(query, view, measure),
					),
			);

		test(
			"BN.02 verdict link rows begin at the coloured plate edge at " + at,
			async () => {
				for (const query of VERDICTS) {
					const offsets = await readView(query, view, readLinkOffsets);
					assert.deepEqual(
						offsets,
						offsets.map(() => 0),
						query + " left edges",
					);
					assert.ok(offsets.length > 0, query + " has source links");
				}
			},
		);

		test(
			"BN.03 both results omit the two summaries and citations align at " + at,
			async () => {
				for (const state of ["end", "summit"]) {
					const { headings, links } = await readView(
						"state=" + state,
						view,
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

		if (!process.env.CTALES_PLAYWRIGHT)
			test(
				"BN.04 each verdict choice gives its own reason and evidence at " + at,
				async () =>
					assertVerdictEvidence((query, measure) =>
						readView(query, view, measure),
					),
			);

		test(
			"BN.05 the Next question block matches the full-width Setup rule at " +
				at,
			async () => {
				const { rule } = await readView("state=setup", view, readModal);
				for (const query of ["state=right", "state=wrong", "state=late"]) {
					const action = await readView(query, view, readVerdictActions);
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
