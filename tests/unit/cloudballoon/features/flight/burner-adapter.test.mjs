import assert from "node:assert/strict";
import { it } from "node:test";
import { connectBurnerMotion } from "../../../../../src/cloudballoon/features/flight/burner-adapter.mjs";
import { supplyGlobals } from "../../../../support/cloudballoon/browser-values.mjs";

it("reads the interrupted lift and scopes transitions to the aerostat's translated movement", (test) => {
	const sky = { getBoundingClientRect: () => ({ top: 30 }) };
	const properties = new Map();
	const motionClasses = new Map();
	const aero = {
		parentElement: {
			classList: { toggle: (...entry) => motionClasses.set(...entry) },
			style: { setProperty: (...entry) => properties.set(...entry) },
		},
		closest: () => sky,
		getBoundingClientRect: () => ({ height: 45, bottom: 23 }),
		addEventListener(_name, listener) {
			this.end = listener;
		},
	};
	supplyGlobals(test, {
		getComputedStyle: (node) =>
			node === sky ? { overflowY: "hidden" } : { translate: "0px -14.75px" },
	});
	const motion = connectBurnerMotion(aero, {});
	assert.equal(motion.readLiftHeight(), 14.75);
	assert.deepEqual(motion.readEdges(), { bottom: 23, edge: 30 });
	motion.move(12.75);
	assert.deepEqual([...properties], [["--up", "12.8px"]]);
	assert.equal(motionClasses.get("is-falling"), false);
	const endings = [];
	motion.onLiftEnd(() => endings.push("translate"));
	aero.end({ propertyName: "opacity" });
	assert.deepEqual(endings, []);
	aero.end({ propertyName: "translate" });
	assert.deepEqual(endings, ["translate"]);
});
