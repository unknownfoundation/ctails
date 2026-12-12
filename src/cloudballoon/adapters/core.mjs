// The quiz page owns its document and review address.
import { MS_PER_SECOND } from "../engine/answer-clock.mjs";
export const LENGTH_CHOICES = ".len-choices:not(.time-choices)";
export const TIME_CHOICES = ".time-choices";
export const SIGNAL_LOG = ".signal-log";
export const STEM = ".stem";
export const TIMER = ".timer";
export const SETUP_DIALOG = "#d-set";
export const ANSWER = ".answer";
export const CHOICES = ".choices";
export const CHOICE = ".choice";
export const CONFIRM_TWO = ".confirm-two";
export const CONFIRM_WORD = ".confirm-two > span";
export const NEXT = ".next";
export const NEXT_WORD = ".next > span";
export const QUIZ_ICONS = ".qz-icons";
export const A_HREF = "a[href]";
const NO_SCRIPT = "noscript";
export let PARAM;
export let params;
export let frozen;

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [
	...root.querySelectorAll(selector),
];
export let world;
export let questionCards;
export let end;
export let sound;

let WORDS;
export let RULES;
export const say = (key, values = {}) => {
	const entry = WORDS[key];
	if (entry === undefined) throw new Error("Missing quiz word " + key);
	const word =
		typeof entry === "string"
			? entry
			: entry.many && values.n !== undefined && Number(values.n) !== 1
				? entry.many
				: entry.one;
	return word.replace(/\{(\w+)\}/g, (match, key) =>
		key in values ? values[key] : match,
	);
};
export const put = (el, key, values) => {
	if (!el) return;
	el.textContent = say(key, values);
	el.dataset.label = key;
};
export let css;
export const readDurationMs = (name) => {
	const duration = css.getPropertyValue(name).trim();
	return duration.endsWith("ms")
		? parseFloat(duration)
		: parseFloat(duration) * MS_PER_SECOND;
};

export function readGzipJson(text) {
	const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
	const stream = new Blob([bytes])
		.stream()
		.pipeThrough(new DecompressionStream("gzip"));
	return new Response(stream).json();
}

export function initializeQuizPage(settings) {
	PARAM = settings.params;
	params = settings.reviewQuery;
	frozen = params.get(PARAM.state);
	if (frozen === NO_SCRIPT) {
		document.documentElement.className = "no-js";
		return false;
	}
	world = $(".world");
	questionCards = $$(".question");
	end = $("#end");
	sound = window.CTales?.balloonSound || {
		play() {},
		set() {},
		isOn: () => false,
	};
	WORDS = JSON.parse($("#script-words").textContent);
	RULES = JSON.parse($("#rules").textContent);
	css = getComputedStyle(document.documentElement);
	return true;
}
