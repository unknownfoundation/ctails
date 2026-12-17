// The podium uses the same animals as the table, one figure on each stump.
import { playElement } from "../../table/managers/question-window.mjs";
import { tableScene } from "../../table/managers/table-painting.mjs";
import { placeLabel } from "../../table/managers/seats.mjs";
import { word, knowsWord, gameName } from "../../../adapters/script-words.mjs";
import { tableClock } from "../../../shared/table-clock.mjs";
import { answerSourceRow } from "../../../shared/source-topic.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderSourceLinks } from "../../../../shared/sources/source-links.mjs";
import { playingCards, playName } from "../../table/managers/table-opening.mjs";
import {
	readCardSuit,
	cardChoiceLabel,
} from "../../../engine/deck/deck-vocabulary.mjs";
import { end, $, pageDocument, main } from "../../../board-page.mjs";
import { owlLineParts } from "../../table/managers/owl-prompt.mjs";
import { readEnding } from "./ending-summary.mjs";
import { showPartError, showGameProblem } from "../../../adapters/parts.mjs";
import { loadEnd } from "../../table/managers/table-parts.mjs";
import {
	END_AGAIN,
	END_OTHER,
	END_HEADING,
} from "../../../consts/table-markup.mjs";
import {
	replayPosition,
	returnToGameChoice,
} from "../../table/managers/table-leaving.mjs";
import { focusPlay } from "../../table/managers/focus.mjs";

let cancelEndCeremonyTimers;
let endAwardTiming;
let selectAwardBeat;
let startEndCeremony;

export function connectEnding({
	cancelEndCeremonyTimers: cancelEndCeremonyTimersInput,
	endAwardTiming: endAwardTimingInput,
	selectAwardBeat: selectAwardBeatInput,
	startEndCeremony: startEndCeremonyInput,
}) {
	cancelEndCeremonyTimers = cancelEndCeremonyTimersInput;
	endAwardTiming = endAwardTimingInput;
	selectAwardBeat = selectAwardBeatInput;
	startEndCeremony = startEndCeremonyInput;
}

const FIG_RACCOON = {
	at: [34, 52],
	body: "w-raccoon-body",
	arms: "w-arms",
	up: "w-arms-up",
	top: 60,
};
const FIG_BADGER = {
	at: [34, 52],
	body: "w-badger-body",
	arms: "w-arms",
	up: "w-arms-up",
	top: 70,
};
const FIG_BEAR = {
	at: [34, 52],
	body: "w-bear-body",
	arms: "w-bear-arms",
	up: "w-bear-arms-up",
	top: 62,
};
const FIG_FOX = {
	at: [34, 52],
	body: "w-fox-body",
	arms: "w-arms",
	up: "w-arms-up",
	top: 55,
};
const FIG_FROG = {
	at: [34, 52],
	body: "w-frog-body",
	arms: "w-frog-arms",
	up: "w-frog-arms-up",
	top: 72,
};
const FIG_HARE = {
	at: [34, 52],
	body: "w-hare-body",
	arms: "w-arms",
	up: "w-arms-up",
	top: 54,
};
const FIG_OWL = {
	at: [34, 52],
	body: "w-owl-body",
	arms: "w-owl-arms",
	up: "w-owl-arms-up",
	top: 58,
};
const FIG_HEDGEHOG = {
	at: [32, 108],
	body: "",
	arms: "w-hedgehog-arms",
	up: "w-hedgehog-arms-up",
	top: 113,
};
const FIG_HERON = {
	at: [26, 52],
	body: "",
	arms: "w-heron-arms",
	up: "w-heron-arms-up",
	top: 72,
};
const FIG_SNAIL = {
	at: [34, 122],
	body: "",
	arms: "w-snail-arms",
	up: "w-snail-arms-up",
	top: 138,
};
const WHOLE = {
	raccoon: FIG_RACCOON,
	badger: FIG_BADGER,
	bear: FIG_BEAR,
	fox: FIG_FOX,
	frog: FIG_FROG,
	hare: FIG_HARE,
	owl: FIG_OWL,
	hedgehog: FIG_HEDGEHOG,
	heron: FIG_HERON,
	snail: FIG_SNAIL,
};
const STUMP_HEIGHTS = [120, 84, 60, 40];
const STUMP_TOP = 188;
const STUMP_WIDTH = 140;
const STUMP_SHADOW = 6;
const STUMP_X = 14;
const STUMP_FACE = 112;
const STUMP_CENTRE = 70;
const STUMP_RADIUS = 56;
const RING_OUT = 40;
const RING_IN = 22;
const STAR_OFFSET = 16;
const FIREFLIES = { y1: 130, x2: 122, y2: 116, y3: 88, x4: 128, y4: 76 };
export const THREE_WINNERS = 3;
export const FOUR_WINNERS = 4;
let endDrawings;

