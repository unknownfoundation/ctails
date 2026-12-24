const QUESTION = "#question-window";

const move = (type) => `${QUESTION} [data-game-go=${type}]`;

const settledHands = async () => {
	await document.fonts.ready;
	await new Promise((resolve) => requestAnimationFrame(resolve));
	const hands = [...document.querySelectorAll(".hand")];
	await Promise.all(
		hands
			.flatMap((hand) => hand.getAnimations({ subtree: true }))
			.map((animation) => animation.finished.catch(() => undefined)),
	);
};

const shownWaitingHand = (selector) => {
	const seat = document.querySelector(selector);
	return (
		seat.querySelector(".hand-toggle").getAttribute("aria-expanded") ===
			"true" && seat.querySelector(".hand").checkVisibility()
	);
};

const exists = (selector) => Boolean(document.querySelector(selector));

const hidden = (selector) =>
	document.querySelector(selector)?.matches("[hidden],dialog:not([open])") ===
	true;

const shown = (selector) => document.querySelector(selector)?.hidden === false;

const enabled = (selector) =>
	document.querySelector(selector)?.disabled === false;

const pressed = (selector) =>
	document.querySelector(selector)?.getAttribute("aria-pressed") === "true";

// a seat with no card to play sees the deck lit and takes its card by pressing it
const nextHandOrDeck = (hand, key) => {
	return document.querySelector("main").dataset.screen === "end"
		? Boolean(document.querySelector("#end .end-seat-score"))
		: document.querySelector("#question-window").hidden &&
				Boolean(localStorage.getItem(key)) &&
				(document.querySelector("#draw-card")?.hidden === false ||
					document.querySelector(hand)?.closest("ul").inert === false);
};

export {
	QUESTION,
	move,
	settledHands,
	shownWaitingHand,
	exists,
	hidden,
	shown,
	enabled,
	pressed,
	nextHandOrDeck,
};
