import assert from "node:assert/strict";
import { it } from "node:test";
import { bindBowlLetters } from "../../../../../src/cloudsoup/features/masthead/bowl-letters-manager.mjs";

const setup = ({ width = 72, delay = 1250 } = {}) => {
	const scheduled = [];
	const paints = [];
	const bounds = { width, height: 72, left: 7, top: 2 };
	let raise;
	bindBowlLetters(
		{
			logo: {},
			readNames: () => "S3 EBS",
			readWidth: () => width,
			readBounds: () => bounds,
			hasLetters: () => paints.length > 0,
			onPress: (callback) => {
				raise = callback;
			},
			onLettersEnd: () => undefined,
			readDelayMilliseconds: () => delay,
			schedule: (callback, milliseconds) =>
				scheduled.push({ callback, milliseconds }),
		},
		(model) => paints.push(model),
	);
	return { scheduled, paints, bounds, press: () => raise() };
};

it("schedules the home entrance after the prepared delay", () => {
	const { scheduled } = setup();
	assert.equal(scheduled[0].milliseconds, 1250);
});

it("preserves the alternate prepared entrance delay", () => {
	const { scheduled } = setup({ delay: 180 });
	assert.equal(scheduled[0].milliseconds, 180);
});

it("leaves a hidden bowl at rest when the entrance timer fires", () => {
	const { scheduled, paints } = setup({ width: 0 });
	scheduled[0].callback();
	assert.deepEqual(paints, []);
});

it("keeps one letter container while a replay is active", () => {
	const { scheduled, paints, press } = setup();
	scheduled[0].callback();
	press();
	assert.equal(paints.length, 1);
});

it("raises the home bowl's names from its measured bounds when pressed", () => {
	const { paints, press, bounds } = setup();
	press();
	assert.deepEqual(paints, [{ names: ["S3", "EBS"], bounds }]);
});

it("skips the home entrance on a card without a home masthead", () => {
	bindBowlLetters(
		{
			logo: null,
			readNames: () => assert.fail("read a missing masthead"),
			onPress: () => assert.fail("bound a missing logo"),
			schedule: () => assert.fail("scheduled a card entrance"),
		},
		() => assert.fail("painted letters on a card"),
	);
});
