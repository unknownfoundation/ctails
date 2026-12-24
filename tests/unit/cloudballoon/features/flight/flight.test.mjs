import assert from "node:assert/strict";
import { it } from "node:test";
import { bindFlight } from "../../../../../src/cloudballoon/features/flight/flight.mjs";
import { supplyQuizDocument } from "../../../../fixtures/cloudballoon/browser-values.mjs";

it("connects the sky pointer and masthead press", (test) => {
	const events = [];
	const element = (name) => ({
		addEventListener(type) {
			events.push([name, type]);
		},
	});
	const world = {
		...element("world"),
		classList: { add: (name) => events.push(["world", name]) },
	};
	const logo = { ...element("logo"), closest: () => element("logo drawing") };
	const document = supplyQuizDocument(test, {
		nodes: {
			".world": world,
			".masthead-large .masthead-aerostat": logo,
			".flyer .aerostat": element("aerostat"),
			".sun": element("sun"),
		},
		globals: { requestAnimationFrame: () => undefined },
	});
	document.addEventListener = element("document").addEventListener;
	bindFlight({
		shouldPartClouds: false,
		resolveReportFlightScreen: () => "ordinary",
	});
	assert.deepEqual(events, [
		["logo", "animationend"],
		["logo drawing", "click"],
		["aerostat", "transitionend"],
		["world", "pointermove"],
		["world", "pointerleave"],
		["document", "click"],
	]);
});
