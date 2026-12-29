import assert from "node:assert/strict";
import { it } from "node:test";
import { buildColourGroups } from "../../../design-system/read-colour-groups.mjs";

const colour = (name, $value) => ({ name, $value, $type: "color" });

it("names the palette independently of comments and follows only colours used by the site", () => {
	const groups = buildColourGroups(
		"orchard",
		[
			{
				path: "src/orchard/styles/tokens.mjs",
				items: [
					{
						selector: ":root",
						tokens: [
							{ $comment: "unrelated prose" },
							colour("--apple", "#c00"),
							colour("--unused", "#000"),
							{ name: "--best", $value: "var(--apple)" },
						],
					},
					{
						selector: '[data-product="meadow"]',
						tokens: [colour("--grass", "#0a0")],
					},
				],
			},
		],
		".fruit { color:var(--best); }",
	);
	assert.deepEqual(groups, [
		{
			title: "Site colours",
			colours: [
				{ name: "--apple", value: "#c00" },
				{ name: "--best", value: "#c00" },
			],
		},
	]);
});

it("shows an alias as the colour it names and leaves every other token out", () => {
	const [{ colours }] = buildColourGroups(
		"orchard",
		[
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
		],
		".fruit { color:var(--best-again);background:var(--blush); }",
	);

	assert.deepEqual(colours, [
		{ name: "--apple", value: "#c00" },
		{ name: "--best", value: "#c00" },
		{ name: "--best-again", value: "#c00" },
		{ name: "--blush", value: "color-mix(in srgb, #c00 20%, white)" },
	]);
});

it("follows shared and local aliases only from a property on the page", () => {
	const modules = [
		{
			path: "src/orchard/tokens.mjs",
			items: [{ selector: ":root", tokens: [colour("--apple", "#c00")] }],
		},
		{
			path: "src/shared/tokens.mjs",
			items: [
				{
					selector: ".panel",
					tokens: [{ name: "--fruit", $value: "var(--apple)" }],
				},
			],
		},
	];
	const sheet = ".panel { --local:var(--fruit);";
	assert.deepEqual(
		buildColourGroups("orchard", modules, `${sheet}color:black;}`),
		[],
	);
	assert.deepEqual(
		buildColourGroups("orchard", modules, `${sheet}color:var(--local);}`)[0]
			.colours,
		[{ name: "--apple", value: "#c00" }],
	);
});
