import assert from "node:assert/strict";
import { it } from "node:test";
import { buildColourGroups } from "../../../design-system/read-colour-groups.mjs";

const colour = (name, $value) => ({ name, $value, $type: "color" });

it("groups a site's colours under the first clause of each comment, in the order they are read", () => {
	const groups = buildColourGroups("orchard", [
		{
			path: "src/shared/tokens/orchard-palette.tokens.mjs",
			items: [
				{ $comment: "---------- the marks: right and wrong ----------" },
				{
					selector: '[data-product="meadow"]',
					tokens: [{ $comment: "meadow's own" }, colour("--grass", "#0a0")],
				},
				{
					selector: '[data-product="orchard"]',
					tokens: [
						colour("--right", "#111"),
						{ $comment: "fruit; what hangs" },
						colour("--apple", "#c00"),
					],
				},
				{ selector: ":root", tokens: [colour("--family", "#999")] },
			],
		},
		{
			path: "src/orchard/styles/tokens.mjs",
			items: [
				{
					selector: ":root",
					tokens: [{ $comment: "bark" }, colour("--bark", "#421")],
				},
			],
		},
	]);

	assert.deepEqual(groups, [
		{ title: "The marks", colours: [{ name: "--right", value: "#111" }] },
		{ title: "Fruit", colours: [{ name: "--apple", value: "#c00" }] },
		{ title: "Bark", colours: [{ name: "--bark", value: "#421" }] },
	]);
});

it("shows an alias as the colour it names and leaves every other token out", () => {
	const [{ colours }] = buildColourGroups("orchard", [
		{
			path: "src/orchard/styles/tokens.mjs",
			items: [
				{
					selector: ":root",
					tokens: [
						{ $comment: "fruit" },
						colour("--apple", "#c00"),
						{ name: "--best", $value: "var(--apple)" },
						{ name: "--best-again", $value: "var(--best)" },
						colour("--blush", "color-mix(in srgb, var(--apple) 20%, white)"),
						{ name: "--gap", $value: "var(--space-1)" },
						{ name: "--round", $value: "4px" },
						{ $conditions: "src/shared/tokens/conditions.tokens.mjs" },
					],
				},
				{
					selector: ":root",
					media: "--wide",
					tokens: [colour("--apple", "#d00")],
				},
			],
		},
	]);

	assert.deepEqual(colours, [
		{ name: "--apple", value: "#c00" },
		{ name: "--best", value: "#c00" },
		{ name: "--best-again", value: "#c00" },
		{ name: "--blush", value: "color-mix(in srgb, #c00 20%, white)" },
	]);
});
