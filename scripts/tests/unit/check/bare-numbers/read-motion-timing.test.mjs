import assert from "node:assert/strict";
import { inspectBareNumbers as inspectNumbers } from "../../../../shared/testing/fixtures/number-check-values.mjs";
import { readMotionTimingFindings } from "../../../../check/bare-numbers/read-motion-timing.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

import { it } from "node:test";

const script = "src/cloudsoup/features/arrive.mjs";
const sheet = "src/cloudsoup/styles/arrive.css";

it("requires a traced duration and easing and allows inactive transitions", () => {
	const family = "src/shared/tokens/scale.tokens.mjs";
	const context = buildCheckValues(
		{
			[family]: {
				items: [
					{
						tokens: [
							{ name: "--duration-arrival", $value: "180ms" },
							{ name: "--easing-arrival", $value: "ease-out" },
						],
					},
				],
			},
			[sheet]: [
				".sample { --duration-arrival: var(--time); --easing-arrival: var(--curve);",
				"--time: 120ms; --first: var(--second); --second: var(--first);",
				"transition-duration: var(--time);",
				"-webkit-animation-duration: var(--first);",
				"transition: width var(--duration-arrival);",
				"animation: none; transition-duration: inherit; }",
			].join("\n"),
			[script]: "mark.style.transition = motion;",
		},
		"cloudsoup",
	);
	const findings = readMotionTimingFindings(context);
	assert.deepEqual(findings, [
		`${script}: transition must declare its family timing with CSS variables`,
		`--duration-arrival may only be defined in ${family}`,
		`--easing-arrival may only be defined in ${family}`,
		`${sheet}: transition-duration: var(--time) has no family duration`,
		`${sheet}: -webkit-animation-duration: var(--first) has no family duration`,
		`${sheet}: transition: width var(--duration-arrival) has no family easing`,
	]);
});

const inspectMotion = (declarations) =>
	inspectNumbers(
		{
			"src/cloudsoup/build/config.mjs": {},
			"src/shared/tokens/scale.tokens.mjs": {
				items: [
					{
						tokens: [
							{ name: "--duration-arrival", $value: "180ms" },
							{ name: "--easing-arrival", $value: "ease-out" },
						],
					},
				],
			},
			...declarations,
		},
		{ args: ["cloudsoup"] },
	);

it("refuses numerical duration and an easing keyword in an authored inline animation", () => {
	const result = inspectMotion({
		[script]: 'mark.style.animation = "arrive 180ms ease-out";',
	});

	assert.equal(result.code, 1, result.stderr);
	assert.deepEqual(result.lines, [
		`bare-numbers: ${script}: animation: arrive 180ms ease-out uses raw timing`,
		"bare-numbers: 2 stylesheets and scripts read, 1 finding in cloudsoup",
	]);
});

it("traces CSS timing from a product alias to the family duration and easing", () => {
	const result = inspectMotion({
		[sheet]:
			".mark { --arrival: var(--duration-arrival); animation: arrive var(--arrival) var(--easing-arrival); }",
		[script]:
			'mark.style.transition = "opacity var(--duration-arrival) var(--easing-arrival)";',
	});

	assert.equal(result.code, 0, result.stderr);
	assert.deepEqual(result.lines, [
		"bare-numbers: 3 stylesheets and scripts read, 0 findings in cloudsoup",
	]);
});

it("refuses a named duration that has no family token", () => {
	const result = inspectMotion({
		[sheet]: ".mark { animation-duration: var(--local-duration); }",
	});

	assert.equal(result.code, 1, result.stderr);
	assert.ok(
		result.lines.includes(
			`bare-numbers: ${sheet}: animation-duration: var(--local-duration) has no family duration`,
		),
	);
});
