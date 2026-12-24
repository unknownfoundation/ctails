// restarts award motion after applying the supplied beat.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	paintAwardMotionStart,
	paintAwardLength,
} from "../../../../../../src/cloudforest/features/ending/views/award-ceremony.mjs";

it("restarts award motion after applying the supplied beat", () => {
	const calls = [];
	const end = {
		style: { setProperty: (...args) => calls.push(args) },
		get offsetWidth() {
			calls.push("flush");
			return 0;
		},
		classList: { add: (name) => calls.push(name) },
	};
	paintAwardLength(end, 11, 6);
	paintAwardMotionStart(end);
	assert.deepEqual(calls, [
		["--award-all-at", 11],
		["--award-all-length", 6],
		"flush",
		"end-animated",
	]);
});
