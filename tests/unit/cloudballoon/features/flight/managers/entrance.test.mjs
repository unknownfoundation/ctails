import assert from "node:assert/strict";
import { it } from "node:test";
import {
	isDesktopEntranceVisible,
	readDesktopEntranceCloud,
	readPhoneEntranceCloud,
} from "../../../../../../src/cloudballoon/features/flight/flight.mjs";
import { bindQuizEntrance } from "../../../../../../src/cloudballoon/features/flight/managers/entrance.mjs";
import { readEntranceCloud } from "../../../../../../src/cloudballoon/features/layout/layout.mjs";
import { supplyQuizDocument } from "../../../../../fixtures/cloudballoon/browser-values.mjs";

it("settles on the second animation frame even when an entrance must stay quiet", (test) => {
	const frames = [];
	const classes = [];
	const world = { classList: { add: (name) => classes.push(name) } };
	supplyQuizDocument(test, {
		nodes: { ".world": world },
		globals: { requestAnimationFrame: (fn) => frames.push(fn) },
	});
	bindQuizEntrance({ shouldPartClouds: false });
	assert.deepEqual(classes, []);
	frames.shift()();
	assert.deepEqual(classes, []);
	frames.shift()();
	assert.deepEqual(classes, ["settled"]);
});

it("shows the arrived sky directly under reduced motion", (test) => {
	const frames = [];
	const classes = new Set();
	const world = {
		classList: {
			add: (...names) => {
				for (const name of names) classes.add(name);
			},
			remove: (...names) => {
				for (const name of names) classes.delete(name);
			},
		},
		getBoundingClientRect: () => undefined,
	};
	const document = supplyQuizDocument(test, {
		nodes: { ".world": world },
		motionPreference: "reduce",
		globals: { requestAnimationFrame: (fn) => frames.push(fn) },
	});
	document.readyState = "complete";
	const readFixtureCloud = () => ({ addEventListener: () => undefined });
	bindQuizEntrance({ shouldPartClouds: true, readLastCloud: readFixtureCloud });
	assert.equal(classes.has("entering"), false);
	assert.equal(classes.has("sun-right"), true);
});

for (const { display, lastCloud } of [
	{ display: "none", lastCloud: ".parting-cloud-right" },
	{ display: "block", lastCloud: ".desktop-parting-cloud-tall" },
]) {
	it(`parts the clouds and lights the rays when ${lastCloud} finishes`, (test) => {
		const frames = [];
		const classes = new Set();
		const endings = [];
		const world = {
			classList: {
				add(...names) {
					for (const name of names) classes.add(name);
				},
				remove(...names) {
					for (const name of names) classes.delete(name);
				},
			},
			getBoundingClientRect: () => undefined,
		};
		const cloud = (targetSelector) => ({
			addEventListener(eventType, eventListener, listenerOptions) {
				endings.push({
					selector: targetSelector,
					type: eventType,
					listener: eventListener,
					options: listenerOptions,
				});
			},
		});
		const document = supplyQuizDocument(test, {
			nodes: {
				".world": world,
				".parting-desktop": {},
				".parting-cloud-right": cloud(".parting-cloud-right"),
				".desktop-parting-cloud-tall": cloud(".desktop-parting-cloud-tall"),
			},
			css: { display },
			globals: { requestAnimationFrame: (frame) => frames.push(frame) },
		});
		document.readyState = "complete";

		bindQuizEntrance({
			shouldPartClouds: true,
			readLastCloud: () =>
				readEntranceCloud({
					isDesktopEntranceVisible,
					readDesktopEntranceCloud,
					readPhoneEntranceCloud,
				}),
		});
		assert.ok(classes.has("entering"));
		assert.equal(classes.has("parted"), false);
		for (const frame of frames.splice(0)) frame();
		assert.ok(classes.has("parted"));
		assert.equal(endings.length, 1);
		const { selector, type, listener, options } = endings[0];
		assert.equal(selector, lastCloud);
		assert.equal(type, "animationend");
		assert.deepEqual(options, { once: true });
		listener();
		assert.equal(classes.has("entering"), false);
		assert.equal(classes.has("parted"), false);
		assert.ok(classes.has("sun-right"));
	});
}
