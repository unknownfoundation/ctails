// The podium uses the same animals as the table, one figure on each stump.
import { paintPageScreen } from "../../../shared/page-screen.mjs";
import { PAGE_SCREEN } from "../../../consts/game-vocabulary.mjs";
import {
	podiumFigures,
	stumpHeightsSvgUnits,
	STUMP_TOP_SVG_UNITS,
	STUMP_WIDTH_SVG_UNITS,
	STUMP_SHADOW_SVG_UNITS,
	STUMP_X_SVG_UNITS,
	STUMP_FACE_SVG_UNITS,
	STUMP_CENTRE_SVG_UNITS,
	STUMP_RADIUS_SVG_UNITS,
	RING_OUT_SVG_UNITS,
	RING_IN_SVG_UNITS,
	STAR_OFFSET_SVG_UNITS,
	firefliesSvgUnits,
} from "../../../config/podium.mjs";
import { formatTableClock } from "./ending-clock.mjs";
import { renderSourceRow } from "../../../shared/source-topic.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderSourceLinks } from "../../../../shared/sources/source-links.mjs";
import {
	readCardSuit,
	requireCardChoiceLabel,
} from "../../../engine/deck/deck-vocabulary.mjs";

let endDrawings;

export function bindEndingDrawings(drawings) {
	endDrawings = drawings;
}

export function paintEndingVisibility(end, game, seatCount) {
	end.hidden = false;
	end.dataset.engine = game;
	end.dataset.game = game;
	end.dataset.seats = seatCount;
}

export function paintEndingScreen(main) {
	paintPageScreen(main, PAGE_SCREEN.end);
}

function renderFilledDrawing(name, slots) {
	return endDrawings[name].replace(
		/\{\{(\w+)\}\}/g,
		(_match, key) => slots[key],
	);
}

function renderEndFigure(animal, place, first) {
	const figure = podiumFigures[animal];
	const height = stumpHeightsSvgUnits[place - 1];
	const [x, y] = figure.atSvgUnits;
	const renderFigurePart = (id, className = "") =>
		id
			? renderFilledDrawing("place-use", {
					id,
					cls: className ? ` class="${className}"` : "",
				})
			: "";
	const stump = renderFilledDrawing("place-stump", {
		x: STUMP_X_SVG_UNITS,
		w: STUMP_FACE_SVG_UNITS,
		h: height,
		cx: STUMP_CENTRE_SVG_UNITS,
		rx: STUMP_RADIUS_SVG_UNITS,
		top: STUMP_TOP_SVG_UNITS,
		shadow: STUMP_SHADOW_SVG_UNITS,
		ringOut: RING_OUT_SVG_UNITS,
		ringIn: RING_IN_SVG_UNITS,
	});
	const arms = first
		? renderFigurePart(figure.arms, "end-arms-down") +
			renderFigurePart(figure.up, "end-arms-up")
		: renderFigurePart(figure.arms);
	const head = renderFilledDrawing("place-head", {
		x,
		y,
		head: renderFigurePart(`podium-${animal}-head`),
		arms: figure.body ? "" : arms,
		eyes: renderFigurePart(`podium-${animal}-eyes`),
	});
	const star = first
		? renderFilledDrawing("place-star", {
				x: STUMP_CENTRE_SVG_UNITS,
				y: figure.topSvgUnits - STAR_OFFSET_SVG_UNITS,
			})
		: "";
	const flies = first
		? renderFilledDrawing("place-fireflies", firefliesSvgUnits)
		: "";
	const body = figure.body ? renderFigurePart(figure.body) + arms : "";
	const animalDrawing = renderFilledDrawing("place-animal", {
		animal,
		body,
		head,
	});
	return (
		'<svg class="end-figure" aria-hidden="true" viewBox="0 0 ' +
		STUMP_WIDTH_SVG_UNITS +
		" " +
		(STUMP_TOP_SVG_UNITS + height + STUMP_SHADOW_SVG_UNITS) +
		'">' +
		stump +
		animalDrawing +
		star +
		flies +
		"</svg>"
	);
}

function buildEndPortrait(animal, buildTableElement) {
	const image = buildTableElement("img", "end-portrait");
	image.src = `../shared/animals/${animal}.svg`;
	image.alt = "";
	return image;
}

function paintEndSeat({
	seat,
	group,
	unit,
	beat,
	presentation: {
		buildTableElement,
		formatPlaceLabel,
		readTableScene,
		formatWord,
	},
}) {
	const item = buildTableElement("li", "end-seat");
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
	item.innerHTML = renderEndFigure(seat.animal, stump.place, stump.animated);
	const details = buildTableElement("div", "end-seat-details");
	if (group.badge) {
		const label = formatPlaceLabel(group.place, group.seats.length > 1);
		details.append(buildTableElement("span", "visually-hidden", label));
	}
	const totals = buildTableElement("span", "end-seat-totals");
	if (seat.showsRight)
		totals.append(
			buildTableElement(
				"span",
				"end-seat-right",
				formatWord("score.answerTotal", {
					count: seat.right,
					result: formatWord("score.right"),
				}),
			),
		);
	totals.append(
		buildTableElement(
			"span",
			"end-seat-missed",
			formatWord("end.missedTotal", { count: seat.missed }),
		),
		buildTableElement(
			"span",
			"end-seat-time",
			formatWord("end.seatTime", { time: formatTableClock(seat.turnMs) }),
		),
	);
	details.append(
		buildTableElement("b", "end-seat-name", seat.name),
		buildTableElement(
			"span",
			"end-seat-score",
			formatWord(`score.${unit}`, { count: seat.score }, seat.score),
		),
		totals,
	);
	item.append(details);
	return item;
}

