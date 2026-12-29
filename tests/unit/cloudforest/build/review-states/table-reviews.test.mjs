// Addressed reviews carry the same playable position and verdict the page restores.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { gunzipSync } from "node:zlib";
import { resolveSourceUrl } from "../../../../../scripts/shared/testing/roots.mjs";
import {
	forest,
	ruleBook,
} from "../../../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { flashGame as flash } from "../../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { buildFlashReviewPosition as flashReview } from "../../../../../src/cloudforest/build/review-states/flash-review.mjs";
import { buildReviewPosition as reviewPosition } from "../../../../../src/cloudforest/build/review-states/review-position.mjs";
import { buildReviewTables } from "../../../../../src/cloudforest/build/review-states/table-reviews.mjs";
import { readPageRegistry } from "../../../../../src/shared/build/read-page-registry.mjs";

import { PAGE_CONFIG } from "../../../../../src/cloudforest/build/config.mjs";
import { findPreparedTable } from "../../../../../src/cloudforest/features/table/managers/prepared-table.mjs";

import { readForestParameterNames } from "../../../../../src/cloudforest/build/content/page-addresses.mjs";

readPageInputs();

it("omits prepared tables from the published manifest", () => {
	assert.deepEqual(
		PAGE_CONFIG.parts.files.filter(({ name }) => name.startsWith("review-")),
		[],
	);
});

const UNPREPARED_TABLE = /No prepared table.*king-answered/;
it("reports an unprepared table even when its individual parameters are known", () => {
	const address = new URLSearchParams(
		"screen=table&game=flash&state=king-answered",
	);
	assert.throws(
		() =>
			findPreparedTable({ positions: {} }, address, readForestParameterNames()),
		UNPREPARED_TABLE,
	);
});

const registry = resolveSourceUrl("src/cloudforest/page-registry.mjs");

const groups = buildReviewTables(readPageRegistry(registry).states);

it("restores the requested seats and deck at any award or shuffle frame", () => {
	const group = JSON.parse(
		gunzipSync(Buffer.from(groups["review-last-card"], "base64")),
	);
	for (const [view, presentation] of [
		["screen=end&game=last-card&seats=3", "awards=given"],
		["screen=table&game=last-card&state=deck-shuffled", "shuffle-time=160"],
	]) {
		const request = new URLSearchParams(view);
		const names = readForestParameterNames();
		const table = findPreparedTable(group, request, names);
		const sample = new URLSearchParams(`${view}&${presentation}`);
		assert.deepEqual(findPreparedTable(group, sample, names), table);
		assert.equal(sample.toString(), `${view}&${presentation}`);
	}
});

const position = (game, address) => {
	const { positions, fields } = JSON.parse(
		gunzipSync(Buffer.from(groups[`review-${game}`], "base64")),
	);
	const parameters = new URLSearchParams(address);
	parameters.sort();
	const queryKey = parameters.toString();
	assert.ok(Object.hasOwn(positions, queryKey), address);
	return Object.fromEntries(
		Object.entries(positions[queryKey]).map(([key, index]) => [
			key,
			fields[key][index],
		]),
	);
};

it("the short solo end addresses build a one-seat Ladder and Flash podium", () => {
	const flashReport = position("flash", "game=flash&screen=end&seats=1").report;
	const ladderReport = position(
		"ladder",
		"game=ladder&screen=end&seats=1",
	).report;
	for (const report of [ladderReport, flashReport]) {
		assert.deepEqual(
			report.places.map(({ seat, place }) => [seat, place]),
			[["1", 1]],
		);
		assert.ok(report.places[0].keys[0] > 0);
		assert.ok(report.places[0].rightAnswers > 0);
	}
	assert.equal(ladderReport.reason, "top");
	assert.equal(flashReport.reason, "board-empty");
});

it("the longest-clue review opens a card whose clue is as long as any in the current deck", () => {
	const { question } = position(
		"last-card",
		"screen=table&game=last-card&state=question&example=long-clue",
	);
	const lengths = Object.values(forest.pages).map(
		(page) => [...(page.prompt.clue ?? "")].length,
	);
	assert.equal(
		[...forest.pages[question.id].prompt.clue].length,
		Math.max(...lengths),
		question.id,
	);
});

it("the explanation review shows the longest explanation in the current deck", () => {
	const { question } = position(
		"last-card",
		"screen=table&game=last-card&state=wrong&example=longest-explanation",
	);
	const longest = Math.max(
		...Object.values(forest.pages).map(
			(page) => [...(page.explanation ?? "")].length,
		),
	);
	assert.equal([...forest.pages[question.id].explanation].length, longest);
});

it("opens ordinary Flash reviews on the fixed board and restores the requested seats and cover", () => {
	for (const [ids, places] of [
		[["1", "3"], 20],
		[["1", "2", "3"], 30],
		[["1", "2", "3", "4"], 20],
	]) {
		const params = new URLSearchParams({ seats: String(ids.length) });
		const review = reviewPosition(flash, params, {});
		const table = review.table;
		assert.deepEqual(
			table.seats.map((seat) => seat.id),
			ids,
		);
		assert.equal(table.zones.laid.length, places);
		assert.equal(table.way, ruleBook.games.flash.ways[0]);
		assert.equal(table.runningSince, 0);
		assert.equal(table.v, 20);
		assert.deepEqual(
			table.zones.laid,
			reviewPosition(flash, params, { seed: 0 }).table.zones.laid,
		);
		assert.deepEqual(review.cover("pressed").covers, ["pause"]);
		assert.equal(review.table.activeMs, 0);
	}
});

