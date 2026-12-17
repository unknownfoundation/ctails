// The table model and feature boundaries exercise the owners’ second round without a browser.
import { initializePageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import { runForestModules } from "./module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../src/cloudforest/features/table/managers/table-motion.mjs";
import "../../../src/cloudforest/features/table/managers/owl-prompt.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { renderRulesSheet as shortSheet } from "../../../src/cloudforest/features/rules/views/rules.mjs";
import { layoutTable } from "../../../src/cloudforest/features/table/managers/table-layout.mjs";

import { TABLE_LAYOUT as layout } from "../../../src/cloudforest/pages/page-settings.mjs";

initializePageInputs();
const forest = new URL("../../../src/cloudforest/", import.meta.url);
const read = (path) =>
	readFileSync(resolveSourceUrl(new URL(path, forest)), "utf8");
const gamesWithHands = ["last-card", "ladder", "collect"];
const desktopTable = { width: 1440, height: 848 };
const usualHand = 6;
const drawsFromDeck = "take";
const playsFromHand = "play";
const sampleDuration = 800;

it("OX.12 removes the grove cloud and keeps its trees and the hedgehog’s cloud", () => {
	const grove = read("assets/drawings/grove-left.svg");
	assert.doesNotMatch(grove, /href="#fc"/);
	assert.match(grove, /pine-back.*pine-gold.*pine-green/s);
	assert.match(
		read("features/table/views/creatures.mjs"),
		/class="hog-cloud"[^>]*><use href="#fc"/,
	);
});

it("the Last card rules show the suit to follow in the joker's corner, under its star, as a card shows its rank and suit", () => {
	const sheet = shortSheet("last-card");
	assert.match(
		sheet,
		/Follow the top card's suit, or the suit marked in its corner\./,
	);
	const joker =
		/<span class="card last-card-face"[^>]*data-kind="joker".*?<\/span><\/span>/s.exec(
			sheet,
		)?.[0] ?? "";
	assert.match(
		joker,
		/<span class="corner"><b class="rk"[^>]*>★<\/b><svg class="sign" data-suit="cone"/,
	);
	assert.doesNotMatch(joker, /follow-mark/);
});

it("keeps the spotlight on the seat in turn when its hand is empty, where its first card would lie", () => {
	for (const game of gamesWithHands)
		for (const seatCount of [2, 3, 4])
			for (let turn = 0; turn < seatCount; turn++) {
				const counts = Array(seatCount).fill(usualHand);
				counts[turn] = 0;
				const table = layoutTable(layout, {
					game,
					seatCount,
					box: desktopTable,
					turn,
					counts,
				});
				const seat = table.seats[turn];
				assert.ok(table.turnLight, [game, seatCount, turn].join(" "));
				const [start, end] = seat.lane;
				assert.ok(
					table.turnLight.x >= start && table.turnLight.x <= end,
					[game, seatCount, turn, "across"].join(" "),
				);
				const others = table.seats.filter(
					(other, index) => index !== turn && other.row,
				);
				assert.ok(
					others.every(
						(other) =>
							Math.hypot(
								other.row.x + other.row.width / 2 - table.turnLight.x,
								other.row.y + other.row.height / 2 - table.turnLight.y,
							) >
							Math.hypot(
								seat.anchor.x - table.turnLight.x,
								seat.anchor.y - table.turnLight.y,
							),
					),
					[game, seatCount, turn, "nearest"].join(" "),
				);
			}
});

it("OX.17 gives every acting hand the same proportional spotlight in all hand games", () => {
	const handAndLight = [];
	for (const game of gamesWithHands)
		for (const seatCount of [2, 3, 4]) {
			const counts = Array(seatCount).fill(usualHand);
			for (let turn = 0; turn < seatCount; turn++) {
				const table = layoutTable(layout, {
					game,
					seatCount,
					box: desktopTable,
					turn,
					counts,
				});
				const { width, height } = table.seats[turn].row;
				handAndLight.push([
					table.turnLight.width / width,
					table.turnLight.height / height,
				]);
			}
		}
	assert.ok(
		handAndLight.every((pair) =>
			pair.every(
				(ratio, axis) =>
					Math.abs(ratio - handAndLight[0][axis]) < Number.EPSILON * usualHand,
			),
		),
		JSON.stringify(handAndLight),
	);
});

it("OX.19 automatic and pressed draws use the deal’s card duration", () => {
	const timing = runForestModules(
		["features/table/managers/table-motion.mjs"],
		"\nflightTiming",
		{ readMilliseconds: (token) => token, readToken: (token) => token },
	);
	for (const kind of ["deal", "take"])
		assert.equal(timing(kind).duration, "--dur-card-move");
});

it("OX.20 flight timing maps each flight kind to its own shared duration and easing", () => {
	const readTiming = runForestModules(
		["features/table/managers/table-motion.mjs"],
		"\nflightTiming",
		{
			readMilliseconds: (token) =>
				token === "--dur-card-move" ? sampleDuration : 0,
			readToken: (token) => token,
		},
	);
	assert.deepEqual(
		{ ...readTiming(drawsFromDeck) },
		{ duration: sampleDuration, easing: "--e-out" },
	);
	assert.equal(readTiming(playsFromHand).easing, "--e-out");
	assert.throws(() => readTiming("unknown"), /Unknown card flight/);
});

it("OX.21 keeps End game, Rules and Play on, in that order, in the one window below the family bar", () => {
	const template = read("features/table/views/pause.mjs");
	assert.match(
		template,
		/class="pause-actions".*tool.end.*tool.rules.*act.resume/s,
	);
	assert.match(
		read("features/table/views/pause.css"),
		/\.table\[data-pause-window\] > \.tools\s*\{\s*visibility:\s*hidden/,
	);
});

it("OX.23 a showing of the owl speech plays the branch sound once while enabled", () => {
	const heard = [];
	const speech = { getAnimations: () => [], animate: () => {} };
	const makeShow = (soundOn) =>
		runForestModules(
			["features/table/managers/owl-prompt.mjs"],
			"\nshowTableSpeech",
			{
				$: () => speech,
				table: {},
				readMilliseconds: () => sampleDuration,
				soundOn,
				play: (sound) => heard.push(sound),
			},
		);
	const withSound = makeShow(true);
	withSound();
	withSound();
	makeShow(false)();
	assert.deepEqual(heard, ["critter", "critter"]);
});

it("OX.24 hides the pointing-only Forest animals from the Tab order and accessibility tree", () => {
	const markup = read("features/table/views/creatures.mjs");
	const decorative = markup
		.split("\n")
		.filter((line) => line.includes('class="critter c-${CREATURE_'));
	assert.equal(
		decorative.filter((line) =>
			line.includes('tabindex="-1" aria-hidden="true"'),
		).length,
		2,
	);
	assert.match(markup, /class="critter c-owl"[^>]* type="button" aria-label/);
});

it("OX.11 declares the animated pointer targets on all four sites", () => {
	const sources = [
		["cloudsoup", "features/masthead/masthead-view.mjs"],
		["cloudballoon", "assets/drawings/aerostat.svg"],
		["cloudballoon", "assets/drawings/sun.svg"],
		["cloudballoon", "assets/drawings/masthead-logo.svg"],
		["cloudforest", "features/table/views/creatures.mjs"],
		["cloudsunset", "features/scene/views/sky.mjs"],
		["cloudsunset", "assets/drawings/heron.svg"],
		["cloudsunset", "assets/drawings/heron-asleep.svg"],
		["cloudsunset", "assets/drawings/masthead-logo.svg"],
	];
	for (const [app, path] of sources)
		assert.match(
			read("../" + app + "/" + path),
			/data-animated-press/,
			app + "/" + path,
		);
});
