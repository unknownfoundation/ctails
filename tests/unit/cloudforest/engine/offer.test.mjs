// Offers follow the configured setup and selected deck.

import assert from "node:assert/strict";
import { it } from "node:test";
import { readForest } from "../../../../src/cloudforest/build/content/content.mjs";
import {
	forest,
	ruleBook,
} from "../../../../src/cloudforest/build/content/page-data.mjs";
import { buildEffectiveRules as effectiveRules } from "../../../../src/cloudforest/build/content/rules.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import {
	flashGame as flash,
	ladderGame as ladder,
	lastCardGame,
} from "../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { CHECKPOINT_INTERVAL_MS } from "../../../../src/cloudforest/config/checkpoint.mjs";
import {
	buildCatalogueOffer as catalogueOffer,
	findDefaultOfferCount as defaultOfferCount,
	findSeatRange,
	isOfferReady,
	resolveSelectedOffer,
} from "../../../../src/cloudforest/engine/offer.mjs";
import { collectGame as collect } from "../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { selectIndependentQuestions } from "../../../../src/cloudforest/features/table/engine/questions/evidence-supply.mjs";
import { buildTableEngine as tableEngine } from "../../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeededRandom } from "../../../../src/shared/adapters/build-seeded-random.mjs";
import { buildAreaCardRecords } from "../../../fixtures/cloudforest/area-card-records.mjs";
import { startBoardGame } from "../../../fixtures/cloudforest/board-game-position.mjs";
import {
	card,
	makeSeats,
} from "../../../fixtures/cloudforest/table-fixtures.mjs";
import { registerOfferedSetupCases } from "./register-offered-setup-cases.mjs";

const checkServicesRuleListKitsMapKit = ({
	rule,
	game,
	seats,
	observedDecks,
	height,
	areas,
	engine,
	cards,
	previouslySupplemented,
	results,
}) => {
	for (const services of rule.listKits?.map((kit) => kit.services) ?? [
		undefined,
	]) {
		const { id, events, selectedOffer, ready } = prepareId({
			game,
			seats,
			observedDecks,
			height,
			services,
			areas,
			rule,
			engine,
			cards,
			previouslySupplemented,
		});
		checkReadyAssertEqualEventsType({
			ready,
			events,
			id,
			results,
			selectedOffer,
			areas,
		});
	}
};

const prepareCards = ({ areas, decks, deckAreas, game, rule }) => {
	const cards = areas.flatMap((id) => decks.get(id));
	const engine = tableEngine({
		checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
		cards,
		areaOrder: deckAreas,
		game,
		rule,
		shared,
		seeded: buildSeededRandom,
		fingerprint: "registry",
	});
	return { cards, engine };
};

const prepareId = ({
	game,
	seats,
	observedDecks,
	height,
	services,
	areas,
	rule,
	engine,
	cards,
	previouslySupplemented,
}) => {
	const id = [
		game.id,
		seats,
		observedDecks,
		height ?? services,
		areas.join(","),
	].join("/");
	const draft = {
		game: game.id,
		seats: makeSeats(seats),
		decks: observedDecks,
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
	const selectedOffer = resolveSelectedOffer({
		rule,
		cards,
		areas,
		seats,
		services,
	});
	const ready = isOfferReady(selectedOffer);
	assert.equal(Boolean(table), ready, id);
	if (
		game === collect &&
		previouslySupplemented.get(areas.join(",")) === services
	) {
		assert.equal(table, null, `${id} cannot deal without extra spares`);
	}
	return { id, events, selectedOffer, ready };
};

const checkReadyAssertEqualEventsType = ({
	ready,
	events,
	id,
	results,
	selectedOffer,
	areas,
}) => {
	if (ready) {
		assert.equal(events.at(-1)?.type, "turnOpened", id);
		results.dealt++;
	} else {
		assert.deepEqual(events, [], id);
		assert.equal(
			selectedOffer.reasons[0]?.code,
			(() => {
				if (!areas.length) {
					return "empty-selection";
				}
				if (selectedOffer.counts.length) {
					return "collect-list-too-long";
				}
				return "collect-list-undersupplied";
			})(),
			id,
		);
		results.refused++;
	}
};

readPageInputs();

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
				`${rule.id} / ${seats}`,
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
				service: `service-${index}`,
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
				service: `service-${index}`,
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
			const code = (() => {
				if (supply === 3) {
					return "collect-list-undersupplied";
				}
				if (services >= supply) {
					return "collect-list-too-long";
				}
				return null;
			})();
			assert.deepEqual(
				select().reasons,
				code ? [{ code }] : [],
				`${supply}/${services}`,
			);
			assert.equal(isOfferReady(select()), !code);
			assert.deepEqual(select({ areas: [] }).reasons, [
				{ code: "empty-selection" },
			]);
			assert.deepEqual(select({ seats: 1 }).reasons, [
				{ code: "unsupported-seats" },
			]);
			assert.deepEqual(select({ areas: ["other"] }).reasons, [
				{ code: "empty-question-pool" },
			]);
			assert.deepEqual(select({ rule: { ...rule, enabled: false } }).reasons, [
				{ code: "owner-disabled" },
			]);
		}
	}
});

