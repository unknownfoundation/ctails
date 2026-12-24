// Every game teaches its goal, turn, scoring or places, and finish in one sheet.
import { startPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { config } from "../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { forest } from "../../../../../../src/cloudforest/build/content/page-data.mjs";
import { shortSheet } from "../../../../../support/cloudforest/build-markup.mjs";
import { buildEffectiveRules as effectiveRules } from "../../../../../../src/cloudforest/build/content/rules.mjs";
import {
	buildNumericRuleLine as numericRuleLine,
	findRuleSheetProblems as ruleSheetProblems,
} from "../../../../../../src/cloudforest/features/rules/engine/rule-sheet.mjs";
import { gameCards } from "../../../../../support/cloudforest/build-markup.mjs";
import { compareAsText } from "../../../../../support/compare-as-text.mjs";

const ROUNDS_CLIMBS_PATTERN = /\brounds?\b|\bclimbs\b/i;
const NUMBER_CARD_MOVES_YOU_PATTERN = /A number card moves you 2 rungs/;
const PICK_LIT_CARD_ANSWER_PATTERN = /Pick\s+a lit card and answer it/;
const RIGHT_ADDS_POINTS_WRONG_PATTERN =
	/right adds its points, wrong or late adds none\./;
const FILL_YOUR_LIST_FINISH_PATTERN = /Fill your list to finish\./;
const PRESS_SAY_TIME_RUNS_PATTERN = /press Say|time runs out|turns face down/;
const BOARD_HOLDS_CARDS_SEATS_PATTERN =
	/A board holds 20 cards, 30 with 3 seats\. With 4 seats, play 2 boards\./;
const MORE_POINTS_RANK_HIGHER_PATTERN =
	/More points rank higher, then more right answers\. Equal seats share a place\./;
const CLASS_CAPTION_PATTERN = /class="caption"/;
const TAKE_CARDS_PATTERN = /take 4 cards/;
const CHOOSE_CARDS_DROP_PATTERN = /choose 3 cards to drop/;
const COMPACT_SECTIONS_ONLY_PATTERN = /compact sections only/;
const NO_SETUP_REFUSED_PLAY_PATTERN =
	/No setup is refused|Play again keeps|Unasked questions|check lower levels|End game stops|Pausing stops|press /i;
const IF_NO_CARD_FITS_PATTERN =
	/If no card fits, draw until you get a card that does\./;
const HOLDS_UP_FULL_HAND_PATTERN = /holds up to|full hand|past that limit/;
const OL_PATTERN = /<ol>/;
const COURT_CARD_MOVES_YOU_PATTERN =
	/A court card moves you 2 rungs and asks a middle question/i;
const REACH_TOP_FINISH_PATTERN = /Reach the top to finish/;
const RIGHT_MOVES_YOU_UP_PATTERN =
	/right moves you up its rungs, wrong or late moves you down, never below the base/;
const CLASS_RULE_RUNGS_PATTERN = /class="rule-rungs"/;
const HIGHER_RUNG_RANKS_THEN_PATTERN =
	/The higher rung ranks higher, then more right answers/;
const DETAILS_PATTERN = /<details|>[^<>]*\{\w+\}/;
const EACH_SEAT_GETS_CARDS_PATTERN =
	/Each seat gets 6 cards and a list of 4 services\./;
const RIGHT_SWAPS_DECK_TOP_PATTERN =
	/right swaps it for the deck's top card\. Wrong or late keeps your card and burns the deck's top card\./;
const FILL_PLACES_YOUR_LIST_PATTERN = /Fill the 3 places on your list/;

startPageInputs();

const FINISHERS_SHARE_PLACE =
	/Seats that finish before play stops are ranked by right answers, and equal seats share the highest place\./;

it("every game reads in the same three sections, and teaches the game, not the site", () => {
	const readings = [
		["last-card", "A joker fits any suit."],
		["ladder", "Choose 5, 10 or 15 rungs."],
		[
			"collect",
			"A card with a service fills its place, and a joker fills any place.",
		],
		["flash", "answer it: right adds its points"],
	];
	for (const [game, sentence] of readings) {
		const reading = shortSheet(game);
		assert.ok(reading.includes(sentence), game);
		assert.deepEqual(
			[...reading.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map((match) => match[1]),
			["The game", "A turn", "The end"],
			game,
		);
		assert.doesNotMatch(reading, NO_SETUP_REFUSED_PLAY_PATTERN, game);
	}
});

it("Last card teaches drawing until a card fits, with no hand limit", () => {
	const text = shortSheet("last-card")
		.replace(/<[^>]+>/g, " ")
		.replace(/\s+/g, " ");
	assert.match(text, IF_NO_CARD_FITS_PATTERN);
	assert.doesNotMatch(text, HOLDS_UP_FULL_HAND_PATTERN);
});

it("Ladder teaches the card weights, final rung and tie-break without rounds", () => {
	const html = shortSheet("ladder");
	assert.match(gameCards("ladder"), COURT_CARD_MOVES_YOU_PATTERN);
	assert.match(html, REACH_TOP_FINISH_PATTERN);
	assert.match(html, RIGHT_MOVES_YOU_UP_PATTERN);
	assert.equal((html.match(/class="card last-card-face"/g) ?? []).length, 1);
	assert.match(html, CLASS_RULE_RUNGS_PATTERN);
	assert.match(html, HIGHER_RUNG_RANKS_THEN_PATTERN);
	assert.doesNotMatch(html, ROUNDS_CLIMBS_PATTERN);
});
for (const [rule, words] of [
	["the heights", /Choose 5, 10 or 15 rungs\./],
	["playing any card", /Play<\/strong> any card and answer it/],
	[
		"climbing on a right answer and dropping on a miss, never below the base",
		/right moves you up its rungs, wrong or late moves you down, never below the base\./,
	],
	["drawing only from an empty hand", /With an empty hand, draw a card\./],
	["the end with the last deck", /The game ends with the last deck\./],
	[
		"finishing at the top",
		/Reach the top to finish\. The seats after you, up to the starter, still play\./,
	],
	[
		"places by rung, then right answers, else shared",
		/The higher rung ranks higher, then more right answers\. Equal seats share a place\./,
	],
]) {
	it(`teaches ${rule} in Ladder Rules`, () => {
		assert.match(shortSheet("ladder"), words);
	});
}

it("maps a Ladder rule field without taking inherited game or field names", () => {
	assert.equal(numericRuleLine("ladder", "aceWeight"), "ladder.ace");
	assert.equal(numericRuleLine("ladder", "wrongDrawCount"), null);
	assert.equal(numericRuleLine("ladder", "toString"), null);
	assert.equal(numericRuleLine("constructor", "name"), null);
});

it("links Flash point values and the quota to the lines that explain them", () => {
	assert.equal(
		numericRuleLine("flash", "pointsByPrintedBand.low"),
		"flash.chooseCard",
	);
	assert.equal(numericRuleLine("flash", "hardPlacesPerBoard"), "flash.board");
	assert.equal(numericRuleLine("flash", "initialScore"), "flash.chooseCard");
	assert.equal(numericRuleLine("flash", "unlisted"), null);
});

it("teach Flash boards, fallback, timer and score", () => {
	const html = shortSheet("flash");
	const text = html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");
	assert.match(text, PICK_LIT_CARD_ANSWER_PATTERN);
	assert.match(text, RIGHT_ADDS_POINTS_WRONG_PATTERN);
	assert.match(text, BOARD_HOLDS_CARDS_SEATS_PATTERN);
	// how the window is pressed is the table's to show, not the rules'
	assert.doesNotMatch(text, PRESS_SAY_TIME_RUNS_PATTERN);
	assert.match(text, MORE_POINTS_RANK_HIGHER_PATTERN);
	// the turn's card is the board's card: what it is worth in its corner, where the other games print its height
	assert.deepEqual(
		[...html.matchAll(/class="rank[^"]*"[^>]*>([^<]+)</g)].map(
			(match) => match[1],
		),
		["200"],
	);
	assert.doesNotMatch(html, CLASS_CAPTION_PATTERN);
});

it("takes list size, cards shed and drawn, and rungs climbed from the game rules", () => {
	const book = structuredClone(effectiveRules(forest.rules));
	book.games.collect.defaultListEntries = 3;
	book.games["last-card"].queenExtraCount = 3;
	book.games["last-card"].wrongDrawCount = 4;
	book.games.ladder.numberWeight = 2;
	assert.match(shortSheet("collect", book), FILL_PLACES_YOUR_LIST_PATTERN);
	// a special card's line stands beside its row of cards on the rules page
	assert.match(gameCards("last-card", book), CHOOSE_CARDS_DROP_PATTERN);
	// the miss's draw is the table's to ask for; the rules leave it out
	assert.doesNotMatch(shortSheet("last-card", book), TAKE_CARDS_PATTERN);
	// a card's weight is taught beside its row of cards on the rules page
	assert.match(gameCards("ladder", book), NUMBER_CARD_MOVES_YOU_PATTERN);
});
it("each compact sheet shows goal, turn, how to score or place, and how play ends", () => {
	const lessons = {
		"last-card": [
			"rules.last-card.goal",
			"rules.last-card.draw",
			"rules.last-card.fit",
			"rules.last-card.win",
		],
		ladder: [
			"rules.ladder.goal",
			"rules.ladder.choose",
			"rules.ladder.rank",
			"rules.ladder.top",
		],
		collect: [
			"rules.collect.game.goal",
			"rules.collect.turn.play",
			"rules.collect.game.targets",
			"rules.collect.end.win",
		],
		flash: [
			"rules.flash.goal",
			"rules.flash.chooseCard",
			"rules.flash.board",
			"rules.flash.end",
		],
	};
	assert.deepEqual(
		Object.keys(lessons).sort(compareAsText),
		[...config.games].sort(compareAsText),
	);
	for (const [game, keys] of Object.entries(lessons)) {
		const html = shortSheet(game);
		for (const key of keys)
			assert.ok(html.includes(`data-label="${key}"`), `${game} ${key}`);
		{
			const headings = [...html.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map(
				(match) => match[1],
			);
			assert.deepEqual(headings, ["The game", "A turn", "The end"]);
			assert.doesNotMatch(html, OL_PATTERN);
		}
		assert.doesNotMatch(html, DETAILS_PATTERN, game);
	}
});

for (const game of ["last-card", "ladder", "collect"])
	it(`says how seats that finish before play stops are placed in ${game}`, () => {
		const text = shortSheet(game)
			.replace(/<[^>]+>/g, " ")
			.replace(/\s+/g, " ");
		assert.match(text, FINISHERS_SHARE_PLACE);
	});

it("Collect teaches its deal, its turn and its end in a line each", () => {
	const text = shortSheet("collect")
		.replace(/<[^>]+>/g, " ")
		.replace(/\s+/g, " ");
	assert.match(text, EACH_SEAT_GETS_CARDS_PATTERN);
	assert.match(text, RIGHT_SWAPS_DECK_TOP_PATTERN);
	assert.match(text, FILL_YOUR_LIST_FINISH_PATTERN);
});

it("the game rules are independent of optional catalogue text", () => {
	const changed = structuredClone(forest.rules);
	changed.shared = { texts: { goal: "Different shared source." } };
	for (const game of changed.games)
		game.texts = { goal: "Different game source." };
	assert.deepEqual(effectiveRules(changed), effectiveRules(forest.rules));
});

it("rejects reintroducing a separate full sheet to the rule locale", () => {
	assert.deepEqual(ruleSheetProblems(undefined), []);
	assert.match(ruleSheetProblems({}).join("\n"), COMPACT_SECTIONS_ONLY_PATTERN);
});
