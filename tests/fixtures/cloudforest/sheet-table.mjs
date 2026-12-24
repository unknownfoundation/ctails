// A table driven by accepted actions and an injected clock.

import assert from "node:assert/strict";
import { ruleBook } from "../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import {
	ladderGame as ladder,
	lastCardGame,
} from "../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { CHECKPOINT_INTERVAL_MS } from "../../../src/cloudforest/config/checkpoint.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { applyQuestionBinding } from "../../../src/cloudforest/features/table/engine/questions/question-ledger.mjs";
import { buildTableEngine as tableEngine } from "../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import {
	card,
	makeSeats,
	readFixtureGameRules as rules,
} from "./table-fixtures.mjs";

const applyLegalSheetAction = ({ engine, table, action, now }) => {
	const result = engine.applyTableAction(table, {
		...action,
		tableId: table.tableId,
		revision: table.revision,
		now,
	});
	assert.notEqual(result.table, table);
	return result;
};

readPageInputs();

const games = { collect, ladder, "last-card": lastCardGame };

export const cards = Array.from({ length: 240 }, (_, i) =>
	card(String(i), {
		service: `service-${Math.floor(i / 30)}`,
		suit: "what",
		band: "middle",
	}),
);

export const ladderCards = cards.map((record, index) => ({
	...record,
	band: index % 8 === 0 ? "ace" : record.band,
}));

export const lastCardCards = cards.map((record, index) => ({
	...record,
	band: ["middle", "court", "ace"][index % 3],
}));

export const rule = (id) => ({ ...rules(id), id, enabled: true });

export const shared = ruleBook.shared;

export const hand = (table, seat) => table.zones[`hand:${seat}`];

export const game = ({
	id,
	seats,
	length,
	records = (() => {
		if (id === "last-card") {
			return lastCardCards;
		}
		if (id === "ladder") {
			return ladderCards;
		}
		return cards;
	})(),
	seed = 17,
	options: { answerSeconds = 120, decks, histories = {}, services } = {},
}) => {
	const settings = rule(id);
	const engine = tableEngine({
		checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
		cards: records,
		areaOrder: ["one"],
		game: games[id],
		rule: settings,
		shared,
		seeded: buildSeededRandom,
		fingerprint: "sheet",
	});
	const draft = {
		game: id,
		decks,
		seats: makeSeats(seats),
		way: "aloud",
		...(id === "ladder" && { height: length }),
		services,
		answerSeconds,
	};
	let { table, events } = engine.start(draft, {
		seed,
		tableId: "sheet",
		now: 0,
		histories,
	});
	assert.ok(table, `${id} must admit the sheet length`);
	const actions = (type) =>
		engine.listLegalActions(table).filter((action) => action.type === type);
	const press = (action, now = table.runningSince ?? 0) => {
		assert.ok(action, "expected a legal action");
		({ table, events } = applyLegalSheetAction({ engine, table, action, now }));
	};
	const choose = (type) => press(actions(type)[0]);
	const playCard = () => {
		choose("play");
	};
	const answer = (outcome) => {
		choose("show");
		press(actions("mark").find((action) => action.outcome === outcome));
	};
	return {
		engine,
		actions,
		choose,
		press,
		playCard,
		answer,
		loadPlayCheckpoint(position) {
			table = position;
		},
		get table() {
			return table;
		},
		get events() {
			return events;
		},
	};
};

export const lastCardQuestions = Array.from({ length: 120 }, (_, index) =>
	card(`question-${index}`, {
		band: (() => {
			if (index < 56) {
				return "middle";
			}
			if (index < 92) {
				return "court";
			}
			return "ace";
		})(),
		rank: "2",
		suit: "what",
	}),
);

