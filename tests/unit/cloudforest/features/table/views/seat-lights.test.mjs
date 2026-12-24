// The light of the seat in turn neither fades nor travels: placed at a new seat it goes out at the old one and comes on at
// the new in the same moment, and placed again at the same seat it follows that seat's latest bounds.
import { paintTurnLight } from "../../../../../../src/cloudforest/features/table/views/seat-lights.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const OLD_TARGET = { x: 0, y: 0, width: 20, height: 10 };

const NEW_TARGET = { x: 100, y: 100, width: 20, height: 10 };

const RESIZED_TARGET = { ...NEW_TARGET, y: 112, width: 50, height: 25 };

const lightFixture = () => {
	const properties = new Map(),
		attributes = new Set(),
		timers = [];
	const pool = {
		style: { setProperty: (key, value) => properties.set(key, value) },
		setAttribute: (key) => attributes.add(key),
		removeAttribute: (key) => attributes.delete(key),
	};
	const surface = { findElement: () => ({ setAttribute: () => undefined }) };
	return {
		place: (target) => paintTurnLight(surface, pool, target),
		properties,
		attributes,
		timers,
	};
};

describe("The turn light", () => {
	it("moves to the next seat at once, with no fade and no wait", () => {
		const light = lightFixture();
		light.place(OLD_TARGET);
		light.place(NEW_TARGET);
		assert.deepEqual(light.timers, []);
		assert.equal(light.attributes.has("data-out"), false);
		assert.equal(light.properties.get("--turn-light-x"), "100px");
		assert.equal(light.properties.get("--turn-light-y"), "100px");
	});

	it("the same seat keeps its light as the layout moves, on its latest bounds", () => {
		const light = lightFixture();
		light.place(OLD_TARGET);
		light.place(RESIZED_TARGET);
		assert.deepEqual(light.timers, []);
		assert.equal(light.properties.get("--turn-light-y"), "112px");
		assert.equal(light.properties.get("--turn-light-width"), "50px");
		assert.equal(light.properties.get("--turn-light-height"), "25px");
	});

	it("a light placed back at the first seat lies on that seat's latest bounds", () => {
		const light = lightFixture();
		light.place(OLD_TARGET);
		light.place(NEW_TARGET);
		light.place(RESIZED_TARGET);
		assert.equal(light.properties.get("--turn-light-y"), "112px");
		assert.equal(light.properties.get("--turn-light-width"), "50px");
		assert.equal(light.attributes.has("data-out"), false);
	});
});