function paintEndGroup({ group, unit, split, beat, slots, presentation }) {
	const { buildTableElement, formatPlaceLabel } = presentation;
	const item = buildTableElement("div", "end-place");
	item.dataset.place = group.place;
	if (split) {
		item.dataset.sharedSecond = "";
		item.style.setProperty("--first-shared-slot", Math.min(...slots));
		item.style.setProperty("--last-shared-edge", Math.max(...slots) + 1);
	}
	item.style.setProperty("--end-seats", group.seats.length);
	if (group.badge) {
		const badge = buildTableElement(
			"span",
			"end-place-badge",
			formatPlaceLabel(group.place, group.seats.length > 1),
		);
		badge.setAttribute("aria-hidden", "true");
		item.append(badge);
	}
	const seats = buildTableElement("ol", "end-seat-list");
	seats.setAttribute("role", "list");
	if (!split && slots.length) item.style.setProperty("--award-slot", slots[0]);
	seats.replaceChildren(
		...group.seats.map((seat, index) => {
			const entry = paintEndSeat({ seat, group, unit, beat, presentation });
			if (split) entry.style.setProperty("--award-slot", slots[index]);
			return entry;
		}),
	);
	item.prepend(seats);
	return item;
}

function renderAnswerLinks(card, formatWord, hasWord) {
	return renderSourceRow(card, {
		formatWord,
		hasWord,
		escape: formatHtmlText,
		render: renderSourceLinks,
	});
}

function paintEndMiss(
	miss,
	{ buildTableElement, readMissedCard, formatWord, hasWord },
) {
	const card = readMissedCard(miss.id);
	if (!card) throw new Error(`No missed card ${miss.id}`);
	const item = buildTableElement("li", "end-miss");
	Object.assign(item.dataset, { card: miss.id, seat: miss.seat });
	const heading = buildTableElement("header", "end-miss-head");
	const suit = readCardSuit(card);
	const rank = buildTableElement("span", "end-rank", card.rank);
	rank.dataset.suit = suit;
	rank.insertAdjacentHTML(
		"beforeend",
		'<svg class="sign" aria-hidden="true"><use href="#suit-' +
			suit +
			'"></use></svg>',
	);
	rank.append(
		buildTableElement(
			"span",
			"visually-hidden",
			formatWord(`kind.${card.kind}`),
		),
	);
	heading.append(rank);
	heading.insertAdjacentHTML("beforeend", card.page.tile);
	heading.append(buildTableElement("b", "", card.page.service));
	const by = buildTableElement(
		"p",
		"end-miss-by",
		formatWord(miss.count > 1 ? "end.missedByMultiple" : "end.missedBy", {
			name: miss.name,
			count: miss.count,
		}),
	);
	by.prepend(buildEndPortrait(miss.animal, buildTableElement));
	const { ask, clue } = card.page.prompt;
	const answer = buildTableElement(
		"p",
		"end-miss-answer",
		formatWord("verdict.answer"),
	);
	answer.append(
		buildTableElement(
			"b",
			"",
			card.right
				.map((id) => requireCardChoiceLabel(card, id))
				.join(formatWord("question.mark")),
		),
	);
	item.append(
		heading,
		by,
		buildTableElement(
			"p",
			"end-miss-question",
			[ask, clue].filter(Boolean).join(" "),
		),
		answer,
	);
	item.insertAdjacentHTML(
		"beforeend",
		renderAnswerLinks(card, formatWord, hasWord),
	);
	return item;
}

export function paintEndReport({
	end,
	tablePosition,
	result,
	readTiming,
	presentation,
}) {
	const {
		groups,
		unit,
		heading,
		misses,
		awardColumns,
		activeMs: activeMilliseconds,
		completedTurns,
	} = result;
	const {
		readTableScene,
		buildOwlLineParts,
		formatWord,
		formatGameName,
		findElement,
	} = presentation;
	findElement(".end-time", end).textContent = formatWord("end.activeTime", {
		time: formatTableClock(activeMilliseconds),
	});
	const turns = findElement(".end-turns", end);
	if (turns)
		turns.textContent = formatWord(
			"end.turns",
			{ count: completedTurns },
			completedTurns,
		);
	const leaders = groups[0].seats;
	const endingPrompt = readTableScene().endOwl;
	const { name, score } = leaders[0];
	findElement(".end-owl", end).replaceChildren(
		...buildOwlLineParts({
			tablePosition,
			prompt: endingPrompt,
			fields: { name, score },
			actor: leaders[0].id,
		}),
	);
	const winner = findElement(".end-winner", end);
	winner.textContent = formatWord(heading.key, heading.fields);
	winner.hidden = false;
	findElement(".end-game", end).textContent = formatGameName(
		tablePosition.game,
	);
	const places = findElement(".end-places", end);
	const { timing, beats } = readTiming(groups);
	places.toggleAttribute("data-one-winner", leaders.length === 1);
	places.style.setProperty("--award-columns", awardColumns);
	places.replaceChildren(
		...groups.map((group, index) => {
			const beat = beats[index];
			return paintEndGroup({
				group,
				unit,
				split: group.split,
				beat,
				slots: group.slots,
				presentation,
			});
		}),
	);
	findElement(".end-misses", end).hidden = misses.length === 0;
	findElement(".missed", end).replaceChildren(
		...misses.map((miss) => paintEndMiss(miss, presentation)),
	);
	return timing;
}
