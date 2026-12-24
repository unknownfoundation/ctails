import { readTableProofSource as readOwnedSource } from "../../../../../support/cloudforest/read-table-page-source.mjs";
import { gap as desktopLayoutGap } from "../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import { startPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { tableSceneFor } from "../../../../../fixtures/cloudforest/scene-fixture.mjs";
import { startBoardGame } from "../../../../../fixtures/cloudforest/board-game-position.mjs";
import { flashGame as flash } from "../../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	tableLayout,
	tableLayout as config,
} from "../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { findLayoutProblems } from "../../../../../../src/cloudforest/features/table/engine/layout/table-judge.mjs";
import { calculateDeckArrowBox as deckArrowBox } from "../../../../../../src/cloudforest/features/table/engine/layout/table-heap.mjs";
import { calculateTableLayout } from "../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import {
	parseHtml,
	listMarkupNodes,
} from "../../../../../../src/shared/build/html.mjs";

const MOSS_SHADE_PATTERN = /moss-shade/;
const TRANSLATE_PATTERN = /translate\((\d+) /;

startPageInputs();

describe("The slots on the playing table", () => {
	it("lays a new Flash board in slot order and leaves the deal alone between picks", () => {
		const t = startBoardGame(flash, { seats: 1 }).table;
		const ids = t.zones.laid;
		assert.deepEqual(
			tableSceneFor(t, [], [{ type: "boardLaid", ids }]).moves.map(
				(m) => m.card,
			),
			ids,
		);
		assert.deepEqual(tableSceneFor(t, [], [{ type: "turnOpened" }]).moves, []);
		assert.deepEqual(tableSceneFor(t, [], []).moves, []);
	});
});

{
	startPageInputs();

	const read = readOwnedSource;

	const games = ["last-card", "collect", "ladder", "flash"];

	it("the wide table uses the same hedgehog and mushroom places across every game and seat count", () => {
		const box = { width: 1440, height: 850 };
		const scenes = games.flatMap((game) =>
			[2, 3, 4].map((seatCount) => {
				const counts = Array(seatCount).fill(6);
				const { hedgehog, mushroom } = calculateTableLayout(tableLayout, {
					game,
					seatCount,
					box,
					turn: 0,
					counts,
					boardPlaces: 20,
				}).creatures;
				return { hedgehog, mushroom };
			}),
		);
		assert.ok(scenes.every(({ hedgehog, mushroom }) => hedgehog && mushroom));
		assert.deepEqual(
			scenes,
			scenes.map(() => scenes[0]),
		);
		assert.doesNotMatch(read("assets/drawings/stump.svg"), MOSS_SHADE_PATTERN);
	});

	it("one moss cloud stands at the stump’s top-left and one, the front one, at the right", () => {
		const moss = [
			...listMarkupNodes(parseHtml(read("assets/drawings/stump.svg"))),
		].find((node) => node.attributes?.class === "moss");
		const clouds = [...listMarkupNodes(moss)].filter(
			(node) => node.name === "use",
		);
		const x = clouds.map((cloud) =>
			Number(TRANSLATE_PATTERN.exec(cloud.attributes.transform)[1]),
		);
		assert.equal(x.filter((left) => left < 600).length, 1);
		assert.deepEqual(
			clouds
				.filter((_cloud, index) => x[index] > 600)
				.map((cloud) => cloud.attributes.class),
			["moss-front"],
		);
	});
}

{
	const gap = desktopLayoutGap;

	const arrowTables = [
		{
			width: 360,
			height: 780,
			deck: [57.75, 276.09375, 48, 67.1875],
			title: [16, 65, 85.5625, 76.6875],
			tools: [196, 79.34375, 148, 48],
			owl: [300, 145.6875, 44, 44],
			speech: [64.609375, 143.6875, 227.390625, 48],
			plates: [
				[16, 710.4375, 328, 52],
				[16, 359.28125, 328, 48.78125],
				[16, 573.65625, 328, 52],
				[16, 633.65625, 328, 68.78125],
			],
			least: 40.4,
		},
		{
			width: 768,
			height: 900,
			deck: [261.75, 303.59375, 48, 67.1875],
			title: [24, 53, 330.046875, 88.1875],
			tools: [374.484375, 73.09375, 369.515625, 48],
			owl: [672, 145.1875, 72, 72],
			speech: [436.609375, 157.1875, 227.390625, 48],
			plates: [
				[24, 386.78125, 720, 54.390625],
				[24, 449.171875, 720, 48.78125],
				[24, 619.453125, 720, 54.390625],
				[24, 681.84375, 720, 54.390625],
			],
			least: 99.2,
		},
		{
			width: 1024,
			height: 768,
			deck: [373.390625, 392, 79.296875, 111.015625],
			title: [24, 69, 165.859375, 93.390625],
			tools: [816, 61, 184, 48],
			owl: [928, 133, 72, 72],
			speech: [692.609375, 145, 227.390625, 48],
			plates: [
				[147.09375, 659.59375, 184, 72.171875],
				[77.59375, 315.640625, 216, 72.171875],
				[216, 110.1875, 184, 72.171875],
				[730.390625, 315.640625, 216, 72.171875],
			],
			least: 107.4,
		},
		{
			width: 1440,
			height: 847,
			deck: [525.5, 410.890625, 111.5, 156.09375],
			title: [24, 69, 184.046875, 133.390625],
			tools: [1046.484375, 61, 369.515625, 48],
			owl: [1304, 133, 72, 72],
			speech: [1068.609375, 145, 227.390625, 48],
			plates: [
				[208.796875, 735, 265, 72.171875],
				[117.796875, 329.328125, 236, 72.171875],
				[300.09375, 117.6875, 265, 72.171875],
				[1086.1875, 329.328125, 236, 72.171875],
			],
			least: 177.1,
		},
	];

	const measuredRect = ([x, y, width, height]) => ({ x, y, width, height });

	it("judges the full arrow travel against each neighbour on the table", () => {
		const scene = calculateTableLayout(config, {
			game: "last-card",
			box: { width: 1440, height: 847 },
			seatCount: 4,
			turn: 0,
			counts: [1, 6, 6, 6],
		});
		const arrow = scene.centre.arrow;
		assert.ok(arrow, "the take arrow occupies a box in the layout");
		assert.equal(arrow.width, 24);
		assert.equal(arrow.height, 28);
		assert.equal(
			arrow.x + arrow.width / 2,
			scene.centre.deck.x + scene.centre.deck.width / 2,
		);
		assert.equal(scene.centre.deck.y - (arrow.y + arrow.height), 16);
		assert.deepEqual(scene.problems, []);
		for (const [name, box] of [
			...Object.entries(scene.head),
			["owl", scene.creatures.owl],
			["speech", scene.speech],
			...scene.seats.map((seat) => [`plate ${seat.index}`, seat.plate]),
		]) {
			const collision = {
				...scene.centre,
				arrow: { ...arrow, x: box.x, y: box.y + box.height + config.air - 1 },
			};
			assert.ok(
				findLayoutProblems(config, { ...scene, centre: collision }).some(
					(issue) => issue.includes("arrow") && issue.includes(name),
				),
				name,
			);
		}
	});

	for (const {
		width,
		height,
		deck,
		title,
		tools,
		owl,
		speech,
		plates,
		least,
	} of arrowTables) {
		it(
			"reserves the entire take arrow above the deck at " +
				width +
				"×" +
				height,
			() => {
				const stack = measuredRect(deck),
					arrow = deckArrowBox(config, stack);
				const furniture = {
					title,
					tools,
					owl,
					speech,
					...Object.fromEntries(
						plates.map((plate, index) => [`plate ${index}`, plate]),
					),
				};
				const gaps = [];
				for (const [name, dimensions] of Object.entries(furniture)) {
					const neighbour = measuredRect(dimensions);
					const measured = gap(arrow, neighbour);
					assert.ok(measured >= config.air, `${name} gap ${measured}`);
					gaps.push(measured);
					// The top of the moving drawing reaches 44 px above the deck. Move only this
					// neighbour so its lower edge is on the clearance boundary, then one pixel inside it.
					const edge = {
						...neighbour,
						x: stack.x + stack.width / 2 - neighbour.width / 2,
						y: stack.y - 44 - 16 - neighbour.height,
					};
					const boundary = gap(arrow, edge),
						intrusion = gap(arrow, { ...edge, y: edge.y + 1 });
					assert.equal(boundary, 16, name);
					assert.equal(intrusion, 15, name);
					assert.ok(
						boundary >= config.air && intrusion < config.air,
						`${name} clearance boundary`,
					);
				}
				assert.equal(Number(Math.min(...gaps).toFixed(1)), least);
			},
		);
	}
}
