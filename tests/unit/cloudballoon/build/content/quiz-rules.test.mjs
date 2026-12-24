// The quiz rules refuse a start time the setup does not offer: config.md says the time a new visit starts with is one of
// the time choices.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	requireOfferedStartTime,
	requireWholeMinuteChoices,
} from "../../../../../src/cloudballoon/build/content/quiz-rules.mjs";

const CHOICES = [60, 120, 180];

describe("The quiz rules' start time", () => {
	it("is accepted when it is one of the time choices", () => {
		for (const chosen of CHOICES) {
			const time = { choices: CHOICES, chosen };
			assert.equal(requireOfferedStartTime(time), time);
		}
	});
	it("is refused when it is not one of the time choices", () => {
		for (const chosen of [0, 30, 45, 90, "60"]) {
			assert.throws(
				() => requireOfferedStartTime({ choices: CHOICES, chosen }),
				/time\.chosen must be one of time\.choices/,
				String(chosen),
			);
		}
	});
	it("is read with choices of whole minutes only, so the setup words each one in minutes", () => {
		const time = { choices: CHOICES, chosen: 60 };
		assert.equal(requireWholeMinuteChoices(time), time);
		for (const choices of [
			[30, 60, 120],
			[60, 90],
			[0, 60],
		]) {
			assert.throws(
				() => requireWholeMinuteChoices({ choices, chosen: 60 }),
				/time\.choices must be whole minutes/,
				choices.join(),
			);
		}
	});
});
