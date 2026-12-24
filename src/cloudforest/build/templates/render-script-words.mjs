// Carry word templates with the page so live play can fill slots and choose the count's form.
import { formatScriptJson } from "../../../shared/build/format-script-json.mjs";
import { listWebSearchAnswerWords } from "../../../shared/build/web-search-words.mjs";
import { listAnswerSourceWordKeys } from "../../../shared/sources/source-policy.mjs";
import { JOKER_KIND_ID } from "../../consts/deck-vocabulary.mjs";
import { SCRIPT_WORDS_ID } from "../../consts/page-markup.mjs";
import { formatSuitWord } from "../../shared/suit-words.mjs";
import { animals } from "../content/content.mjs";
import { applyUsedWord, findWord, ownWords } from "../content/locales.mjs";
import { config, deck } from "../content/page-settings.mjs";

const tableWordKeyPattern =
	/^(heap|source|effect|flash|ladder|score|collect|end|card)\./;

const owlDetailReceiptKeyPattern = /^owl\.(detail|receipt)\./;

const scriptWordKeyPattern = /^(offer|notice|timer|seat|act)\./;

// the words, and other words used during play
const extraWordKeys = [
	"set.page",
	"set.of",
	"setup.drawAnimal",
	"areas.short",
	"setup.portraitTaken",
	"setup.portraitHeld",
];

// what a screen reader is told of a card, and the page's title as the screen changes
const said = [
	"announce.card",
	"announce.cardCaption",
	"site.tabTitle",
	"announce.lifted",
	"site.name",
	"site.title",
	"setup.stepGame",
];

const listAnimalWordKeys = () =>
	animals.map((animal) => `review.animals.${animal}`);

const buildWordTemplates = (keys) => {
	return Object.fromEntries(
		keys.map((key) => {
			applyUsedWord(key);
			const value = findWord(key);
			if (value === undefined)
				throw new Error(`Missing Forest locale key ${key}`);
			return [key, typeof value === "string" ? { one: value } : value];
		}),
	);
};

export const selectTableWords = () =>
	buildWordTemplates([
		...Array.from(ownWords(), ([key]) => key).filter(
			(key) =>
				tableWordKeyPattern.test(key) ||
				owlDetailReceiptKeyPattern.test(key) ||
				key.startsWith("review.sign.") ||
				key === "review.figure",
		),
		...listAnimalWordKeys(),
		...new Set([...listAnswerSourceWordKeys(), ...listWebSearchAnswerWords()]),
		"deck.slotCount",
		"clock.decksLeft",
		"clock.decksOf",
		"clock.lastDeck",
		"announce.turn",
		"link.section",
		"verdict.missed",
		"verdict.lateRule",
		"verdict.specialMiss",
		"verdict.ask",
		"cover.back",
		"cover.slept",
	]);

export const renderScriptWords = () => {
	// Question words use their own order in the page record.
	const questionKinds = deck.playSuits.map(
		(suit) => deck.questionSuitByPrintedSuit[suit],
	);
	const words = buildWordTemplates([
		...Array.from(ownWords(), ([key]) => key).filter((key) =>
			scriptWordKeyPattern.test(key),
		),
		"setup.aloud",
		"common.choose",
		"common.newTab",
		"common.awsPage",
		"verdict.right",
		"verdict.wrong",
		"question.choices",
		"question.pickCount",
		"question.picksFull",
		"question.mark",
		"verdict.answer",
		"verdict.noAnswer",
		"verdict.said",
		"timer.toAnswer",
		...[...deck.suits, ...deck.playSuits, JOKER_KIND_ID].map(formatSuitWord),
		...questionKinds.map((kind) => `kind.${kind}`),
		"review.questionMark",
		"hint.aloud",
		"setup.rungs",
		"setup.services",
		...config.games.map((game) => `game.${game}`),
		...listAnimalWordKeys(),
		...extraWordKeys,
		...said,
	]);
	return `<script type="application/json" id="${SCRIPT_WORDS_ID}">${formatScriptJson(words)}</script>\n`;
};
