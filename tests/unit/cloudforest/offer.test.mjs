// Offers follow the configured setup and selected deck.
import { initializePageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	buildCatalogueOffer as catalogueOffer,
	findDefaultOfferCount as defaultOfferCount,
	isOfferReady,
	selectedOffer,
} from "../../../src/cloudforest/engine/offer.mjs";
import { countIndependentStock as independentCount } from "../../../src/cloudforest/engine/questions/evidence-supply.mjs";
import { buildEffectiveRules as effectiveRules } from "../../../src/cloudforest/pages/rules.mjs";
import { readForest } from "../../../src/cloudforest/pages/content.mjs";
import { card, makeSeats } from "./fixtures.mjs";
import { forest } from "../../../src/cloudforest/pages/page-data.mjs";
import { buildAreaCardRecords } from "../../../src/cloudforest/pages/game-data.mjs";
import { collectGame as collect } from "../../../src/cloudforest/engine/games/game-collect.mjs";
import { flashGame as flash } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { lastCardGame } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { createTableEngine as tableEngine } from "../../../src/cloudforest/engine/table.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";

initializePageInputs();

const deck = readForest();
const { shared, games } = effectiveRules(deck.rules);
const measuredRule = {
	id: "ladder",
	enabled: true,
	seats: [1],
	unit: "rungs",
	heights: [15],
};
const allCards = (count) =>
	Array.from({ length: count }, (_, i) => card(String(i)));
const offer = (seats, cards, extra = {}) =>
	selectedOffer({
		rule: measuredRule,
		cards,
		seats,
		answerSeconds: 120,
		...extra,
	});

