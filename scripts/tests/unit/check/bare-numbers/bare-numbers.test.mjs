import assert from "node:assert/strict";
import { inspectBareNumbers as inspectNumbers } from "../../../../shared/testing/fixtures/number-check-values.mjs";
import { describe, it } from "node:test";
import { calculateTextOrder } from "../../../../shared/repository/calculate-text-order.mjs";

const SIGNED_BARE_NUMBER_FINDING_PATTERN = /number -?7135$/;

const PLANTED_BARE_NUMBER_PATTERN = /-?7135/;

const UNSIGNED_BARE_NUMBER_FINDING_PATTERN = /number 7135$/;

const buildTree = (changes = {}) => ({
	"src/soup/x.mjs": "// x\nconst LIMIT = 40;\nconst half = LIMIT / 2;\n",
	"src/soup/components/bar/bar.css":
		".bar { padding: var(--space-1); margin: 0; }\n",
	...changes,
});

it("refuses authored sizes and colours while permitting viewport units and selector fragments", () => {
	const file = "src/soup/components/bar/bar.css";
	for (const token of [
		"-4px",
		".5rem",
		"40ms",
		"3s",
		"4deg",
		"2vh",
		"6ch",
		"rgba(",
	]) {
		const contents = token === "rgba(" ? "rgba(1, 0, 0, 0)" : token;
		const result = inspectNumbers(
			buildTree({
				[file]: `#abcde .mark { width: 100dvh; height: 100svh; min-height: 100lvh; color: #aabbcc; sample: ${contents}; }`,
			}),
		);
		assert.equal(result.code, 1, token);
		assert.deepEqual(result.lines, [
			`bare-numbers: ${file}:1: raw "${token}"`,
			"bare-numbers: 2 stylesheets and scripts read, 1 finding",
		]);
	}
});

it("allows a hexadecimal structural constant and a named numeric fallback", () => {
	const path = "src/soup/x.mjs";
	const source =
		"const CHANNELS = [\n  0xff,\n];\nconst LIMIT = Number(value ?? 30);";
	assert.equal(inspectNumbers(buildTree({ [path]: source })).code, 0);
	const result = inspectNumbers(
		buildTree({
			[path]: `${source}\nconst retry = Number(value ?? 30);`,
		}),
	);
	assert.equal(result.code, 1);
	assert.deepEqual(result.lines, [
		`bare-numbers: ${path}:5: number 30`,
		"bare-numbers: 2 stylesheets and scripts read, 1 finding",
	]);
});

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The suite callback registers named cases; each case keeps the function length limit.
describe("bare numbers check", () => {
	it("ends green on named constants and tokens, naming the files read", () => {
		const result = inspectNumbers(buildTree());

		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"bare-numbers: 2 stylesheets and scripts read, 0 findings",
		);
	});

	it("ends red, naming the reason, on a tree with no stylesheet and no script", () => {
		const result = inspectNumbers({});

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"bare-numbers: read no stylesheets and scripts: no stylesheet and no script in scope",
			),
		);
	});

	it("finds a bare number in a script", () => {
		const result = inspectNumbers(
			buildTree({ "src/soup/x.mjs": "// x\nconst wait = delay * 40;\n" }),
		);

		assert.ok(
			result.lines.includes("bare-numbers: src/soup/x.mjs:2: number 40"),
		);
	});

	it("reads converted shared scripts alongside classic scripts", () => {
		const paths = [
			"src/shared/parts/write-parts-loader.mjs",
			"src/shared/windows/page-notices.mjs",
			"src/shared/navigation/bind-site-bar.mjs",
		];
		const shared = Object.fromEntries(
			paths.map((path) => [path, "const delay = 40;"]),
		);
		const result = inspectNumbers(
			buildTree({ ...shared, "src/shared/legacy.js": "const LIMIT = 40;" }),
		);

		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			...paths
				.sort(calculateTextOrder)
				.map((path) => `bare-numbers: ${path}:1: number 40`),
			"bare-numbers: 6 stylesheets and scripts read, 3 findings",
		]);
	});

	it("allows standard radix arguments but not the same numbers in other positions", () => {
		const path = "src/shared/radix.mjs";
		const result = inspectNumbers(
			buildTree({
				[path]: [
					"const encoded = value.toString(16);",
					"const decoded = parseInt(text.trim(), 16);",
					"const binary = Number.parseInt(text, 2);",
					"const arbitrary = 16;",
					"const firstArgument = parseInt(16, 10);",
					"const invalid = value.toString(37);",
					"const invalidParse = parseInt(text, 37);",
					"const otherMethod = value.slice(16);",
					"const secondArgument = value.toString(16, 16);",
				].join("\n"),
			}),
		);

		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			...[
				[4, 16],
				[5, 16],
				[6, 37],
				[7, 37],
				[8, 16],
				[9, 16],
			].map(
				([line, number]) => `bare-numbers: ${path}:${line}: number ${number}`,
			),
			"bare-numbers: 3 stylesheets and scripts read, 6 findings",
		]);
	});

	it("finds a raw length in a stylesheet", () => {
		const result = inspectNumbers(
			buildTree({
				"src/soup/components/bar/bar.css": ".bar {\n  padding: 12px;\n}\n",
			}),
		);

		assert.ok(
			result.lines.includes(
				'bare-numbers: src/soup/components/bar/bar.css:2: raw "12px"',
			),
		);
	});

	it("finds a raw length inside a feature query", () => {
		const path = "src/soup/components/bar/bar.css";
		const result = inspectNumbers(
			buildTree({
				[path]: "@supports (width: 12px) { .bar { width: auto; } }",
			}),
		);
		assert.equal(result.code, 1);
		assert.deepEqual(result.lines, [
			`bare-numbers: ${path}:1: raw "12px"`,
			"bare-numbers: 2 stylesheets and scripts read, 1 finding",
		]);
	});

	it("passes a number inside a string, a comment and a regular expression", () => {
		const result = inspectNumbers(
			buildTree({
				"src/soup/x.mjs":
					"// 40 items\nconst a = 'one of 40';\nconst b = /\\d{40}/;\n",
			}),
		);

		assert.equal(result.code, 0);
	});

	it("allows zero, a token’s em multiplier and the full viewport while naming the raw lookalikes", () => {
		const path = "src/soup/components/sample.css";
		const result = inspectNumbers({
			[path]: [
				"a { margin: 0px; height: calc(var(--line)",
				"* 1em); width: 100vw; }",
				"b { margin: 1em; height: calc(var(--line) * 2em); width: 90vw; }",
			].join("\n"),
		});

		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			`bare-numbers: ${path}:3: raw "1em"`,
			`bare-numbers: ${path}:3: raw "2em"`,
			`bare-numbers: ${path}:3: raw "90vw"`,
			"bare-numbers: 1 stylesheets and scripts read, 3 findings",
		]);
	});

	it("checks tool source and leaves site unit and browser tests out of scope", () => {
		const result = inspectNumbers({
			"scripts/example.mjs": "const limit = 37;",
			"scripts/example.txt": "const limit = 43;",
			"tests/unit/example.test.mjs": "const limit = 47;",
			"tests/browser/cloudforest/table/example.mjs": "const limit = 53;",
		});

		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			"bare-numbers: scripts/example.mjs:1: number 37",
			"bare-numbers: 1 stylesheets and scripts read, 1 finding",
		]);

		const lawful = inspectNumbers({
			"scripts/example.mjs": "const SCORES = [47, 53];",
			"tests/unit/example.test.mjs": "const score = 47;",
		});

		assert.equal(lawful.code, 0, lawful.stderr);
	});
});

