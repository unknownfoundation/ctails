// The answer clock warns once at thirty seconds and counts the last ten aloud, so a player does not lose a turn unawares.
import assert from "node:assert/strict";
import { it } from "node:test";
import { ladderGame as ladder } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { startBoardGame } from "./board-game-position.mjs";

const SECOND = 1000;

function clockEvents(position, seconds, { pauseAt } = {}) {
	const seen = [];
	for (let second = 0; second < seconds; second++) {
		if (second === pauseAt) {
			position.act("pause");
			position.act("resume");
		}
		position.act("clock", {}, SECOND);
		seen.push(
			...position.events
				.filter(({ type }) => type === "signal" || type === "tick")
				.map(({ type, seconds }) => type + ":" + seconds),
		);
	}
	return seen;
}

it("the answer clock warns once at thirty seconds and then counts down from ten to one", () => {
	const position = startBoardGame(ladder, { count: 10, seconds: 60 });
	position.act("play");
	const seen = clockEvents(position, 59);
	assert.deepEqual(
		seen.filter((event) => event.startsWith("signal")),
		["signal:30"],
	);
	assert.deepEqual(
		seen.filter((event) => event.startsWith("tick")),
		[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((second) => "tick:" + second),
	);
});

it("a pause around the warning neither repeats nor loses it", () => {
	const position = startBoardGame(ladder, { count: 10, seconds: 60 });
	position.act("play");
	const seen = clockEvents(position, 59, { pauseAt: 30 });
	assert.deepEqual(
		seen.filter((event) => event.startsWith("signal")),
		["signal:30"],
	);
});
