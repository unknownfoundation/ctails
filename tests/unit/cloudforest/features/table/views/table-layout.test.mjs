// makes the hand keyboard reachable only while it scrolls.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import {
	paintCentrePlacement,
	paintCritterPlacement,
	paintHandScroll,
	paintSeatPlacement,
} from "../../../../../../src/cloudforest/features/table/views/table-layout.mjs";

it("makes the hand keyboard reachable only while it scrolls", () => {
	const marks = [];
	const hand = { toggleAttribute: (...args) => marks.push(args) };
	paintHandScroll(hand, true);
	assert.equal(hand.tabIndex, 0);
	paintHandScroll(hand, false);
	assert.equal(hand.tabIndex, -1);
	assert.deepEqual(marks, [
		["data-hand-scroll", true],
		["data-hand-scroll", false],
	]);
});

const FOREST_SOURCE = new URL(
	"../../../../../../src/cloudforest/",
	import.meta.url,
).pathname;

const STYLE_FILE = /\.(css|tokens\.mjs)$/;

const listStylesheets = (folder) =>
	readdirSync(folder).flatMap((name) => {
		const path = join(folder, name);
		if (statSync(path).isDirectory()) return listStylesheets(path);
		return STYLE_FILE.test(name) ? [path] : [];
	});

const stylesheetText = listStylesheets(FOREST_SOURCE)
	.map((path) => readFileSync(path, "utf8"))
	.join("\n");

const readsProperty = (name) =>
	new RegExp(`var\\(${name}[,)]`).test(stylesheetText);

const recordingElement = () => {
	const written = [];
	return {
		written,
		style: { setProperty: (name) => written.push(name) },
		dataset: {},
		toggleAttribute: () => undefined,
		closest: () => null,
	};
};

const rectangle = { x: 1, y: 2, width: 3, height: 4 };

it("writes the row width, label height, board width and critter width that the stylesheets read", () => {
	const seat = recordingElement();
	paintSeatPlacement(
		seat,
		{
			at: "left",
			plate: rectangle,
			row: {
				x: 1,
				y: 2,
				width: 3,
				cardWidth: 4,
				step: 5,
				exposedWidth: 6,
				isScrolling: false,
			},
		},
		() => recordingElement(),
	);
	const centre = recordingElement();
	paintCentrePlacement(
		{ table: recordingElement(), findElement: () => centre },
		{
			centre: { deck: rectangle, lantern: rectangle, pile: rectangle },
			board: { ...rectangle, gap: 5, columns: 3 },
			labelHeight: 7,
		},
	);
	const critter = recordingElement();
	paintCritterPlacement(recordingElement(), () => critter, {
		owl: rectangle,
		hedgehog: rectangle,
		mushroom: rectangle,
	});
	for (const [element, name] of [
		[seat, "--row-width"],
		[centre, "--label-height"],
		[centre, "--board-width"],
		[centre, "--board-height"],
		[critter, "--critter-width"],
	]) {
		assert.ok(element.written.includes(name), `${name} is written`);
		assert.ok(readsProperty(name), `${name} is read by a stylesheet`);
	}
});