// Formatting forms: wrapped numeric expressions and declarations, template expressions, comments between tokens;
// CSS media conditions and calc multipliers may wrap independently of declarations.
describe("bare number formatting", () => {
	const path = "src/soup/x.mjs";

	for (const script of [
		"const ordinary = .4;",
		"const ordinary = `value $" + "{.4}`;",
		"const NAMED = 4; const ordinary = .4;",
		"const ordinary = use(/* factor */\n  .4\n);",
	]) {
		it(`finds the numeric literal in ${JSON.stringify(script)}`, () => {
			const plant = inspectNumbers(buildTree({ [path]: script }));

			assert.equal(plant.code, 1, plant.lines.join("\n"));
			assert.ok(
				plant.lines.some(
					(line) =>
						line.startsWith(`bare-numbers: ${path}:`) &&
						line.endsWith("number 0.4"),
				),
			);

			const lawful = inspectNumbers(
				buildTree({ [path]: script.replace(".4", "1") }),
			);

			assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		});
	}
	it("allows a named constant and a conversion with a radix across newlines", () => {
		const lawful = inspectNumbers(
			buildTree({
				[path]:
					"const /* setting */ LIMIT =\n  40; const text = value.toString(\n  16\n);",
			}),
		);

		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
	});
	it("finds multiline initializer literals and decimals spelled outside the allowed forms", () => {
		const plant = inspectNumbers(
			buildTree({
				[path]: "const TABLE = [\n  7771, 7772\n];\nconst scale = x * 2.0;",
			}),
		);

		assert.equal(plant.code, 1, plant.stderr);
		assert.deepEqual(plant.lines, [
			`bare-numbers: ${path}:2: number 7771`,
			`bare-numbers: ${path}:2: number 7772`,
			`bare-numbers: ${path}:4: number 2.0`,
			"bare-numbers: 2 stylesheets and scripts read, 3 findings",
		]);

		const lawful = inspectNumbers(
			buildTree({
				[path]: "const TABLE = [7771, 7772];\nconst scale = x * 2;",
			}),
		);

		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
	});

	it("checks unnamed call arguments even when the result is named", () => {
		for (const source of [
			"const invalidate = () => {},\n TIMER_HANDLE = setTimeout(invalidate, 7135);",
			"const TIMER_HANDLE = setTimeout(invalidate, 7135);",
			"const ready = true, TIMER_HANDLE = setTimeout(invalidate, 7135);",
			"const SUBSCRIPTION = observe({ delay: -7135 });",
			'const HANDLE = Number(flag("delay", 7135));',
			"const CAPTION = label.repeat(7135);",
		]) {
			const plant = inspectNumbers(buildTree({ [path]: source }));
			assert.equal(plant.code, 1, plant.stderr);
			assert.ok(
				plant.lines.some((line) =>
					SIGNED_BARE_NUMBER_FINDING_PATTERN.test(line),
				),
			);
			const lawful = inspectNumbers(
				buildTree({
					[path]: `const DELAY = 7135;\n${source.replace(PLANTED_BARE_NUMBER_PATTERN, "DELAY")}`,
				}),
			);
			assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		}
	});

	it("accepts numbers that supply the named collection, string or flag default", () => {
		const lawful = inspectNumbers(
			buildTree({
				[path]: [
					"const SAMPLE_WIDTHS = Object.freeze([360, 1440]);",
					"const OTHER_WIDTHS = new Set([360, 1440]);",
					'const CAPTION = "Application integration ".repeat(6);',
					'const WAIT = Number(flag(args, "wait", 7135));',
				].join("\n"),
			}),
		);

		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
	});
	it("accepts a named literal table independent of its binding's case", () => {
		const lawful = inspectNumbers(
			buildTree({
				[path]: "const ranges = [360, 1440]; const bounds = { width: 900 };",
			}),
		);
		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		for (const source of [
			"const ranges = build([7135]);",
			"show([7135]);",
			"const bounds = { width: calculate(7135) };",
		]) {
			const planted = inspectNumbers(buildTree({ [path]: source }));
			assert.equal(planted.code, 1, planted.lines.join("\n"));
			assert.ok(
				planted.lines.some((line) =>
					UNSIGNED_BARE_NUMBER_FINDING_PATTERN.test(line),
				),
			);
		}
	});
	it("finds a raw value in a wrapped media body, not the condition", () => {
		const sheet = "src/soup/components/bar/bar.css";
		const plant = inspectNumbers(
			buildTree({
				[sheet]: "@media\n (width > 300px) { .bar { margin: 40px; } }",
			}),
		);

		assert.deepEqual(plant.lines, [
			`bare-numbers: ${sheet}:2: raw "40px"`,
			"bare-numbers: 2 stylesheets and scripts read, 1 finding",
		]);
	});
});

