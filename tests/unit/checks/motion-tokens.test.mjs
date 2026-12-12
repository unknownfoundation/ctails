// Planted system preferences and raw stylesheet timing exercise the motion check.
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { makeTree, removeTrees, runCheck } from "./tree.mjs";

const sheet = "src/shared/views/motion.css";
const scale = {
	items: [
		{
			tokens: [
				{ name: "--d-2", $value: "200ms" },
				{ name: "--e-out", $value: "ease-out" },
			],
		},
	],
};
const check = (content) =>
	runCheck(
		"motion-tokens",
		makeTree({
			[sheet]: content,
			"src/shared/tokens/scale.tokens.json": scale,
		}),
	);

describe("Family motion check", () => {
	after(removeTrees);

	const soup = "src/cloudsoup/components/rows/rows.css";
	const balloon = "src/cloudballoon/components/choices/choices.css";
	const example = "docs/examples/rows.css";
	const script = "src/cloudsoup/features/rows.mjs";
	const localTokens = "src/cloudsoup/styles/tokens.json";
	const siblingTokens = "src/cloudballoon/styles/tokens.json";
	const componentTokens = "src/shared/tokens/rows.tokens.json";
	const timing = "opacity var(--row-time) var(--e-out)";
	const use = `.row { transition: ${timing}; }`;
	const inline = `row.style.transition = '${timing}';`;
	const alias = ":root { --row-time: var(--d-2); }";
	const tokenAlias = {
		items: [{ tokens: [{ name: "--row-time", $value: "var(--d-2)" }] }],
	};
	const inactive = ".choice { animation: none; }";
	const missing = (path) => [
		`motion-tokens: FR.07 ${path}: transition: ${timing} has no family duration`,
	];

	for (const [entry, command, args, scope, siblingFiles] of [
		["default dispatcher", "all", ["--check=motion-tokens"], "", 1],
		["scoped Soup leaf", "motion-tokens", ["cloudsoup"], " in cloudsoup", 0],
	]) {
		for (const [
			claim,
			files,
			sourceCount,
			defaultSiblingDeclarations,
			faults,
		] of [
			[
				"refuses a sibling stylesheet alias",
				{ [soup]: use, [balloon]: alias },
				2,
				0,
				missing(soup),
			],
			[
				"refuses a documentation stylesheet alias",
				{ [soup]: use, [balloon]: inactive, [example]: alias },
				3,
				1,
				missing(soup),
			],
			[
				"accepts a local stylesheet alias",
				{ [soup]: alias + "\n" + use, [balloon]: inactive },
				2,
				1,
				[],
			],
			[
				"accepts a family stylesheet alias",
				{ [soup]: use, [sheet]: alias, [balloon]: inactive },
				3,
				1,
				[],
			],
			[
				"refuses a sibling JSON alias in an inline transition",
				{ [script]: inline, [siblingTokens]: tokenAlias },
				2,
				0,
				missing(script),
			],
			[
				"accepts a local JSON alias in an inline transition",
				{ [script]: inline, [localTokens]: tokenAlias, [balloon]: inactive },
				3,
				1,
				[],
			],
			[
				"accepts a family JSON alias in an inline transition",
				{
					[script]: inline,
					[componentTokens]: tokenAlias,
					[balloon]: inactive,
				},
				3,
				1,
				[],
			],
		]) {
			it(`R05 ${claim} through the ${entry}`, () => {
				const root = makeTree({
					"src/shared/tokens/scale.tokens.json": scale,
					...files,
				});
				const result = runCheck(command, root, args);
				const sources = sourceCount + siblingFiles;
				const declarations = 1 + siblingFiles * defaultSiblingDeclarations;
				const findings = faults.length ? "1 finding" : "0 findings";
				assert.deepEqual(
					result.lines.filter((line) => line.startsWith("motion-tokens: FR.")),
					faults,
				);
				assert.equal(result.code, faults.length, result.lines.join("\n"));
				assert.ok(
					result.lines.includes(
						`motion-tokens: ${sources} sources read, ${declarations} motion declarations read, 1 family durations read, 1 family easings read, ${findings}${scope}`,
					),
				);
			});
		}
	}

	it("FR.06 finds a planted system motion setting", () => {
		const setting = ["prefers", "reduced", "motion"].join("-");
		const result = check(
			`@media (${setting}: reduce) { .sheet { animation: none } }`,
		);
		assert.equal(result.code, 1);
		assert.match(result.lines.join("\n"), /FR\.06.*system motion preference/);
	});

	it("OX.19 allows the single system preference read that controls Forest card flight", () => {
		const preference = ["prefers", "reduced", "motion"].join("-");
		const flight =
			"return window.matchMedia('(" + preference + ": reduce)').matches;";
		const checkFlights = (source) =>
			runCheck(
				"motion-tokens",
				makeTree({
					"src/cloudforest/managers/scene/table-motion.mjs": source,
					[sheet]: ".card { animation: flight var(--d-2) var(--e-out) }",
					"src/shared/tokens/scale.tokens.json": scale,
				}),
			);
		assert.equal(checkFlights(flight).code, 0);
		assert.equal(checkFlights(flight + "\n" + flight).code, 1);
	});

	it("E3 permits the Forest lantern guard and still rejects other uses of the system preference", () => {
		const preference = ["prefers", "reduced", "motion"].join("-");
		const guard = `@media (${preference}: no-preference) {
      .lantern { --firefly-motion: drift; }
    }`;
		const lantern = "src/cloudforest/views/table/pile.css";
		const checkLantern = (files) =>
			runCheck(
				"motion-tokens",
				makeTree({
					"src/shared/tokens/scale.tokens.json": scale,
					[sheet]: ".picture { animation: drift var(--d-2) var(--e-out) }",
					...files,
				}),
			);
		assert.equal(checkLantern({ [lantern]: guard }).code, 0);
		for (const files of [
			{ [lantern]: guard + "\n" + guard },
			{ [lantern]: guard.replace(".lantern", ".title") },
			{ [lantern]: guard.replace("}\n", "} .table { animation: none; }\n") },
			{ [soup]: guard },
		]) {
			const result = checkLantern(files);
			assert.equal(result.code, 1, result.lines.join("\n"));
			assert.match(result.lines.join("\n"), /FR\.06.*system motion preference/);
		}
	});

	it("FR.07 refuses a raw duration or easing in a shorthand or longhand", () => {
		for (const declaration of [
			"animation: rise 200ms var(--e-out)",
			"transition: opacity var(--d-1) linear",
			"animation-duration: .3s",
			"transition-timing-function: cubic-bezier(0, 0, 1, 1)",
		]) {
			const result = check(".sheet { " + declaration + " }");
			assert.equal(result.code, 1, declaration);
			assert.match(result.lines.join("\n"), /FR\.07.*raw timing/);
		}
		assert.equal(
			check(".sheet { animation: rise var(--d-2) var(--e-out) }").code,
			0,
		);
		assert.match(
			check(
				".sheet { --d-2: 300ms; animation: rise var(--d-2) var(--e-out) }",
			).lines.join("\n"),
			/may only be defined in/,
		);
		assert.match(
			check(".sheet { animation: rise var(--d-2) }").lines.join("\n"),
			/no family easing/,
		);
		assert.match(
			check(
				".sheet { --time: 200ms; animation: rise var(--time) var(--e-out) }",
			).lines.join("\n"),
			/no family duration/,
		);
	});

	it("FM.05 the motion check rejects raw inline transition timing", () => {
		const transition = (value) =>
			runCheck(
				"motion-tokens",
				makeTree({
					"src/shared/tokens/scale.tokens.json": scale,
					[sheet]: ".sheet { transition: none }",
					"src/cloudsoup/managers/navigation/open-rows.js": `row.style.transition = ${value};`,
				}),
			);
		for (const value of [
			"'transform 320ms ease-out'",
			"'transform ' + css('--d-2') + ' ' + css('--e-out')",
		]) {
			const result = transition(value);
			assert.equal(result.code, 1, value);
			assert.match(
				result.lines.join("\n"),
				/FR\.07.*open-rows\.js.*transition/,
			);
		}
		for (const value of [
			"'transform var(--d-2) var(--e-out)'",
			"'none'",
			"''",
		]) {
			assert.equal(transition(value).code, 0, value);
		}
	});
});

// Formatting forms: single/double quotes and slot-free templates, wrapped assignments, comments between tokens.
describe("motion formatting", () => {
	after(removeTrees);
	const script = "src/cloudsoup/features/rows.mjs";
	for (const spelling of [
		"'transform 320ms ease-out'",
		'"transform 320ms ease-out"',
		"`transform 320ms ease-out`",
	]) {
		it(`refuses raw timing in ${spelling}`, () => {
			const run = (value) =>
				runCheck(
					"motion-tokens",
					makeTree({
						"src/shared/tokens/scale.tokens.json": scale,
						[sheet]: ".sheet { transition: none }",
						[script]: `row.style /* property */ .transition =\n  ${value};`,
					}),
				);
			const planted = run(spelling);
			assert.deepEqual(planted.lines, [
				`motion-tokens: FR.07 ${script}: transition: transform 320ms ease-out uses raw timing`,
				"motion-tokens: 3 sources read, 2 motion declarations read, 1 family durations read, 1 family easings read, 1 finding",
			]);
			const lawful = run(
				spelling.replace("320ms ease-out", "var(--d-2) var(--e-out)"),
			);
			assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		});
	}
});