describe("offer", () => {
	it("uses the configured setup choices for every current game", () => {
		for (const rule of Object.values(games))
			for (const seats of rule.seats) {
				const result = selectedOffer({
					rule,
					cards: deck.cards,
					seats,
					answerSeconds: shared.timer.chosen,
				});
				assert.equal(
					result.counts.length,
					["ladder", "collect"].includes(rule.id) ? 3 : 0,
					rule.id + " / " + seats,
				);
				assert.deepEqual(result.reasons, []);
			}
	});

	it("offers the full Collect menu while keeping the implicit engine deal size", () => {
		for (const [supply, counts, chosen] of [
			[3, [], undefined],
			[4, [3], 3],
			[5, [3, 4], 4],
			[6, [3, 4, 5], 4],
		]) {
			const cards = Array.from({ length: supply }, (_, index) =>
				card(String(index), {
					service: "service-" + index,
					hasServiceIcon: true,
				}),
			);
			const rule = games.collect;
			const result = selectedOffer({ rule, cards, seats: 4, areas: ["one"] });
			assert.deepEqual(result.menu, [3, 4, 5]);
			assert.deepEqual(result.counts, counts);
			assert.equal(defaultOfferCount(rule, result), chosen);
			assert.equal(
				result.reasons.some(
					(reason) => reason.code === "collect-list-undersupplied",
				),
				supply === 3,
			);
		}
	});

	it("gives the one Start reason for the chosen Collect size, preserving the other refusals", () => {
		const rule = games.collect;
		for (const supply of [3, 4, 5, 6]) {
			const cards = Array.from({ length: supply }, (_, index) =>
				card(String(index), {
					service: "service-" + index,
					hasServiceIcon: true,
				}),
			);
			for (const services of [3, 4, 5]) {
				const select = (extra = {}) =>
					selectedOffer({
						rule,
						cards,
						seats: 4,
						areas: ["one"],
						services,
						...extra,
					});
				const code =
					supply === 3
						? "collect-list-undersupplied"
						: services >= supply
							? "collect-list-too-long"
							: null;
				assert.deepEqual(
					select().reasons,
					code ? [{ code }] : [],
					supply + "/" + services,
				);
				assert.equal(isOfferReady(rule, select()), !code);
				assert.deepEqual(select({ areas: [] }).reasons, [
					{ code: "empty-selection" },
				]);
				assert.deepEqual(select({ seats: 1 }).reasons, [
					{ code: "unsupported-seats" },
				]);
				assert.deepEqual(select({ areas: ["other"] }).reasons, [
					{ code: "empty-question-pool" },
				]);
				assert.deepEqual(
					select({ rule: { ...rule, enabled: false } }).reasons,
					[{ code: "owner-disabled" }],
				);
			}
		}
	});

	it("agrees with Start across every Collect setup and each other refused setup", () => {
		const deckAreas = forest.parts.map(({ id }) => id);
		const decks = new Map(
			forest.parts.map(({ id, cards }) => [
				id,
				buildAreaCardRecords(cards).map((card) => ({ ...card, area: id })),
			]),
		);
		const combinations = [
			[],
			...deckAreas.map((id) => [id]),
			...deckAreas.flatMap((first, index) =>
				deckAreas.slice(index + 1).map((second) => [first, second]),
			),
			deckAreas,
		];
		const previouslySupplemented = new Map([
			["containers", 5],
			["generative-ai", 3],
			["business-applications", 4],
			["generative-ai,cost", 4],
			["cost,business-applications", 5],
		]);
		const results = { dealt: 0, refused: 0 };
		for (const game of [collect, lastCardGame, ladder, flash]) {
			const rule = games[game.id];
			for (const areas of game === collect ? combinations : [[]]) {
				const cards = areas.flatMap((id) => decks.get(id));
				const engine = tableEngine({
					cards,
					areaOrder: deckAreas,
					game,
					rule,
					shared,
					seeded: buildSeededRandom,
					fingerprint: "registry",
				});
				for (const seats of rule.seats) {
					for (const decks of rule.deckChoices ?? [undefined]) {
						for (const height of rule.heights ?? [undefined]) {
							for (const services of rule.listKits?.map(
								(kit) => kit.services,
							) ?? [undefined]) {
								const id = [
									game.id,
									seats,
									decks,
									height ?? services,
									areas.join(","),
								].join("/");
								const draft = {
									game: game.id,
									seats: makeSeats(seats),
									decks,
									height,
									services,
									areas,
									way: rule.ways[0],
									answerSeconds: shared.timer.chosen,
								};
								const { table, events } = engine.start(draft, {
									seed: 0,
									tableId: id,
									now: 0,
								});
								const offer = selectedOffer({
									rule,
									cards,
									areas,
									seats,
									services,
								});
								const ready = isOfferReady(rule, offer);
								assert.equal(Boolean(table), ready, id);
								if (
									game === collect &&
									previouslySupplemented.get(areas.join(",")) === services
								) {
									assert.equal(
										table,
										null,
										id + " cannot deal without extra spares",
									);
								}
								if (ready) {
									assert.equal(events.at(-1)?.type, "turnOpened", id);
									results.dealt++;
								} else {
									assert.deepEqual(events, [], id);
									assert.equal(
										offer.reasons[0]?.code,
										!areas.length
											? "empty-selection"
											: offer.counts.length
												? "collect-list-too-long"
												: "collect-list-undersupplied",
										id,
									);
									results.refused++;
								}
							}
						}
					}
				}
			}
		}
		assert.deepEqual(results, { dealt: 3591, refused: 184 });
	});

	it("counts complete disjoint evidence when a shared line rules cards out together", () => {
		const count = (rows) =>
			independentCount(
				rows.map((rests_on, i) => card(String(i), { rests_on })),
			);
		assert.equal(count([["p", "q"], ["p"], ["q"]]), 2);
		assert.equal(
			count([
				["p", "z"],
				["q", "z"],
			]),
			1,
		);
		assert.equal(
			count([
				["a", "b"],
				["b", "c"],
				["a", "c"],
			]),
			1,
		);
		assert.equal(
			count([
				["a", "b"],
				["a", "c"],
				["b", "d"],
			]),
			2,
		);
	});

	it("CS.06 only a disabled game, unsupported seats or empty selection refuse setup", () => {
		assert.deepEqual(offer(1, allCards(1)).reasons, []);
		assert.deepEqual(offer(1, allCards(1), { areas: [] }).reasons, [
			{ code: "empty-selection" },
		]);
		assert.deepEqual(offer(9, allCards(1)).reasons, [
			{ code: "unsupported-seats" },
		]);
	});

	for (const id of ["last-card", "collect", "ladder", "flash"]) {
		it(
			"restarts " + id + " at once only when all selected cards are answered",
			() => {
				const cards = allCards(40);
				const answered = (count) => ({
					histories: { one: cards.slice(0, count).map(({ id }) => id) },
				});
				const restartOf = (extra) =>
					selectedOffer({ rule: games[id], cards, seats: 2, ...extra }).restart;
				assert.equal(restartOf(answered(39)), false);
				assert.equal(restartOf(answered(40)), true);
			},
		);
	}

	it("catalogue access follows the game flag even with a short deck", () => {
		for (const rule of Object.values(games)) {
			assert.equal(catalogueOffer(rule, [card("one")]).capable, rule.enabled);
			assert.equal(
				catalogueOffer({ ...rule, enabled: false }, []).capable,
				false,
			);
		}
	});
});
