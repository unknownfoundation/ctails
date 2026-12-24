import assert from "node:assert/strict";
import { it } from "node:test";
import { answerOutcome } from "../../../../report/played-games/game-player.mjs";
import { buildSeededRandom } from "../../../../../src/shared/adapters/build-seeded-random.mjs";

it("uses the accuracy endpoints and repeats a mixed seeded answer sequence", () => {
	const rates = [0, 0.3, 0.6, 1];
	const draw = () => rates.map((rate) => answerOutcome(rate, () => 0.5));
	assert.deepEqual(draw(), ["wrong", "wrong", "right", "right"]);
	const replay = () => {
		const random = buildSeededRandom(23);
		return Array.from({ length: 20 }, (_, index) =>
			answerOutcome(rates[index % rates.length], random),
		);
	};
	assert.deepEqual(replay(), replay());
	assert.ok(replay().includes("right") && replay().includes("wrong"));
});