it("permits a named tool duration in its owning module", () => {
	const root = {
		"scripts/run/example/example.mjs":
			"const WAIT_MS = 350;\nexport { WAIT_MS };",
	};
	const result = inspectNumbers(root);
	assert.equal(result.code, 0, result.lines.join("\n"));
});

it("accepts named nested values and keeps family CSS outside a product request", () => {
	const root = {
		"src/cloudsoup/build/config.mjs": {},
		"src/cloudsoup/features/chart.mjs": [
			"const DISPLAY = Object.freeze({ point: [-48, POINTS[28]], 36: { x: 45 } });",
			"const radix = Number.parseInt(word, 36);",
		].join("\n"),
		"src/shared/views/chart.css": ".chart { padding: 12px; }",
	};

	const scoped = inspectNumbers(root, { args: ["cloudsoup"] });
	assert.equal(scoped.code, 0, scoped.stderr || scoped.lines.join("\n"));
	assert.equal(
		scoped.last,
		"bare-numbers: 2 stylesheets and scripts read, 0 findings in cloudsoup",
	);
	const all = inspectNumbers(root);
	assert.equal(all.code, 1, all.stderr);
	assert.ok(
		all.lines.includes(
			'bare-numbers: src/shared/views/chart.css:1: raw "12px"',
		),
	);
});

it("skips ignored entry stylesheets even when they are tracked", () => {
	const productSourceFolder = "src/cloudsoup";
	const rawStyle = "a { padding: 17px; }\n";
	const root = {
		".gitignore": `${productSourceFolder}/local.css\n${productSourceFolder}/tracked.css\n`,
		[`${productSourceFolder}/local.css`]: rawStyle,
		[`${productSourceFolder}/tracked.css`]: rawStyle,
		[`${productSourceFolder}/untracked.css`]: rawStyle,
		[`${productSourceFolder}/core.css`]: "a { padding: var(--space-2); }\n",
		[`${productSourceFolder}/build.mjs`]: "const width = 17;\n",
	};
	const result = inspectNumbers(root, { args: ["cloudsoup"] });

	assert.equal(result.code, 1, result.stderr);
	assert.deepEqual(result.lines, [
		`bare-numbers: ${productSourceFolder}/untracked.css:1: raw "17px"`,
		"bare-numbers: 2 stylesheets and scripts read, 1 finding in cloudsoup",
	]);
});
