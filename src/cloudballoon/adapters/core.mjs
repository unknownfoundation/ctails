// The quiz page owns its document and review address.
import { MILLISECONDS_PER_SECOND } from "../../shared/consts/time.mjs";
const NO_SCRIPT = "noscript";
export let reviewParameters;
export let parameters;
export let reviewState;

export const readQuizElement = (selector, root = document) =>
	root.querySelector(selector);
export const listQuizElements = (selector, root = document) => [
	...root.querySelectorAll(selector),
];
export let world;
export let questionCards;
export let end;
export let sound;

let words;
export let rules;
export const formatWord = (key, values = {}) => {
	const entry = words[key];
	if (entry === undefined) throw new Error(`Missing quiz word ${key}`);
	let word;
	if (typeof entry === "string") {
		word = entry;
	} else {
		if (entry.many && values.n !== undefined && Number(values.n) !== 1) {
			word = entry.many;
		} else {
			word = entry.one;
		}
	}
	return word.replace(/\{(\w+)\}/g, (match, slotKey) =>
		slotKey in values ? values[slotKey] : match,
	);
};
export const writeWord = (element, key, values) => {
	if (!element) return;
	element.textContent = formatWord(key, values);
	element.dataset.label = key;
};
export let css;
export const readDurationMilliseconds = (name) => {
	const duration = css.getPropertyValue(name).trim();
	return duration.endsWith("ms")
		? parseFloat(duration)
		: parseFloat(duration) * MILLISECONDS_PER_SECOND;
};

export function readGzipJson(text) {
	const bytes = Uint8Array.from(atob(text), (character) =>
		character.charCodeAt(0),
	);
	const stream = new Blob([bytes])
		.stream()
		.pipeThrough(new DecompressionStream("gzip"));
	return new Response(stream).json();
}

export function startQuizPage(settings, readQuizElements) {
	reviewParameters = settings.params;
	parameters = settings.reviewQuery;
	reviewState = parameters.get(reviewParameters.state);
	if (reviewState === NO_SCRIPT) {
		document.documentElement.className = "script-not-ready";
		return false;
	}
	world = readQuizElement(".world");
	({ questionCards, end } = readQuizElements());
	sound = window.CTales?.balloonSound || {
		play: () => undefined,
		applySoundPreference: () => undefined,
		isOn: () => false,
	};
	words = JSON.parse(readQuizElement("#script-words").textContent);
	rules = JSON.parse(readQuizElement("#rules").textContent);
	css = getComputedStyle(document.documentElement);
	return true;
}
