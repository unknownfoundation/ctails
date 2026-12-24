// The owner's action positions apply to the content columns of the built windows.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "../register-case.mjs";
import { browser } from "../browser-session.mjs";
import { PORT, VIEWS, builtAddress } from "./built-address.mjs";
import {
	assertActionPositions,
	readActionPositions,
} from "../action-positions.mjs";
import { openPreviewFixture } from "../preview-fixture.mjs";
import { registerWindowObservations } from "../register-addresses.mjs";
import { assertBalloonModalRule } from "../../cloudballoon/look/balloon-modal-rule.mjs";
import { openBalloonOwnerPreview } from "../../cloudballoon/look/balloon-owner-preview.mjs";
import { registerFamilyWindowCases } from "./family-window-observations.mjs";
import { openFamilyRulePreview } from "./family-rule-preview.mjs";

// A measured rule may differ from its content box by a rounded pixel of layout.
const RENDERING_TOLERANCE = 1;
const ACTION_WINDOWS = [
	["cloudballoon", "?state=setup", "#dialog-set:modal", ["Back", "Start"]],
	[
		"cloudballoon",
		"?state=setup&load=failed",
		"#dialog-set:modal",
		["Back", "Start"],
	],
	[
		"cloudballoon",
		"?state=end",
		".end-ordinary",
		["Retry missed", "Start new"],
	],
	[
		"cloudballoon",
		"?state=summit",
		".end-summit",
		["Other quizzes", "Start new"],
	],
	[
		"cloudballoon",
		"?state=question&dialog=leave",
		"#dialog-leave:modal",
		["Keep answering", "Leave quiz"],
	],
	[
		"cloudballoon",
		"?state=question&dialog=away",
		"#dialog-away:modal",
		["Resume quiz"],
	],
	[
		"cloudballoon",
		"?state=home&dialog=about",
		"#dialog-about:modal",
		["Close"],
	],
	["cloudforest", "?state=picked", "#question-window[open]", ["Choose"]],
	[
		"cloudforest",
		"?game=flash&state=shown",
		"#question-window[open]",
		["Missed", "Right"],
	],
	["cloudforest", "?step=2", "#set:modal", ["Back", "Next"]],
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

test.describe("RF.12 window actions", () => {
	for (const windowCase of ACTION_WINDOWS)
		for (const view of VIEWS) {
			const [site, state, container, labels] = windowCase;
			test(`${site} ${state} places its fitted actions at the content edges at ${view.width}`, async () => {
				await tab.load(builtAddress(site, state), view);
				const geometry = await tab.js(
					`(${readActionPositions})(${JSON.stringify(container)})`,
				);
				assertActionPositions(geometry, site + " " + state, labels);
			});
		}
});

const frames = process.env.WINDOW_FRAMES;

if (process.env.CTALES_PLAYWRIGHT) {
	await registerWindowObservations("cloudballoon");
	test.describe("Family rules on built pages", () => {
		const { open, current } = openFamilyRulePreview();
		for (const view of VIEWS) registerFamilyWindowCases(view, current, open);
	});
	test.describe("Cloud Balloon owner cases", () => {
		const readView = openBalloonOwnerPreview();
		for (const view of VIEWS)
			test(
				"BN.01 every modal has the same full-width rule over its buttons at " +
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
		state.includes("state=summit") ||
		state.includes("state=shown") ||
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

test.describe("FN.05 window footer rules", () => {
	for (const [site, state, container, labels] of windowsWithRules)
		for (const view of VIEWS) {
			test(`${site} ${state} rules span the content at ${view.width}`, async () => {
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
					if (state.includes("summit"))
						assert.equal(measured.background, "rgba(0, 0, 0, 0)");
					assertActionPositions(
						await tab.js(
							`(${readActionPositions})(${JSON.stringify(container)})`,
						),
						site + " " + state,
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
							join(frames, `FN.05-${site}-${view.width}.png`),
							await tab.frame(),
						);
					}
				}
			});
		}
});
