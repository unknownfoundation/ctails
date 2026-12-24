// The words the script writes, as the page carries them for it, never shown: each word whole, its slots left for the
// script to fill; data-form="many" is the form a count other than one takes.
import { formatSuitWord } from "../shared/suit-words.mjs";
import { listWebSearchAnswerWords } from "../../shared/build/web-search-words.mjs";
import { listAnswerSourceWordKeys } from "../../shared/sources/source-policy.mjs";
import { animals } from "./content.mjs";
import { JOKER_KIND_ID } from "../engine/deck/deck-vocabulary.mjs";
import { config, deck } from "./page-settings.mjs";
import { ownWords, findWord, applyUsedWord } from "./locales.mjs";

// the words, and other words used during play
const more = [
	"set.page",
	"set.of",
	"rules.title",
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
	animals.map((animal) => "review.animals." + animal);

export const selectTableWords = () =>
	buildWordTemplates([
		...Array.from(ownWords(), ([key]) => key).filter(
			(key) =>
				/^(heap|source|effect|flash|ladder|score|collect|end|card)\./.test(
					key,
				) ||
				/^owl\.(detail|receipt)\./.test(key) ||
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
	const [what, when, which, how] = deck.suits;
	const questionKinds = [what, how, when, which];
	const words = buildWordTemplates([
		...Array.from(ownWords(), ([key]) => key).filter((key) =>
			/^(offer|notice|timer|seat|act)\./.test(key),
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
		...questionKinds.map((kind) => "kind." + kind),
		"between.show",
		"review.questionMark",
		"hint.aloud",
		"setup.rungs",
		"setup.services",
		...config.games.map((game) => "game." + game),
		...listAnimalWordKeys(),
		...more,
		...said,
	]);
	return `<script type="application/json" id="words">${JSON.stringify(words).replaceAll("<", "\\u003c")}</script>\n`;
};

function buildWordTemplates(keys) {
	return Object.fromEntries(
		keys.map((key) => {
			applyUsedWord(key);
			const value = findWord(key);
			if (value === undefined)
				throw new Error("Missing Forest locale key " + key);
			return [key, typeof value === "string" ? { one: value } : value];
		}),
	);
}
