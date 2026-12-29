import { registerWindowObservations } from "../support/register-pages.mjs";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "../support/register-case.mjs";
import { browser } from "../support/browser-session.mjs";
import { PORT, VIEWS, builtAddress } from "../support/look/built-pages.mjs";
import {
	assertActionPositions,
	readActionPositions,
} from "../support/look/action-positions.mjs";
import { openPreviewFixture } from "../support/preview-fixture.mjs";
import { assertBalloonModalRule } from "../../cloudballoon/support/balloon-modal-rule.mjs";
import { openBalloonPreview } from "../support/look/balloon-preview.mjs";
import { registerFamilyWindowCases } from "../support/family-window-observations.mjs";
import { openFamilyRulePreview } from "../support/look/family-rule-preview.mjs";

await registerWindowObservations("cloudforest");

// A measured rule may differ from its content box by a rounded pixel of layout.
const RENDERING_TOLERANCE = 1;

const ACTION_WINDOWS = [
	["cloudballoon", "?screen=setup", "#dialog-set:modal", ["Back", "Start"]],
	[
		"cloudballoon",
		"?screen=setup&loading=failed",
		"#dialog-set:modal",
		["Back", "Start"],
	],
	[
		"cloudballoon",
		"?screen=report",
		".end-ordinary",
		["Retry missed", "Start new"],
	],
	[
		"cloudballoon",
		"?screen=report&earlier-answers=all-right",
		".end-summit",
		["Other quizzes", "Start new"],
	],
	[
		"cloudballoon",
		"?screen=question&dialog=leave",
		"#dialog-leave:modal",
		["Keep answering", "Leave quiz"],
	],
	[
		"cloudballoon",
		"?screen=question&pause=tab-hidden",
		"#dialog-away:modal",
		["Resume quiz"],
	],
	[
		"cloudballoon",
		"?screen=home&dialog=about",
		"#dialog-about:modal",
		["Close"],
	],
	[
		"cloudforest",
		"?screen=table&game=last-card&state=picked",
		"#question-window[open]",
		["Choose"],
	],
	[
		"cloudforest",
		"?screen=table&game=flash&state=answer-shown",
		"#question-window[open]",
		["Missed", "Right"],
	],
	[
		"cloudforest",
		"?screen=setup&step=players&game=last-card",
		"#set:modal",
		["Back", "Next"],
	],
	["cloudforest", "?dialog=about", "#about:modal", ["Close"]],
	["cloudsoup", "storage/index.html?dialog=about", "#about:modal", ["Close"]],
	["cloudsunset", "?dialog=about", "#about:modal", ["Close"]],
];

let tab;

openPreviewFixture(
	() => browser(PORT, { settled: true, steady: true }),
	(preview) => {
		tab = preview;
	},
);

test.describe("window actions", () => {
	const createPlacesFittedActionsContentEdgesCase =
		({ site, state, view, container, labels }) =>
		async () => {
			await tab.load(builtAddress(site, state), view);
			const geometry = await tab.js(
				`(${readActionPositions})(${JSON.stringify(container)})`,
			);
			assertActionPositions(geometry, `${site} ${state}`, labels);
		};
	for (const windowCase of ACTION_WINDOWS)
		for (const view of VIEWS) {
			const [site, state, container, labels] = windowCase;
			test(
				`${site} ${state} places its fitted actions at the content edges at ${view.width}`,
				createPlacesFittedActionsContentEdgesCase({
					site,
					state,
					view,
					container,
					labels,
				}),
			);
		}
});

const frames = process.env.WINDOW_FRAMES;

if (process.env.CTALES_PLAYWRIGHT) {
	await registerWindowObservations("cloudballoon");
	test.describe("Family rules on built pages", () => {
		const { open, current } = openFamilyRulePreview();
		for (const view of VIEWS) registerFamilyWindowCases(view, current, open);
	});
	test.describe("Cloud Balloon window actions", () => {
		const readView = openBalloonPreview();
		for (const view of VIEWS)
			test(
				"every modal has the same full-width rule over its buttons at " +
					view.width,
				() =>
					assertBalloonModalRule((query, measure) =>
						readView(query, view, measure),
					),
			);
	});
}

const windowsWithRules = ACTION_WINDOWS.filter(
	([site, state]) =>
		state.includes("screen=report&earlier-answers=all-right") ||
		state.includes("screen=table&game=last-card&state=answer-shown") ||
		["cloudsoup", "cloudsunset"].includes(site),
);

const ruleWidth = (container) => {
	const panel = document.querySelector(container);
	const row = panel.querySelector(".dialog-sheet-actions");
	const foot = row.closest(".dialog-sheet-foot") ?? row;
	const panelStyle = getComputedStyle(panel);
	const content =
		panel.clientWidth -
		parseFloat(panelStyle.paddingLeft) -
		parseFloat(panelStyle.paddingRight);
	const style = getComputedStyle(foot);
	return {
		delta: foot.getBoundingClientRect().width - content,
		line: parseFloat(style.borderTopWidth),
		colour: style.borderTopColor,
		background: getComputedStyle(row).backgroundColor,
	};
};

test.describe("window footer rules", () => {
	const createRulesSpanContentCase =
		({ site, state, view, container, labels }) =>
		async () => {
			await tab.load(builtAddress(site, state), view);

			const measured = await tab.js(
				`(${ruleWidth})(${JSON.stringify(container)})`,
			);

			try {
				assert.ok(
					Math.abs(measured.delta) <= RENDERING_TOLERANCE &&
						measured.line > 0 &&
						measured.colour !== "rgba(0, 0, 0, 0)",
					JSON.stringify(measured),
				);
				if (new URLSearchParams(state).get("earlier-answers") === "all-right")
					assert.equal(measured.background, "rgba(0, 0, 0, 0)");
				assertActionPositions(
					await tab.js(
						`(${readActionPositions})(${JSON.stringify(container)})`,
					),
					`${site} ${state}`,
					labels,
				);
			} finally {
				if (frames) {
					await tab.js(
						`document.querySelector(${JSON.stringify(container)}).scrollIntoView({block:'center',behavior:'instant'})`,
					);
					await tab.settle({ holdLoops: true });
					mkdirSync(frames, { recursive: true });
					writeFileSync(
						join(frames, `window-footer-rule-${site}-${view.width}.png`),
						await tab.captureFrame(),
					);
				}
			}
		};
	for (const [site, state, container, labels] of windowsWithRules)
		for (const view of VIEWS) {
			test(
				`${site} ${state} rules span the content at ${view.width}`,
				createRulesSpanContentCase({ site, state, view, container, labels }),
			);
		}
});
