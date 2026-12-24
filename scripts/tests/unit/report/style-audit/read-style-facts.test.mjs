import { readCssWithoutComments } from "../../../../shared/delivery/css-declarations.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { measureStyleUses } from "../../../../report/style-audit/read-style-facts.mjs";

it("quoted stylesheet text does not create false spacing declarations", () => {
	const css =
		'p { content: "x; padding: 8px; { } /* quoted */"; padding: var(--missing); }';
	const { declarations, tally } = measureStyleUses(readCssWithoutComments(css));

	assert.deepEqual(
		declarations.map(({ property, value }) => [property, value]),
		[
			["content", '"x; padding: 8px; { } /* quoted */"'],
			["padding", "var(--missing)"],
		],
	);
	assert.deepEqual([...tally.space.keys()], ["var(--missing)"]);
});

it("keeps duration, delay and curve facts from a function and its token values", () => {
	const css = `
		:root { --press-time: 0.1s; }
		button { transition: scale var(--press-time) ease-out 200ms; }
	`;
	const { tally } = measureStyleUses(css);
	assert.deepEqual(
		[...tally.duration.keys()],
		["100ms|duration|var(--press-time)", "200ms|delay|200ms"],
	);
	assert.deepEqual([...tally.curve.keys()], ["ease-out"]);
});
