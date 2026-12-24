import assert from "node:assert/strict";
import {
	forest,
	ruleBook,
} from "../../../src/cloudforest/build/content/page-data.mjs";
import { CHECKPOINT_INTERVAL_MS } from "../../../src/cloudforest/config/checkpoint.mjs";
import { calculateFlashPoints as flashPoints } from "../../../src/cloudforest/features/table/engine/games/flash-points.mjs";
import { formatHandZone } from "../../../src/cloudforest/features/table/engine/hands.mjs";
import { buildTableEngine as tableEngine } from "../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent,
} from "../../../src/shared/build/html.mjs";
import { part, read, views } from "../../support/cloudforest/built-board.mjs";

const collectMove = (actions, table) => {
	if (table.phase === "owing") return actions.find((a) => a.type === "draw");
	// a Collect seat plays a card its list can spare: neither a service of its list nor a joker, else the first
	const list = table.collect.aims[table.turnSeat];
	const plays = actions.filter((action) => action.type === "play");
	return (
		actions.find((action) => action.type === "next") ??
		plays.find(
			(action) =>
				!list.includes(table.cardPlaces[action.id].service) &&
				table.cardPlaces[action.id].kind !== "joker",
		) ??
		plays[0]
	);
};

const lastCardMove = (actions, table) => {
	const hand = table.zones[formatHandZone(table.turnSeat)];
	const suits = actions.filter((action) => action.type === "nameSuit");
	if (suits.length)
		return (
			suits.find((action) =>
				hand.some((id) => table.cardPlaces[id].suit === action.suit),
			) ?? suits[0]
		);
	const priorities = ["queen", "number", "ace", "jack", "joker", "king"];
	const plays = actions.filter((action) => action.type === "play");
	return (
		plays.toSorted(
			(first, second) =>
				priorities.indexOf(table.cardPlaces[first.id].kind) -
				priorities.indexOf(table.cardPlaces[second.id].kind),
		)[0] ?? actions.find((action) => action.type === "remove")
	);
};

const viewMarkup = (view) => {
	return (
		view.html +
		(view.question
			? view.question.header + view.question.body + view.question.actions
			: "")
	);
};

const controls = (html) => {
	return [...listMarkupNodes(parseHtml(html))]
		.filter((n) => n.name === "button" && n.attributes["data-move"])
		.map((n) => JSON.parse(n.attributes["data-move"]));
};

const press = (moves, t) => {
	for (const type of [
		"ask",
		"play",
		"choose",
		"show",
		"mark",
		"confirm",
		"pick",
		"next",
	]) {
		const action = moves.find(
			(a) =>
				a.type === type &&
				(type !== "mark" || a.outcome === "right") &&
				(type !== "pick" || a.choice === "answer"),
		);
		if (action) return action;
	}
	assert.fail(`No playable control for ${t.game} in ${t.phase}`);
};

const captionOf = (html) => {
	const node = [...listMarkupNodes(parseHtml(html))].find(
		(member) => member.attributes?.class === "caption",
	);
	return {
		textContent: node ? readTextContent(node) : "",
		set outerHTML(markup) {
			this.textContent = readTextContent(parseHtml(markup));
		},
	};
};

const ID_WORDS_SCRIPT_PATTERN = /id="words">([^<]+)<\/script>/;

export const prepareBoardSceneFixtures = () => {
	const animalParts = new Set(
		[...part("end").markup.matchAll(/id="(w-[^"]+)"/g)].map(([, id]) => id),
	);
	const words = {
		...JSON.parse(read("index.html").match(ID_WORDS_SCRIPT_PATTERN)[1]),
		...part("table").words,
	};
	const hasWord = (key) => Object.hasOwn(words, key);
	const word = (key, slots = {}, n = 1) => {
		assert.ok(words[key], key);
		return (
			n === 1 ? words[key].one : (words[key].many ?? words[key].one)
		).replace(/\{(\w+)\}/g, (_, k) => slots[k] ?? `{${k}}`);
	};
	const areas = forest.parts.map((p) => p.id);
	const cards = areas.flatMap((area) => part(`deck-${area}`));
	const collectServices = new Map(
		cards
			.filter((card) => card.hasServiceIcon)
			.map((card) => [card.service, card.page]),
	);
	const serviceName = (id) => collectServices.get(id)?.service;
	const tableFor = (game, deck) => {
		return tableEngine({
			checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
			game,
			rule: ruleBook.games[game.id],
			shared: ruleBook.shared,
			cards: deck,
			areaOrder: areas,
			seeded: buildSeededRandom,
			fingerprint: forest.fingerprint,
		});
	};
	const draw = ({ table, engine, deck, detail = {} }) => {
		const names = Object.fromEntries(
			table.seats.map((s) => [s.id, `Player ${s.id}`]),
		);
		return views.view({
			table,
			actions: engine.listLegalActions(table),
			cards: new Map(deck.map((c) => [c.id, c])),
			names,
			areaNames: forest.areaNames,
			flashWorth: (record) => flashPoints(record, table.rules.game),
			captions: true,
			serviceName,
			formatWord: word,
			hasWord,
			escape: views.escape,
			render: views.render[table.game],
			detail,
		});
	};
	// Only a rendered button can supply a game move. Shared clock and covers enter through the session.

	// Mount the actual start, reload and press entries. The host supplies form values, a clock
	// and a paint destination. Geometry, animation, focus and sound are exercised by the browser scenes.
	// the caption a painted card holds: its words are what a reader of the screen hears, and a caption put in its place says the words of the new one

	return {
		animalParts,
		hasWord,
		word,
		areas,
		cards,
		collectServices,
		serviceName,
		tableFor,
		draw,
		collectMove,
		lastCardMove,
		viewMarkup,
		controls,
		press,
		captionOf,
	};
};