export function finishEndCeremony() {
	end.classList.remove("end-animated");
	cancelEndCeremonyTimers();
}

export async function showPlayReport(
	tablePosition,
	animateEnd = true,
	retrying = false,
) {
	const names = Object.fromEntries(
		tablePosition.seats.map((row) => [row.id, playName(row.id)]),
	);
	const result = readEnding(tablePosition, names);
	if (!result) return;
	if (!end) {
		try {
			await loadEnd();
		} catch (error) {
			if (retrying) throw error;
			const retry = () => showPlayReport(tablePosition, animateEnd, true);
			showPartError(error, showPlayReport, retry);
			return;
		}
	}
	const timing = paintEndReport(tablePosition, result, animateEnd);
	pageDocument.getElementById(END_AGAIN).onclick = (event) => {
		event.preventDefault();
		replayPosition().catch((error) =>
			showPartError(error, replayPosition, replayPosition),
		);
	};
	pageDocument.getElementById(END_OTHER).onclick = (event) => {
		event.preventDefault();
		returnToGameChoice().catch(showGameProblem);
	};
	end.hidden = false;
	end.dataset.engine = tablePosition.game;
	end.dataset.game = tablePosition.game;
	end.dataset.seats = tablePosition.seats.length;
	finishEndCeremony();
	main.dataset.screen = "end";
	if (timing)
		startEndCeremony(timing, result.groups.length, result.winners.length > 0);
	window.scrollTo({ top: 0, behavior: "instant" });
	focusPlay(pageDocument.getElementById(END_HEADING));
}

export function setEndingDrawings(drawings) {
	endDrawings = drawings;
}

function fillDrawing(name, slots) {
	return endDrawings[name].replace(/\{\{(\w+)\}\}/g, (_, key) => slots[key]);
}

function endFigure(animal, place, first) {
	const figure = WHOLE[animal];
	const height = STUMP_HEIGHTS[place - 1];
	const [x, y] = figure.at;
	const part = (id, cls = "") =>
		id
			? fillDrawing("place-use", { id, cls: cls ? ' class="' + cls + '"' : "" })
			: "";
	const stump = fillDrawing("place-stump", {
		x: STUMP_X,
		w: STUMP_FACE,
		h: height,
		cx: STUMP_CENTRE,
		rx: STUMP_RADIUS,
		top: STUMP_TOP,
		shadow: STUMP_SHADOW,
		ringOut: RING_OUT,
		ringIn: RING_IN,
	});
	const arms = first
		? part(figure.arms, "end-arms-down") + part(figure.up, "end-arms-up")
		: part(figure.arms);
	const head = fillDrawing("place-head", {
		x,
		y,
		head: part("w-" + animal + "-head"),
		arms: figure.body ? "" : arms,
		eyes: part("w-" + animal + "-eyes"),
	});
	const star = first
		? fillDrawing("place-star", {
				x: STUMP_CENTRE,
				y: figure.top - STAR_OFFSET,
			})
		: "";
	const flies = first ? fillDrawing("place-fireflies", FIREFLIES) : "";
	const body = figure.body ? part(figure.body) + arms : "";
	const animalDrawing = fillDrawing("place-animal", { animal, body, head });
	return (
		'<svg class="end-figure" aria-hidden="true" viewBox="0 0 ' +
		STUMP_WIDTH +
		" " +
		(STUMP_TOP + height + STUMP_SHADOW) +
		'">' +
		stump +
		animalDrawing +
		star +
		flies +
		"</svg>"
	);
}

function endPortrait(animal) {
	const image = playElement("img", "end-portrait");
	image.src = "../shared/animals/" + animal + ".svg";
	image.alt = "";
	return image;
}

function paintEndSeat(seat, group, unit, beat) {
	const item = playElement("li", "end-seat");
	Object.assign(item.dataset, {
		seat: seat.id,
		animal: seat.animal,
		place: group.place,
		score: seat.score,
		right: seat.right,
	});
	if (beat) {
		item.style.setProperty("--award-at", beat.at);
		item.style.setProperty("--award-length", beat.length);
	}
	const stump = tableScene.stumps.find((row) => row.seat === seat.id);
	item.toggleAttribute("data-cheers", stump.animated);
	item.innerHTML = endFigure(seat.animal, stump.place, stump.animated);
	const details = playElement("div", "end-seat-details");
	if (group.badge) {
		const label = placeLabel(group.place, group.seats.length > 1);
		details.append(playElement("span", "visually-hidden", label));
	}
	const totals = playElement("span", "end-seat-totals");
	if (seat.showsRight)
		totals.append(
			playElement(
				"span",
				"end-seat-right",
				word("score.answerTotal", {
					count: seat.right,
					result: word("score.right"),
				}),
			),
		);
	totals.append(
		playElement(
			"span",
			"end-seat-missed",
			word("end.missedTotal", { count: seat.missed }),
		),
		playElement(
			"span",
			"end-seat-time",
			word("end.seatTime", { time: tableClock(seat.turnMs) }),
		),
	);
	details.append(
		playElement("b", "end-seat-name", seat.name),
		playElement(
			"span",
			"end-seat-score",
			word("score." + unit, { count: seat.score }, seat.score),
		),
		totals,
	);
	item.append(details);
	return item;
}

