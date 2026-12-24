// Offers follow the configured setup and selected deck.

import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	buildCatalogueOffer as catalogueOffer,
	findDefaultOfferCount as defaultOfferCount,
	findSeatRange,
	isOfferReady,
	resolveSelectedOffer,
} from "../../../../src/cloudforest/engine/offer.mjs";
import { countIndependentStock as independentCount } from "../../../../src/cloudforest/features/table/engine/questions/evidence-supply.mjs";
import { buildEffectiveRules as effectiveRules } from "../../../../src/cloudforest/build/content/rules.mjs";
import { readForest } from "../../../../src/cloudforest/build/content/content.mjs";
import { card, makeSeats } from "../../../support/cloudforest/fixtures.mjs";
import {
	forest,
	ruleBook,
} from "../../../../src/cloudforest/build/content/page-data.mjs";
import { buildAreaCardRecords } from "../../../../src/cloudforest/build/content/game-data.mjs";
import { collectGame as collect } from "../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import {
	flashGame as flash,
	ladderGame as ladder,
	lastCardGame,
} from "../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { buildTableEngine as tableEngine } from "../../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeededRandom } from "../../../../src/shared/adapters/build-seeded-random.mjs";
import {
	startBoardGame,
	offerFor,
} from "../../../support/cloudforest/board-game-position.mjs";

startPageInputs();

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
	resolveSelectedOffer({
		rule: measuredRule,
		cards,
		seats,
		answerSeconds: 120,
		...extra,
	});

describe("offer", () => {
	it("defaults a Ladder offer to the middle of the available heights", () => {
		assert.equal(
			defaultOfferCount({ heights: [5, 10, 15] }, { counts: [5, 10, 15] }),
			10,
		);
	});

	it("computes the seat range from configured whole counts", () => {
		assert.deepEqual(findSeatRange([4, 2, null, 2.5, 3]), {
			minimum: 2,
			maximum: 4,
		});
	});

	it("restarts when the selected pool contains one already answered card", () => {
		assert.equal(
			offer(1, allCards(1), { histories: { one: ["0"] } }).restart,
			true,
		);
	});

	it("uses the configured setup choices for every current game", () => {
		for (const rule of Object.values(games))
			for (const seats of rule.seats) {
				const result = resolveSelectedOffer({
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
			const result = resolveSelectedOffer({
				rule,
				cards,
				seats: 4,
				areas: ["one"],
			});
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
					resolveSelectedOffer({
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
								const offer = resolveSelectedOffer({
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
					resolveSelectedOffer({ rule: games[id], cards, seats: 2, ...extra })
						.restart;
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

// Every configured height is playable on a single-question Ladder.

startPageInputs();

it("CS.06 a one-question area keeps every configured Ladder height", () => {
	const rule = ruleBook.games.ladder;
	const heights = [5, 10, 15];
	const cards = [card("one")];
	const offer = resolveSelectedOffer({
		rule,
		cards,
		areas: ["one"],
		seats: 4,
		answerSeconds: 120,
	});
	assert.deepEqual(offer.counts, heights);
	for (const count of heights)
		assert.ok(startBoardGame(ladder, { cards, seats: 4, count }).table);
});

// Ladder's setup offers every configured height for a selected area.

startPageInputs();

it("CS.06 Ladder offers every height at four seats with a single question", () => {
	const rule = ruleBook.games.ladder;
	const selection = { rule, cards: [card("single")], seats: 4 };
	const offer = resolveSelectedOffer({ ...selection, areas: ["one"] });
	assert.deepEqual(offer.counts, [5, 10, 15]);
	assert.deepEqual(offer.reasons, []);
	assert.equal(defaultOfferCount(rule, offer), 10);
	assert.equal(isOfferReady(rule, offer), true);
	const empty = resolveSelectedOffer({ ...selection, areas: [] });
	assert.deepEqual(empty.reasons, [{ code: "empty-selection" }]);
	assert.equal(isOfferReady(rule, empty), false);
});

// Start the configured games on both local areas and their union.

startPageInputs();

const AREAS = ["one", "two"];
const questionsWithServices = (services) =>
	AREAS.flatMap((area) =>
		["low", "middle", "court", "ace"].flatMap((band) =>
			Array.from({ length: services }, (_, index) =>
				card(area + "-" + band + "-" + index, {
					area,
					band,
					service: "service-" + index,
				}),
			),
		),
	);
const OPEN_ACTION = {
	"last-card": "play",
	ladder: "play",
	collect: "play",
	flash: "choose",
};

describe("Playing the offered setups", () => {
	for (const game of [lastCardGame, ladder, collect, flash]) {
		const rule = ruleBook.games[game.id];
		const questions = questionsWithServices(game === collect ? 5 : 3);
		for (const areas of [["one"], ["two"], AREAS])
			for (const seats of rule.seats) {
				const heights = rule.heights ?? [undefined];
				const offer = offerFor(game, questions, seats, areas);
				for (const height of heights) {
					it(
						[game.id, areas.join("+"), seats, height]
							.filter(Boolean)
							.join(" / ") + " starts and has a playable turn",
						() => {
							assert.deepEqual(offer.reasons, []);
							if (height !== undefined)
								assert.ok(offer.counts.includes(height));
							const position = startBoardGame(game, {
								cards: questions,
								areas,
								seats,
								count: height,
								seed: 42,
							});
							assert.ok(position.table);
							assert.equal(position.table.endReason, null);
							position.act(OPEN_ACTION[game.id]);
							assert.ok(
								areas.includes(
									questions.find(
										(card) => card.id === position.table.question.id,
									).area,
								),
							);
							position.act("show");
							position.act("mark", { outcome: "wrong" });
							position.act("next");
							while (position.table.phase === "owing") position.act("draw");
							assert.equal(position.table.completedTurns, 1);
						},
					);
				}
			}
	}
});
