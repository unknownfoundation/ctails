// The padding check reads real declarations in a small source tree.
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { makeTree, removeTrees, runCheck } from "./tree.mjs";

const BASE_BUTTON = "src/shared/views/controls/button.css";
const stylesheet = "src/cloudballoon/features/quiz/views/end-report.css";
const defaults = `:root {
  --button-default-padding: var(--s-2) var(--s-5);
  --button-compact-padding: var(--s-2) var(--s-4);
}
.btn > span { padding: var(--button-padding, var(--button-default-padding)); }`;
const scale = {
	items: [
		{
			selector: ":root",
			tokens: [
				{ name: "--s-1", $value: "0.25rem" },
				{ name: "--s-2", $value: "0.5rem" },
				{ name: "--s-4", $value: "1rem" },
				{ name: "--s-5", $value: "1.5rem" },
			],
		},
	],
};

function check(css, button = defaults) {
	return runCheck(
		"text-button-padding",
		makeTree({
			[BASE_BUTTON]: button,
			[stylesheet]: css,
			"src/shared/tokens/scale.tokens.json": scale,
		}),
	);
}

describe("Text button padding", () => {
	after(removeTrees);

	for (const property of [
		"PADDING",
		"Padding-Block",
		"PADDING-INLINE",
		"PADDING-TOP",
		"Padding-Right",
		"PADDING-BOTTOM",
		"Padding-Left",
		"PADDING-BLOCK-START",
		"Padding-Block-End",
		"PADDING-INLINE-START",
		"Padding-Inline-End",
	]) {
		it("RM.06 refuses an undersized " + property + " declaration", () => {
			const result = check(".btn > span { " + property + ": 0px; }");
			assert.equal(result.code, 1, result.lines.join("\n"));
			assert.match(result.last, /1 finding(?:s)?$/);
		});
	}

	for (const selector of [
		":where(.btn > span)",
		":is(.btn > span, .notice > span)",
		".panel :where(:is(.btn > span, .notice > span))",
		".btn > :where(span, em)",
		":where(.btn > span):hover",
		".btn > :is(span, em).face",
	]) {
		it(
			"RM.07 refuses undersized padding on the button face in " + selector,
			() => {
				const result = check(selector + " { padding: 0px !important; }");
				assert.equal(result.code, 1, result.lines.join("\n"));
				assert.match(result.last, /1 finding(?:s)?$/);
			},
		);
	}

	it("BT.02 leaves non-button spans and pseudo-elements outside the check", () => {
		const result = check(
			":where(.notice > span), :is(.btn > span)::before { padding: 0px; }",
		);
		assert.equal(result.code, 0, result.lines.join("\n"));
	});

	for (const [description, css] of [
		["one-value override", ".end-card .btn { --button-padding: var(--s-2); }"],
		[
			"physical shorthand on the face",
			".btn > span { padding: 8px 16px 8px 4px !important; }",
		],
		[
			"logical shorthand inside a media query",
			"@media (width > 20rem) { a.btn:hover > span { padding-inline: 8px 16px; } }",
		],
		["a physical longhand", ".btn > span { padding-bottom: 4px; }"],
		["a logical longhand", ".btn > span { padding-inline-end: 4px; }"],
		[
			"a compact property changed on a parent",
			".end-card { --button-compact-padding: 4px; }",
		],
		[
			"a global override that reaches the face",
			"* { padding-block-start: 4px; }",
		],
		[
			"an unresolved sizing expression",
			".btn { --button-padding: 8px min(16px, 1vw); }",
		],
	]) {
		it("BT.02 refuses padding below the minimum through " + description, () => {
			const result = check(css);
			assert.equal(result.code, 1, result.stderr);
			assert.ok(
				result.lines.some(
					(line) => line.includes(stylesheet) && line.includes("padding"),
				),
				result.lines.join("\n"),
			);
		});
	}

	it("BT.02 accepts the minimum, larger padding and an unrelated rule", () => {
		const result = check(`/* .btn > span { padding: 0; } */
      .report > .caption { padding-inline: 4px; }
      .end-card .btn { --button-padding: var(--button-compact-padding); }
      .btn > span { padding: 9px 24px 8px 28px; }`);
		assert.equal(result.code, 0, result.stderr || result.lines.join("\n"));
		assert.match(result.last, /0 findings$/);
	});

	it("BT.05 keeps the family default as the single source", () => {
		const result = check(
			".end-card .btn { --button-default-padding: 8px 24px; }",
		);
		assert.equal(result.code, 1, result.stderr);
		assert.ok(
			result.lines.some(
				(line) => line.includes(stylesheet) && line.includes("family default"),
			),
			result.lines.join("\n"),
		);
	});

	it("BT.05 uses the family compact setting for padding between the minimum and the default", () => {
		const result = check(".end-card .btn { --button-padding: 8px 16px; }");
		assert.equal(result.code, 1, result.stderr);
		assert.ok(
			result.lines.some(
				(line) =>
					line.includes(stylesheet) &&
					line.includes("must use the family compact padding"),
			),
		);
	});

	it("BT.05 refuses a change to the family default", () => {
		const result = check(
			".end-card {}",
			defaults.replace("var(--s-2) var(--s-5)", "8px 16px"),
		);
		assert.equal(result.code, 1, result.stderr);
		assert.ok(
			result.lines.some(
				(line) =>
					line.includes(BASE_BUTTON) &&
					line.includes("8px vertically and 24px horizontally"),
			),
		);
	});
});