function paintEndGroup(group, unit, split, beat, slots) {
	const item = playElement("div", "end-place");
	item.dataset.place = group.place;
	if (split) {
		item.dataset.sharedSecond = "";
		item.style.setProperty("--first-shared-slot", Math.min(...slots));
		item.style.setProperty("--last-shared-edge", Math.max(...slots) + 1);
	}
	item.style.setProperty("--end-seats", group.seats.length);
	if (group.badge) {
		const badge = playElement(
			"span",
			"end-place-badge",
			placeLabel(group.place, group.seats.length > 1),
		);
		badge.setAttribute("aria-hidden", "true");
		item.append(badge);
	}
	const seats = playElement("ol", "end-seat-list");
	seats.setAttribute("role", "list");
	if (!split && slots.length) item.style.setProperty("--award-slot", slots[0]);
	seats.replaceChildren(
		...group.seats.map((seat, index) => {
			const entry = paintEndSeat(seat, group, unit, beat);
			if (split) entry.style.setProperty("--award-slot", slots[index]);
			return entry;
		}),
	);
	item.prepend(seats);
	return item;
}

function answerLinks(card) {
	return answerSourceRow(card, {
		word,
		knowsWord,
		escape: formatHtmlText,
		render: renderSourceLinks,
	});
}

function paintEndMiss(miss) {
	const card = playingCards.get(miss.id);
	if (!card) throw new Error("No missed card " + miss.id);
	const item = playElement("li", "end-miss");
	Object.assign(item.dataset, { card: miss.id, seat: miss.seat });
	const heading = playElement("header", "end-miss-head");
	const suit = readCardSuit(card);
	const rank = playElement("span", "end-rank", card.rank);
	rank.dataset.suit = suit;
	rank.insertAdjacentHTML(
		"beforeend",
		'<svg class="sign" aria-hidden="true"><use href="#s-' +
			suit +
			'"></use></svg>',
	);
	rank.append(
		playElement("span", "visually-hidden", word("kind." + card.kind)),
	);
	heading.append(rank);
	heading.insertAdjacentHTML("beforeend", card.page.tile);
	heading.append(playElement("b", "", card.page.service));
	const by = playElement(
		"p",
		"end-miss-by",
		word(miss.count > 1 ? "end.missedByMultiple" : "end.missedBy", {
			name: miss.name,
			count: miss.count,
		}),
	);
	by.prepend(endPortrait(miss.animal));
	const { ask, clue } = card.page.prompt;
	const answer = playElement("p", "end-miss-answer", word("verdict.answer"));
	answer.append(
		playElement(
			"b",
			"",
			card.right
				.map((id) => cardChoiceLabel(card, id))
				.join(word("question.mark")),
		),
	);
	item.append(
		heading,
		by,
		playElement(
			"p",
			"end-miss-question",
			[ask, clue].filter(Boolean).join(" "),
		),
		answer,
	);
	item.insertAdjacentHTML("beforeend", answerLinks(card));
	return item;
}

function paintEndReport(tablePosition, result, animateEnd) {
	const {
		groups,
		unit,
		heading,
		misses,
		awardColumns,
		activeMs,
		completedTurns,
	} = result;
	$(".end-time", end).textContent = word("end.activeTime", {
		time: tableClock(activeMs),
	});
	const turns = $(".end-turns", end);
	if (turns)
		turns.textContent = word(
			"end.turns",
			{ count: completedTurns },
			completedTurns,
		);
	const leaders = groups[0].seats;
	const endingPrompt = tableScene.endOwl;
	const { name, score } = leaders[0];
	$(".end-owl", end).replaceChildren(
		...owlLineParts(
			tablePosition,
			endingPrompt,
			{ name, score },
			leaders[0].id,
		),
	);
	const winner = $(".end-winner", end);
	winner.textContent = word(heading.key, heading.fields);
	winner.hidden = false;
	$(".end-game", end).textContent = gameName(tablePosition.game);
	const places = $(".end-places", end);
	const timing = animateEnd ? endAwardTiming(groups) : null;
	places.toggleAttribute("data-one-winner", leaders.length === 1);
	places.style.setProperty("--award-columns", awardColumns);
	places.replaceChildren(
		...groups.map((group, index) => {
			const beat = selectAwardBeat(timing, groups.length - index - 1);
			return paintEndGroup(group, unit, group.split, beat, group.slots);
		}),
	);
	$(".end-misses", end).hidden = misses.length === 0;
	$(".missed", end).replaceChildren(...misses.map(paintEndMiss));
	return timing;
}
