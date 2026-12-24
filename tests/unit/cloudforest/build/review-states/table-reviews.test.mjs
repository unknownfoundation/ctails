// Addressed reviews carry the same playable position and verdict the page restores.
import { readPageRegistry } from "../../../../../src/shared/build/read-page-registry.mjs";
import { startPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { resolveSourceUrl } from "../../../../../scripts/shared/testing/roots.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { gunzipSync } from "node:zlib";
import { existsSync } from "node:fs";
import { buildReviewTables } from "../../../../../src/cloudforest/build/review-states/table-reviews.mjs";
import { buildReviewPosition as reviewPosition } from "../../../../../src/cloudforest/build/review-states/review-position.mjs";
import { flashGame as flash } from "../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { buildFlashReviewPosition as flashReview } from "../../../../../src/cloudforest/build/review-states/flash-review.mjs";
import { buildBoardReviewParts } from "../../../../../src/cloudforest/build/review-states/board-review-parts.mjs";
import {
	forest,
	ruleBook,
} from "../../../../../src/cloudforest/build/content/page-data.mjs";

startPageInputs();

describe("Table reviews on the generated deck", () => {
	const registry = resolveSourceUrl("src/cloudforest/page-registry.mjs");
	const groups = buildReviewTables(readPageRegistry(registry).states);
	function position(game, address) {
		const { positions, fields } = JSON.parse(
			gunzipSync(Buffer.from(groups["review-" + game], "base64")),
		);
		assert.ok(Object.hasOwn(positions, address), address);
		return Object.fromEntries(
			Object.entries(positions[address]).map(([key, index]) => [
				key,
				fields[key][index],
			]),
		);
	}

	it("the short solo end addresses build a one-seat Ladder and Flash podium", () => {
		const rows = readPageRegistry(registry).states;
		const { "review-flash": flashPart } = buildBoardReviewParts(
			rows.filter(({ state }) => state === "?screen=end&game=flash&seats=1"),
		);
		const flashKey = "game=flash&screen=end&seats=1";
		assert.ok(Object.hasOwn(flashPart.positions, flashKey), flashKey);
		const flashReport =
			flashPart.fields.report[flashPart.positions[flashKey].report];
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

	it("B.01 the Ladder turn recipe and its driver live with the build", () => {
		const build = new URL(
			"../../../../../src/cloudforest/build/review-states/",
			import.meta.url,
		);
		assert.equal(
			existsSync(resolveSourceUrl(new URL("ladder-review.mjs", build))),
			true,
		);
		assert.equal(
			existsSync(resolveSourceUrl(new URL("review-position.mjs", build))),
			true,
		);
	});

	it("the longest-clue review opens a card whose clue is as long as any in the current deck", () => {
		const { question } = position("last-card", "?state=played&face=clue");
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
		const { question } = position("last-card", "?state=wrong&face=explanation");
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
			const review = reviewPosition(flash, params);
			const table = review.table;
			assert.deepEqual(
				table.seats.map((seat) => seat.id),
				ids,
			);
			assert.equal(table.zones.laid.length, places);
			assert.equal(table.way, ruleBook.games.flash.ways[0]);
			assert.equal(table.runningSince, 0);
			assert.equal(table.v, 18);
			assert.deepEqual(
				table.zones.laid,
				reviewPosition(flash, params, { seed: 0 }).table.zones.laid,
			);
			assert.deepEqual(review.cover("paused").covers, ["pause"]);
			assert.equal(review.table.activeMs, 0);
		}
	});

	it("RV.03 projects a Flash question with the longest clue among matching opening faces", () => {
		const page = "cloudforest/index.html";
		const {
			"review-flash": { positions, fields },
		} = buildBoardReviewParts([{ page, state: "?game=flash&state=question" }]);
		const row = positions["game=flash&state=question"];
		const q = fields.question[row.question];
		assert.ok(q?.id, "the registered question projects an open question");
		const opening = flashReview(new URLSearchParams("state=pick"));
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

	it("RV.03 orders a one-character clue ahead of a missing clue", () => {
		const withClue = "aws-config/definition-10#name-to-job";
		const pages = Object.fromEntries(
			forest.cards.map(({ id }) => [id, { prompt: {} }]),
		);
		pages[withClue] = { prompt: { clue: "A" } };
		const table = flashReview(new URLSearchParams("state=question"), { pages });
		assert.equal(table.question?.id, withClue);
	});

	it("RV.03 projects the requested Flash cover, the second board and the final report", () => {
		const open = (query) => flashReview(new URLSearchParams(query));
		const covered = open("state=back");
		assert.deepEqual(covered.covers, ["pause"]);
		assert.ok(covered.question?.id);
		const boardTwo = open("state=board-two&seats=4");
		assert.equal(boardTwo.completedTurns, 20);
		assert.deepEqual(
			boardTwo.zones.laid,
			Array.from({ length: 20 }, (_, i) => "flash-1-" + i),
		);
		const end = open("screen=end&seats=4");
		assert.equal(end.report.reason, "board-empty");
		assert.equal(end.report.completedTurns, 40);
	});

	it("RV.03 projects an expired Flash answer without picks or a remaining clock", () => {
		const table = flashReview(new URLSearchParams("state=late"));
		assert.equal(table.results.at(-1)?.outcome, "late");
		assert.deepEqual(table.question.picks, []);
		assert.equal(table.answerLeftMs, null);
	});

	it("the spoken Last card answer waits for a mark and ends with a report", () => {
		const { question } = position("last-card", "?state=shown&answers=aloud");
		assert.equal(question.revealed, true);
		assert.equal(question.judged, false);
		for (const name of ["last-card"]) {
			const t = position(
				name,
				name === "last-card" ? "?screen=end" : "?game=" + name + "&screen=end",
			);
			assert.equal(t.game, name);
			assert.equal(t.report.places.length, t.seats.length);
		}
	});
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
			"AF.09 " +
				ids.length +
				" occupied seats keep their physical IDs, slots and portraits",
			() => {
				const params = new URLSearchParams({ seats: String(ids.length) });
				const address = "?" + params;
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
				const flashSeats = reviewPosition(flash, params).table.seats;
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
