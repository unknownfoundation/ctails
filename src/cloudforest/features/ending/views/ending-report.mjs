// The podium uses the same animals as the table, one figure on each stump.
import { paintPageScreen } from "../../../shared/page-screen.mjs";
import { PAGE_SCREEN } from "../../../consts/game-vocabulary.mjs";
import {
	PODIUM_FIGURES,
	STUMP_HEIGHTS,
	STUMP_TOP,
	STUMP_WIDTH,
	STUMP_SHADOW,
	STUMP_X,
	STUMP_FACE,
	STUMP_CENTRE,
	STUMP_RADIUS,
	RING_OUT,
	RING_IN,
	STAR_OFFSET,
	FIREFLIES,
} from "../../../config/podium.mjs";
import { tableClock } from "./ending-clock.mjs";
import { answerSourceRow } from "../../../shared/source-topic.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderSourceLinks } from "../../../../shared/sources/source-links.mjs";
import {
	readCardSuit,
	cardChoiceLabel,
} from "../../../engine/deck/deck-vocabulary.mjs";

let endDrawings;

export function setEndingDrawings(drawings) {
	endDrawings = drawings;
}

export function revealEnding(end, game, seatCount) {
	end.hidden = false;
	end.dataset.engine = game;
	end.dataset.game = game;
	end.dataset.seats = seatCount;
}

export function enterEndingScreen(main) {
	paintPageScreen(main, PAGE_SCREEN.end);
}

function fillDrawing(name, slots) {
	return endDrawings[name].replace(/\{\{(\w+)\}\}/g, (_, key) => slots[key]);
}

function endFigure(animal, place, first) {
	const figure = PODIUM_FIGURES[animal];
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

function endPortrait(animal, playElement) {
	const image = playElement("img", "end-portrait");
	image.src = "../shared/animals/" + animal + ".svg";
	image.alt = "";
	return image;
}

function paintEndSeat(
	seat,
	group,
	unit,
	beat,
	{ playElement, placeLabel, readTableScene, word },
) {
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
	const stump = readTableScene().stumps.find((row) => row.seat === seat.id);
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

function paintEndGroup(group, unit, split, beat, slots, presentation) {
	const { playElement, placeLabel } = presentation;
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
			const entry = paintEndSeat(seat, group, unit, beat, presentation);
			if (split) entry.style.setProperty("--award-slot", slots[index]);
			return entry;
		}),
	);
	item.prepend(seats);
	return item;
}

function answerLinks(card, word, knowsWord) {
	return answerSourceRow(card, {
		word,
		knowsWord,
		escape: formatHtmlText,
		render: renderSourceLinks,
	});
}

function paintEndMiss(miss, { playElement, readMissedCard, word, knowsWord }) {
	const card = readMissedCard(miss.id);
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
	by.prepend(endPortrait(miss.animal, playElement));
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
	item.insertAdjacentHTML("beforeend", answerLinks(card, word, knowsWord));
	return item;
}

export function paintEndReport(
	end,
	tablePosition,
	result,
	readTiming,
	presentation,
) {
	const {
		groups,
		unit,
		heading,
		misses,
		awardColumns,
		activeMs,
		completedTurns,
	} = result;
	const { readTableScene, owlLineParts, word, gameName, $ } = presentation;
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
	const endingPrompt = readTableScene().endOwl;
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
	const { timing, beats } = readTiming(groups);
	places.toggleAttribute("data-one-winner", leaders.length === 1);
	places.style.setProperty("--award-columns", awardColumns);
	places.replaceChildren(
		...groups.map((group, index) => {
			const beat = beats[index];
			return paintEndGroup(
				group,
				unit,
				group.split,
				beat,
				group.slots,
				presentation,
			);
		}),
	);
	$(".end-misses", end).hidden = misses.length === 0;
	$(".missed", end).replaceChildren(
		...misses.map((miss) => paintEndMiss(miss, presentation)),
	);
	return timing;
}
