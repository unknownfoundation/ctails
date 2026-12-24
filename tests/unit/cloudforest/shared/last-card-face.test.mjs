// Physical faces distinguish same-rank cards and keep their names across caption settings.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderLastCardFace as lastCardFace } from "../../../../src/cloudforest/shared/last-card-face.mjs";
import { buildNumberedLastCardCopies as lastCardCopyNumbers } from "../../../../src/cloudforest/features/table/engine/deck/card-places.mjs";
import { formatSuitWord } from "../../../../src/cloudforest/shared/suit-words.mjs";

const rule = { kingDrawCount: 2 };
const deck = { playSuits: ["cone", "leaf", "acorn", "mushroom"] };
const words = {
	"suit.cone": "Cone",
	"suit.acorn": "Acorn",
	"card.joker": "Joker",
	"card.effect.joker": "Choose a suit",
	"card.jokerArt.moth": "Moth",
	"card.jokerArt.firefly": "Firefly",
	"card.jokerArt.ladybird": "Ladybird",
	"card.jokerArt.crow": "Crow",
};
function word(key, { name, count, rank, suit, card, caption } = {}) {
	if (key === "card.faceCopy") return name + " " + count;
	if (key === "card.playName") return rank + ", " + suit;
	if (key === "card.playCaption") return card + ", " + caption;
	return words[key];
}
const acorn = {
	id: "place-10",
	kind: "number",
	rank: "4",
	suit: "acorn",
	caption: "networking",
};
const cone = { ...acorn, id: "place-22", suit: "cone" };
const secondAcorn = { ...acorn, id: "place-34" };
const moth = {
	id: "place-0",
	kind: "joker",
	rank: "Joker",
	artId: "moth",
	caption: "networking",
};
const firefly = { ...moth, id: "place-1", artId: "firefly" };
const ladybird = { ...moth, id: "place-2", artId: "ladybird" };
const crow = { ...moth, id: "place-3", artId: "crow" };

function faceIdentity(place, places, areaName) {
	const copyNumber = lastCardCopyNumbers(places).get(place.id);
	const card = lastCardFace(place, {
		deck,
		rule,
		copyNumber,
		areaName,
		formatWord: word,
		formatSuitWord,
		escape: String,
	});
	if (place.kind !== "joker")
		assert.doesNotMatch(card, />Acorn(?: 2)?<|>Cone</);
	return card.match(/aria-label="[^,]+, ([^",]+)/)?.[1];
}

describe("Last card faces", () => {
	it("G7 names the printed suit on equally ranked cards with the same caption", () => {
		const places = [acorn, cone];
		assert.deepEqual(
			places.map((place) => faceIdentity(place, places, "Networking")),
			["Acorn", "Cone"],
		);
	});

	it("the accessible pile name gives the locale both the follow suit and the printed face", () => {
		const label = (key, values) =>
			key === "heap.follow"
				? values.suit + " to follow on " + values.card
				: word(key, values);
		const card = lastCardFace(acorn, {
			deck,
			rule,
			followMark: "cone",
			formatWord: label,
			formatSuitWord,
			escape: String,
		});
		assert.match(card, /aria-label="Cone to follow on 4, Acorn"/);
	});

	it("G7 numbers repeated rank and suit faces even with captions off", () => {
		const places = [acorn, cone, secondAcorn];
		assert.deepEqual(
			[secondAcorn, acorn].map((place) => faceIdentity(place, places, null)),
			["Acorn 2", "Acorn"],
		);
	});

	for (const [kind, rank, effect] of [
		["jack", "J", "Skip a seat"],
		["queen", "Q", "Remove a card"],
		["king", "K", "Next seat draws"],
		["ace", "A", "Reverse play"],
	]) {
		it(
			"3.11 renders the " + kind + " with its suit and no Ladder action hint",
			() => {
				const place = { ...acorn, kind, rank };
				const label = (key) =>
					key === "card.effect." + kind ? effect : word(key);
				const render = (showEffects) =>
					lastCardFace(place, {
						deck,
						rule,
						formatWord: label,
						formatSuitWord,
						escape: String,
						showEffects,
					});
				assert.match(render(true), new RegExp(effect));
				const ladderFace = render(false);
				assert.match(ladderFace, new RegExp(">" + rank + "</b>"));
				assert.match(ladderFace, /#s-acorn/);
				assert.doesNotMatch(ladderFace, /effect-corner/);
			},
		);
	}

	it("G7 names each joker picture when the captions match", () => {
		const places = [moth, firefly, ladybird, crow];
		assert.deepEqual(
			places.map((place) => faceIdentity(place, places, "Networking")),
			["Moth", "Firefly", "Ladybird", "Crow"],
		);
	});
});