export const lastCardTable = ({
	seats = 2,
	seed = 17,
	cards: observedCards = lastCardQuestions,
	gameRules = rule("last-card"),
	captionShown = true,
	areas = ["one"],
} = {}) => {
	const id = "last-card";
	const engine = tableEngine({
		checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
		cards: observedCards,
		areaOrder: areas,
		game: lastCardGame,
		rule: gameRules,
		shared,
		seeded: buildSeededRandom,
		fingerprint: "slice",
	});
	const draft = {
		game: id,
		seats: makeSeats(seats),
		way: "aloud",
		answerSeconds: 120,
		captionShown,
		areas,
	};
	const opening = engine.start(draft, { seed, tableId: "slice", now: 0 });
	let { table, events } = opening;
	const actions = (type) =>
		engine.listLegalActions(table).filter((action) => action.type === type);
	const press = (type, fields = {}, now = table.runningSince ?? 0) => {
		const action = actions(type).find((requestedAction) =>
			Object.entries(fields).every(
				([key, value]) => requestedAction[key] === value,
			),
		);
		assert.ok(action, `expected ${type} ${JSON.stringify(fields)}`);
		({ table, events } = applyLegalSheetAction({ engine, table, action, now }));
	};
	const judge = (outcome) => {
		if (outcome === "late")
			return press("clock", {}, table.runningSince + table.answerMs);
		press("show");
		press("mark", { outcome });
	};
	const arrange = ({
		hands,
		stock = [],
		reserve = [],
		follow = "cone",
		direction = 1,
		pile = [],
	}) => {
		// the opening has no suit to follow; a scene names the suit it plays under
		assert.ok(
			table.lastCard.followSuit === null || table.lastCard.pending === null,
			"a scene is arranged from a table at rest",
		);
		const remaining = Object.values(table.cardPlaces);
		// A card fits by suit or by the top card's rank, so the arranged cards of different suits take different
		// ranks: a scene written by suits then plays as written.
		const chosen = [];
		const fitsScene = (place) =>
			!chosen.some(
				(other) => other.suit !== place.suit && other.rank === place.rank,
			);
		const match = ([kind, suit, area, rank]) => {
			const fits = (targetPlace) =>
				targetPlace.kind === kind &&
				targetPlace.suit === suit &&
				(area === undefined || targetPlace.caption === area) &&
				(rank === undefined || targetPlace.rank === rank);
			let index = remaining.findIndex(
				(targetPlace) => fits(targetPlace) && fitsScene(targetPlace),
			);
			if (index === -1) index = remaining.findIndex(fits);
			assert.notEqual(index, -1, `${kind} ${suit} must be stocked`);
			const [place] = remaining.splice(index, 1);
			chosen.push(place);
			return place.id;
		};
		const seatCount = table.seats.map(({ id: targetId }) => targetId);
		table.turnSeat = seatCount[0];
		table.lastCard.followSuit = follow;
		table.lastCard.direction = direction;
		const order = direction === -1 ? seatCount.toReversed() : seatCount;
		const start = order.indexOf(table.starter);
		const round = [...order.slice(start), ...order.slice(0, start)];
		table.lastCard.playedSeats = round.slice(
			0,
			round.indexOf(table.turnSeat) + 1,
		);
		const deck = [...stock, ...reserve].map(match);
		const dealt = hands.map((dealtCards) => dealtCards.map(match));
		const top = pile.map(match);
		const followCard =
			top.at(-1) ?? (follow === null ? null : match(["number", follow]));
		table.lastCard.followCard = followCard;
		table.zones = {
			...Object.fromEntries(
				dealt.map((dealtCards, index) => [
					`hand:${seatCount[index]}`,
					dealtCards,
				]),
			),
			deck,
			pile: [
				...remaining.map((place) => place.id),
				...top,
				...(!top.length && followCard ? [followCard] : []),
			],
		};
		table.cardQuestions = {};
		for (const targetId of dealt.flat())
			applyQuestionBinding(table, targetId, () => 0);
		return seatCount;
	};
	return {
		engine,
		actions,
		press,
		judge,
		arrange,
		get table() {
			return table;
		},
		get events() {
			return events;
		},
		loadPlayCheckpoint(position) {
			table = position;
		},
	};
};
