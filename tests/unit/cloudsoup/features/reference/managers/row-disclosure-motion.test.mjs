import assert from "node:assert/strict";
import { it } from "node:test";
import { buildReadingControls } from "../../../../../../src/cloudsoup/features/reference/adapters/reading-layout.mjs";
import {
	startFollowingRowsMotion,
	measureFollowingRows,
} from "../../../../../../src/cloudsoup/features/reference/managers/row-disclosure-motion.mjs";

it("remeasures after setting the row shift and clears it when the transition starts", () => {
	const writes = [];
	let end;
	const row = {
		style: {
			setProperty: (name, value) => writes.push([name, value]),
			removeProperty: (name) => writes.push(["remove", name]),
		},
		classList: {
			add: (name) => writes.push(["add", name]),
			remove: (name) => writes.push(["remove", name]),
		},
		addEventListener: (_event, callback) => {
			end = callback;
		},
		removeEventListener: () => writes.push("released"),
	};
	const positions = [35, 50, 50];
	const layout = {
		...buildReadingControls({ layout: {} }, {}),
		isMotionReduced: () => false,
		listFollowingRows: () => [row],
		readBounds: () => {
			const top = positions.shift();
			writes.push(["measure", top]);
			return { top };
		},
	};
	const before = measureFollowingRows(layout, {}, true);
	startFollowingRowsMotion(layout, before);
	assert.deepEqual(writes, [
		["measure", 35],
		["measure", 50],
		["remove", "row-shifting"],
		["add", "row-shift-start"],
		["--row-shift", "-15px"],
		["measure", 50],
		["add", "row-shifting"],
		["remove", "row-shift-start"],
		["remove", "--row-shift"],
	]);
	end();
	assert.deepEqual(writes.slice(-2), [["remove", "row-shifting"], "released"]);
});

it("reduced motion leaves following rows at their new positions without measuring or shifting", () => {
	const layout = {
		isMotionReduced: () => true,
		listFollowingRows: () => [{ getBoundingClientRect: () => ({ top: 20 }) }],
		readBounds: () => ({ top: 20 }),
	};
	assert.deepEqual(measureFollowingRows(layout, {}, true), []);
});
