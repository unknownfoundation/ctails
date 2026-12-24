import assert from "node:assert/strict";
import { it } from "node:test";
import {
	applyPhysicalCard,
	bindQuestionWindow,
} from "../../../../src/cloudforest/features/table/managers/question-window.mjs";
import { mountTableBoard } from "../../../fixtures/cloudforest/browser-stores-fixture.mjs";
import { setup } from "../../../fixtures/cloudforest/compose-pages-fixture.mjs";
import {
	hand,
	lastCardTable,
} from "../../../fixtures/cloudforest/sheet-table.mjs";

const cone = ["number", "cone"];

const printedEffects = [
	["jack", "#effect-skip", "Skip 1 seat"],
	["ace", "#effect-reverse", "Reverse play"],
];

for (const [seats, finishing, effects] of [
	[2, true, printedEffects],
	[3, true, printedEffects],
	[4, true, printedEffects],
	[3, false, printedEffects],
	[2, true, [["queen"]]],
]) {
	for (const [kind, sign, description] of effects) {
		const lastQueen = kind === "queen";
		let title;
		if (lastQueen)
			title = "the last queen of a finishing seat carries no extra-card effect";
		else
			title = finishing
				? `the ${kind} face shows the finishing-round effect at ${seats} seats`
				: `a lone ${kind} shows its printed effect outside the finishing round at three seats`;
		it(title, (test) => {
			const match = lastCardTable({ seats });
			const ids = match.arrange({
				hands: finishing
					? [
							[cone],
							lastQueen ? [[kind, "cone"]] : [[kind, "cone"], cone],
							...Array.from({ length: seats - 2 }, () => [cone, cone]),
						]
					: [[[kind, "cone"]], [cone, cone], [cone, cone]],
				stock: [cone, cone],
			});
			match.table.starter = ids[0];
			match.table.lastCard.playedSeats = [ids[0]];
			if (finishing) {
				match.press("play");
				match.judge("right");
				match.press("next");
			} else {
				assert.equal(match.table.finishingRound, null);
				assert.equal(hand(match.table, ids[0]).length, 1);
			}
			if (lastQueen) assert.ok(match.table.finishingRound);
			const id = hand(match.table, finishing ? ids[1] : ids[0])[0];
			const { page } = setup("", test);
			mountTableBoard(page);
			bindQuestionWindow({
				readTableScene: () => ({ captions: {} }),
				readSetupAreaName: () => null,
			});
			const container = page.createElement("div");
			for (const stage of finishing && !lastQueen
				? ["hand", "played"]
				: ["hand"]) {
				if (stage === "played") {
					match.press("play", { id });
					match.judge("right");
				}
				applyPhysicalCard({
					container,
					place: match.table.cardPlaces[id],
					tablePosition: match.table,
				});
				const face = container.querySelector(".last-card-face");
				assert.equal(face.getAttribute("data-kind"), kind);
				if (!finishing) {
					assert.deepEqual(
						{
							sign: face
								.querySelector(".effect-sign use")
								?.getAttribute("href"),
							description: face.getAttribute("aria-description"),
						},
						{ sign, description },
					);
				} else if (seats === 2 && !lastQueen) {
					assert.equal(
						face.querySelector(".effect-sign use").getAttribute("href"),
						"#effect-again",
					);
					assert.equal(
						face.getAttribute("aria-description"),
						"Same seat plays again",
					);
				} else {
					assert.equal(face.querySelector(".effect-corner"), null);
					assert.equal(face.hasAttribute("aria-description"), false);
				}
			}
		});
	}
}