it("agrees with Start across every Collect setup and each other refused setup", () => {
	const deckAreas = forest.parts.map(({ id }) => id);
	const decks = new Map(
		forest.parts.map(({ id, cards }) => [
			id,
			buildAreaCardRecords(cards).map((targetCard) => ({
				...targetCard,
				area: id,
			})),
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
			const { cards, engine } = prepareCards({
				areas,
				decks,
				deckAreas,
				game,
				rule,
			});
			for (const seats of rule.seats) {
				for (const observedDecks of rule.deckChoices ?? [undefined]) {
					for (const height of rule.heights ?? [undefined]) {
						checkServicesRuleListKitsMapKit({
							rule,
							game,
							seats,
							observedDecks,
							height,
							areas,
							engine,
							cards,
							previouslySupplemented,
							results,
						});
					}
				}
			}
		}
	}
	assert.deepEqual(results, { dealt: 3591, refused: 184 });
});

it("counts complete disjoint evidence when a shared line rules cards out together", () => {
	const count = (rows) =>
		selectIndependentQuestions({
			answered: new Set(),
			questions: rows.map((restsOn, i) =>
				card(String(i), { rests_on: restsOn }),
			),
		}).length;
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

it("only a disabled game, unsupported seats or empty selection refuse setup", () => {
	assert.deepEqual(offer(1, allCards(1)).reasons, []);
	assert.deepEqual(offer(1, allCards(1), { areas: [] }).reasons, [
		{ code: "empty-selection" },
	]);
	assert.deepEqual(offer(9, allCards(1)).reasons, [
		{ code: "unsupported-seats" },
	]);
});

for (const id of ["last-card", "collect", "ladder", "flash"]) {
	it(`restarts ${id} at once only when all selected cards are answered`, () => {
		const cards = allCards(40);
		const answered = (count) => ({
			histories: {
				one: cards.slice(0, count).map(({ id: targetId }) => targetId),
			},
		});
		const restartOf = (extra) =>
			resolveSelectedOffer({ rule: games[id], cards, seats: 2, ...extra })
				.restart;
		assert.equal(restartOf(answered(39)), false);
		assert.equal(restartOf(answered(40)), true);
	});
}

it("catalogue access follows the game flag even with a short deck", () => {
	for (const rule of Object.values(games)) {
		assert.equal(catalogueOffer(rule).enabled, rule.enabled);
		assert.equal(catalogueOffer({ ...rule, enabled: false }).enabled, false);
	}
});

// Every configured height is playable on a single-question Ladder.

readPageInputs();

it("a one-question area keeps every configured Ladder height", () => {
	const rule = ruleBook.games.ladder;
	const heights = [5, 10, 15];
	const cards = [card("one")];
	const selectedOffer = resolveSelectedOffer({
		rule,
		cards,
		areas: ["one"],
		seats: 4,
		answerSeconds: 120,
	});
	assert.deepEqual(selectedOffer.counts, heights);
	for (const count of heights)
		assert.ok(startBoardGame(ladder, { cards, seats: 4, count }).table);
});

// Ladder's setup offers every configured height for a selected area.

readPageInputs();

it("Ladder offers every height at four seats with a single question", () => {
	const rule = ruleBook.games.ladder;
	const selection = { rule, cards: [card("single")], seats: 4 };
	const selectedOffer = resolveSelectedOffer({ ...selection, areas: ["one"] });
	assert.deepEqual(selectedOffer.counts, [5, 10, 15]);
	assert.deepEqual(selectedOffer.reasons, []);
	assert.equal(defaultOfferCount(rule, selectedOffer), 10);
	assert.equal(isOfferReady(selectedOffer), true);
	const empty = resolveSelectedOffer({ ...selection, areas: [] });
	assert.deepEqual(empty.reasons, [{ code: "empty-selection" }]);
	assert.equal(isOfferReady(empty), false);
});

// Start the configured games on both local areas and their union.

readPageInputs();

registerOfferedSetupCases();
