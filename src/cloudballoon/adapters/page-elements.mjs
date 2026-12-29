import {
	RULES_ID,
	SCRIPT_NOT_READY,
	SCRIPT_WORDS_ID,
	WORLD_CLASS,
} from "../consts/quiz-page-selectors.mjs";
import { writeQuizWords } from "./script-words.mjs";
import { bindSoundCues } from "./sound-cues.mjs";
import { bindTokenReads } from "./token-reads.mjs";

export let world;

export let questionCards;

export let end;

export const readQuizElement = (selector, root = document) =>
	root.querySelector(selector);

export const listQuizElements = (selector, root = document) => [
	...root.querySelectorAll(selector),
];

export const buildQuizElement = (tag) => document.createElement(tag);

export const writeQuizTitle = (title) => {
	document.title = title;
};

export const scrollQuizToTop = () => window.scrollTo({ top: 0 });

export const focusQuizHeading = (element) =>
	element.focus({ preventScroll: true });

export const scrollQuizIntoView = (element) =>
	element.scrollIntoView({ block: "nearest" });

const resolveOrdinaryOpening = () => ({ isScripted: true });

// The opening is resolved inside the one call that comes before the keys, so a page whose script stays out binds none of them.
export const writeQuizPageBindings = (
	readQuizElements,
	resolveOpening = resolveOrdinaryOpening,
) => {
	const opening = resolveOpening();
	if (!opening.isScripted) {
		document.documentElement.className = SCRIPT_NOT_READY;
		return null;
	}
	world = readQuizElement(`.${WORLD_CLASS}`);
	({ questionCards, end } = readQuizElements());
	bindSoundCues();
	writeQuizWords(
		JSON.parse(readQuizElement(`#${SCRIPT_WORDS_ID}`).textContent),
		JSON.parse(readQuizElement(`#${RULES_ID}`).textContent),
	);
	bindTokenReads();
	return opening;
};
