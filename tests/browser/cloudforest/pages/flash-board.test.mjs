// Usage:
// Flash's board is a board of cards: each place is the card every game plays with, laid by hand at its own steady tilt, with what the card is
// worth, as the engine reckons it, in its corner. The whole board stands in the window at 1440 and scrolls as the page at 360; a place keeps
// its box as cards are asked.
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { test } from "../../shared/support/register-case.mjs";
import { openTablePreview } from "../support/table-preview.mjs";
import { registerFlashBoardLayoutCases } from "./register-flash-board-layout-cases.mjs";
import { registerFlashClockAndCardCases } from "./register-flash-clock-and-card-cases.mjs";

const READING_PATTERN = /^\d{2,}:\d{2}:\d{2}$/;

const POINTS_PATTERN = /points/i;

readPageInputs();

const BOARD = "?screen=table&game=flash&state=your-turn";

const PHONE = 360;

const DESKTOP = 1440;

const PLACES = 20;

const ROUNDING = 1;

const TARGET_AT_LEAST = 24;

// the ten columns at 76 px the large board used to lay
const FORMER_WIDE_CARD = 76;

const FLASH_POINTS = { low: 100, middle: 200, court: 300, ace: 300 };

// run in the page: each place of the board as laid out (its box without the tilt), what it holds, and where the page can scroll
const readBoard = () => {
	const places = [...document.querySelectorAll(".flash-board > li")];
	const root = document.documentElement;
	const scrollsInside = [];
	for (
		let node = document.querySelector(".flash-board").parentElement;
		node && node !== root;
		node = node.parentElement
	) {
		if (
			/(auto|scroll)/.test(
				getComputedStyle(node).overflowY + getComputedStyle(node).overflowX,
			) &&
			(node.scrollHeight > node.clientHeight + 1 ||
				node.scrollWidth > node.clientWidth + 1)
		) {
			scrollsInside.push(node.className || node.tagName);
		}
	}
	return {
		places: places.map((place) => {
			const card = place.querySelector(".card");
			const box = place.getBoundingClientRect();
			return {
				id: place.dataset.card,
				recordId: place.dataset.recordId,
				x: place.offsetLeft,
				y: place.offsetTop,
				width: place.offsetWidth,
				height: place.offsetHeight,
				card: Boolean(card),
				seal: Boolean(card?.querySelector(".seal")),
				corner:
					card?.querySelector(".corner .rank")?.textContent.trim() ?? null,
				sign: Boolean(card?.querySelector(".corner .sign")),
				area: card?.querySelector(".caption")?.textContent.trim() ?? null,
				captionWidth: card?.querySelector(".caption")?.offsetWidth ?? 0,
				turned: Boolean(place.querySelector(".card-back")),
				button: Boolean(place.querySelector("button")),
				name: place.querySelector("button")?.getAttribute("aria-label") ?? null,
				tilt: place.style.getPropertyValue("--laid-share"),
				inWindow:
					box.left >= 0 &&
					box.right <= innerWidth &&
					box.top >= 0 &&
					box.bottom <= innerHeight,
				target: Math.min(place.offsetWidth, place.offsetHeight),
			};
		}),
		// the family foot stands under the table, below the first screenful; only the table itself must fit the window
		sideways: root.scrollWidth - innerWidth,
		vertical: root.scrollHeight - innerHeight,
		scrollsInside,
		tableOverflow:
			document.querySelector("#table").getBoundingClientRect().bottom +
			scrollY -
			innerHeight,
		plates: [...document.querySelectorAll(".seat .plate")]
			.filter((plate) => plate.checkVisibility())
			.map((plate) => plate.getBoundingClientRect().toJSON()),
		board: document
			.querySelector(".flash-board")
			.getBoundingClientRect()
			.toJSON(),
		captions: [...document.querySelectorAll(".flash-board .caption")].filter(
			(caption) => caption.checkVisibility(),
		).length,
		flights: document.querySelectorAll(".dealing-card").length,
		flightLabels: [
			...document.querySelectorAll(
				".dealing-card :is(.caption,.field [data-label])",
			),
		].filter((label) => label.checkVisibility()).length,
		cardWidth: parseFloat(
			getComputedStyle(document.querySelector("#table")).getPropertyValue(
				"--table-hand-width",
			),
		),
	};
};

const overlap = (a, b) =>
	a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const previewSession = { page: undefined };

test.describe("Flash's board of cards", () => {
	openTablePreview((preview) => {
		previewSession.page = preview;
	});
	registerFlashClockAndCardCases({
		readingPattern: READING_PATTERN,
		board: BOARD,
		readBoard,
		places: PLACES,
		flashPoints: FLASH_POINTS,
		pointsPattern: POINTS_PATTERN,
		phone: PHONE,
		desktop: DESKTOP,
		rounding: ROUNDING,
		overlap,
		liveBindings: previewSession,
	});

	registerFlashBoardLayoutCases({
		board: BOARD,
		desktop: DESKTOP,
		readBoard,
		rounding: ROUNDING,
		formerWideCard: FORMER_WIDE_CARD,
		overlap,
		phone: PHONE,
		targetAtLeast: TARGET_AT_LEAST,
		places: PLACES,
		liveBindings: previewSession,
	});
});