it("projects a Flash question with the longest clue among matching opening faces", () => {
	const q = position(
		"flash",
		"screen=table&game=flash&state=question",
	).question;
	assert.ok(q?.id, "the registered question projects an open question");
	const opening = flashReview(new URLSearchParams("state=your-turn"));
	const records = new Map(forest.cards.map((card) => [card.id, card]));
	const offered = new Map();
	for (const id of opening.flash.questions) {
		const { area, band, kind } = records.get(id);
		const group = JSON.stringify([area, band, kind]);
		if (!offered.has(group)) offered.set(group, id);
	}
	const lengths = [...offered.values()].map(
		(id) => forest.pages[id].prompt.clue?.length ?? 0,
	);
	assert.ok(
		Math.max(...lengths) > lengths[0],
		"the first face is a shorter legal candidate",
	);
	assert.equal(forest.pages[q.id].prompt.clue.length, Math.max(...lengths));
});

it("orders a one-character clue ahead of a missing clue", () => {
	const withClue = "aws-config/definition-10#name-to-job";
	const pages = Object.fromEntries(
		forest.cards.map(({ id }) => [id, { prompt: {} }]),
	);
	pages[withClue] = { prompt: { clue: "A" } };
	const original = forest.pages;
	forest.pages = pages;
	try {
		const table = flashReview(new URLSearchParams("state=question"));
		assert.equal(table.question?.id, withClue);
	} finally {
		forest.pages = original;
	}
});

it("projects the requested Flash cover, the second board and the final report", () => {
	const open = (query) => flashReview(new URLSearchParams(query));
	const covered = open("state=question&pause=tab-returned");
	assert.deepEqual(covered.covers, ["pause"]);
	assert.ok(covered.question?.id);
	const boardTwo = open("state=second-board&seats=4");
	assert.equal(boardTwo.completedTurns, 20);
	assert.deepEqual(
		boardTwo.zones.laid,
		Array.from({ length: 20 }, (_, i) => `flash-1-${i}`),
	);
	const end = open("screen=end&seats=4");
	assert.equal(end.report.reason, "board-empty");
	assert.equal(end.report.completedTurns, 40);
});

it("projects an expired Flash answer without picks or a remaining clock", () => {
	const table = flashReview(new URLSearchParams("state=time-up"));
	assert.equal(table.results.at(-1)?.outcome, "late");
	assert.deepEqual(table.question.picks, []);
	assert.equal(table.answerLeftMs, null);
});

it("the spoken Last card answer waits for a mark and ends with a report", () => {
	const { question } = position(
		"last-card",
		"screen=table&game=last-card&state=answer-shown&answers=aloud",
	);
	assert.equal(question.revealed, true);
	assert.equal(question.judged, false);
	for (const name of ["last-card"]) {
		const t = position(name, `?screen=end&game=${name}`);
		assert.equal(t.game, name);
		assert.equal(t.report.places.length, t.seats.length);
	}
});

describe("Seats in both review builders", () => {
	const expectedAnimals = ["raccoon", "badger", "bear", "frog"];
	for (const ids of [
		["1"],
		["1", "3"],
		["1", "2", "3"],
		["1", "2", "3", "4"],
	]) {
		it(
			ids.length +
				" occupied seats keep their physical IDs, slots and portraits",
			() => {
				const params = new URLSearchParams({ seats: String(ids.length) });
				const address = `game=last-card&screen=table&seats=${ids.length}&state=your-turn`;
				const { "review-last-card": packed } =
					ids.length === 1
						? {}
						: buildReviewTables([
								{ page: "cloudforest/index.html", state: address },
							]);
				const { positions, fields } = packed
					? JSON.parse(gunzipSync(Buffer.from(packed, "base64")))
					: {};
				const lastCardSeats =
					ids.length === 1 ? null : fields.seats[positions[address].seats];
				const flashSeats = reviewPosition(flash, params, {}).table.seats;
				const expected = ids.map((id, slot) => ({
					id,
					slots: [slot],
					animals: [expectedAnimals[slot]],
				}));
				if (ids.length > 1) assert.deepEqual(lastCardSeats, expected);
				assert.deepEqual(flashSeats, expected);
			},
		);
	}
});

it("excludes rules-page addresses and Setup steps from review packs", () => {
	assert.deepEqual(
		buildReviewTables([
			{
				state: "screen=table&game=ladder&state=your-turn",
				page: "cloudforest/rules-ladder.html",
			},
			{
				state: "screen=setup&step=players&game=flash",
				page: "cloudforest/index.html",
			},
		]),
		{},
	);
});

it("restores every slept question with a pause cover", () => {
	for (const game of ["last-card", "collect", "ladder", "flash"]) {
		const key = `screen=table&game=${game}&state=question&pause=device-slept`;
		assert.deepEqual(position(game, key).covers, ["pause"]);
	}
});
