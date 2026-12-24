import assert from "node:assert/strict";
import { it } from "node:test";
import {
	parseLengthInPixels,
	readDurationKind,
} from "../../../../report/style-audit/measure-audit-scale.mjs";

it("half a rem measures eight pixels", () => {
	assert.deepEqual(parseLengthInPixels("0.5rem"), { px: 8, unit: "rem" });
});

it("a press longer than its family motion step is off scale", () => {
	const onScale = ["--duration-1", 100];
	const longer = ["--duration-2", 200];
	const scale = {
		steps: { duration: [onScale, longer] },
		milliseconds: Object.fromEntries([onScale, longer]),
		policy: { hairline: 1, loop: 1000 },
	};

	assert.deepEqual(
		readDurationKind("200|duration|var(--dur-press)", "", scale),
		{
			value: "200 ms",
			spelling: "var(--dur-press)",
			what: "a press",
			tempo: "ui",
			exact: longer,
			take: "--duration-1",
			verdict: "too long for its tempo: 200 → 100 ms",
			isOffScale: true,
		},
	);
});
