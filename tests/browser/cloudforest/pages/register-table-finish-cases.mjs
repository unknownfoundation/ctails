import { test } from "../../shared/support/register-case.mjs";
import { openTablePreview } from "../support/table-preview.mjs";
import { openTable, forestIndex } from "../support/table-page.mjs";
import { createTableSetupAndResultsCases } from "./create-table-setup-and-results-cases.mjs";
import { registerTableSetupAndResultsCases } from "./register-table-setup-and-results-cases.mjs";

const prepareSpeech = () => {
	const speech = () => {
		const line = document.querySelector(".owl-line");
		const portrait = line.querySelector("img");
		const next = portrait?.nextElementSibling?.textContent.trim();
		const rows = new Map();
		const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) {
			const node = walker.currentNode;
			for (const word of node.data.matchAll(
				/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu,
			)) {
				const range = document.createRange();
				range.setStart(node, word.index);
				range.setEnd(node, word.index + word[0].length);
				const top = Math.round(range.getBoundingClientRect().top);
				rows.set(top, (rows.get(top) ?? 0) + 1);
			}
		}
		return {
			count: line.querySelectorAll("img").length,
			address: portrait === line.firstElementChild ? next : null,
			text: line.innerText,
			rows: [...rows.values()],
		};
	};

	const corners = () => {
		const found = [];
		const checkCornerPoints = ({ mark, slot, hand, angle }) => {
			const bounds = mark.getBoundingClientRect();
			const style = getComputedStyle(mark);
			const width = mark.offsetWidth ?? parseFloat(style.width);
			const height = mark.offsetHeight ?? parseFloat(style.height);
			const points = [-0.35, 0, 0.35].flatMap((a) =>
				[-0.35, 0, 0.35].map((b) => {
					const x = a * width,
						y = b * height;
					return [
						bounds.x +
							bounds.width / 2 +
							x * Math.cos(angle) -
							y * Math.sin(angle),
						bounds.y +
							bounds.height / 2 +
							x * Math.sin(angle) +
							y * Math.cos(angle),
					];
				}),
			);
			for (const [x, y] of points) {
				const hit = document
					.elementsFromPoint(x, y)
					.map((node) => node.closest(".hand > li"))
					.find((node) => node?.parentElement === hand);
				if (hit)
					found.push({
						card: slot.dataset.card,
						mark: mark.textContent,
						covered: hit !== slot,
					});
			}
		};

		for (const hand of [...document.querySelectorAll(".hand")].filter(
			(seatHand) => seatHand.checkVisibility(),
		)) {
			const cards = [
				...hand.querySelectorAll("li:not(.gone,.drawn):has(.card)"),
			];
			for (const [index, slot] of cards.slice(0, -1).entries()) {
				const box = slot.getBoundingClientRect();
				const next = cards[index + 1].getBoundingClientRect();
				if (next.left >= box.right) continue;
				const angle =
					((parseFloat(getComputedStyle(slot).rotate) || 0) * Math.PI) / 180;
				const marks = [
					slot.querySelector(".effect-figure") ?? slot.querySelector(".rank"),
					slot.querySelector(".corner .sign"),
				];
				for (const mark of marks.filter(
					(paintMark) =>
						paintMark && getComputedStyle(paintMark).clipPath === "none",
				)) {
					checkCornerPoints({ mark, slot, hand, angle });
				}
			}
		}
		return found;
	};
	return { speech, corners };
};

const checkShuffle = ({
	liveBindings,
	heights,
	readTable,
	plateMeasurements,
	open,
	gameAddresses,
	caseHowWorksWhatWhichPattern,
	corners,
	casePlaceLeaderLeadsPattern,
	waitForNoticeDismissal,
	balloonIndex,
	caseThenStartPattern,
	speechStates,
	speech,
	caseInitialCapitalPattern,
	caseRungPattern,
	caseFirstPlacePattern,
}) => {
	const shuffle = () => {
		const deck = document.querySelector(".deck .stack").getBoundingClientRect();
		const pile = document.querySelector(".pile-stack").getBoundingClientRect();
		const layers = [...document.querySelectorAll(".shuffle-card")].map((e) =>
			e.getBoundingClientRect(),
		);
		const plates = [
			...document.querySelectorAll(".seat:not([hidden]) .plate"),
		].map((e) => e.getBoundingClientRect());
		return {
			row: document
				.querySelector(".decks-count")
				.checkVisibility({ visibilityProperty: true }),
			centres: layers.map((r) => Math.round(r.x + r.width / 2)),
			deck: deck.x + deck.width / 2,
			pile: pile.x + pile.width / 2,
			clear: layers.every((r) =>
				plates.every(
					(p) =>
						r.right <= p.left ||
						r.left >= p.right ||
						r.bottom <= p.top ||
						r.top >= p.bottom,
				),
			),
		};
	};
	test.describe("Forest review table", () => {
		openTablePreview((preview) => {
			liveBindings.page = preview;
		});
		const cases = createTableSetupAndResultsCases({
			heights,
			readTable,
			plateMeasurements,
			open,
			gameAddresses,
			howWorksWhatWhichPattern: caseHowWorksWhatWhichPattern,
			corners,
			placeLeaderLeadsPattern: casePlaceLeaderLeadsPattern,
			waitForNoticeDismissal,
			balloonIndex,
			thenStartPattern: caseThenStartPattern,
			liveBindings: Object.defineProperties(
				{},
				{
					page: {
						get: () => {
							return liveBindings.page;
						},
						enumerable: true,
						configurable: true,
					},
				},
			),
		});
		registerTableSetupAndResultsCases({
			...cases,
			gameAddresses,
			open,
			readTable,
			plateMeasurements,
			speechStates,
			speech,
			initialCapitalPattern: caseInitialCapitalPattern,
			rungPattern: caseRungPattern,
			shuffle,
			firstPlacePattern: caseFirstPlacePattern,
		});
	});
};

export const registerTableFinishCases = ({
	howWorksWhatWhichPattern: caseHowWorksWhatWhichPattern,
	placeLeaderLeadsPattern: casePlaceLeaderLeadsPattern,
	thenStartPattern: caseThenStartPattern,
	initialCapitalPattern: caseInitialCapitalPattern,
	rungPattern: caseRungPattern,
	firstPlacePattern: caseFirstPlacePattern,
	liveBindings,
}) => {
	// The measurements use the same review positions a player can open from the catalogue.
	const gameAddresses = [
		"?screen=table&game=last-card&state=your-turn",
		"?screen=table&game=collect&state=your-turn",
		"?screen=table&game=ladder&state=your-turn",
		"?screen=table&game=flash&state=your-turn",
	];
	const speechStates = [
		"?screen=table&game=last-card&state=must-draw",
		"?screen=table&game=last-card&state=question",
		"?screen=table&game=last-card&state=last-round",
		"?screen=table&game=last-card&state=last-deck",
		"?screen=table&game=ladder&state=must-draw",
		"?screen=table&game=ladder&state=rung-up",
	];
	const heights = { 360: 780, 1440: 847 };
	const balloonIndex =
		process.env.FOREST_TEST_ORIGIN || process.env.FOREST_TEST_BUILD
			? new URL("../cloudballoon/index.html", forestIndex)
			: new URL("../../../../dist/cloudballoon/index.html", import.meta.url);

	const readTable = (fn, ...args) =>
		liveBindings.page.js(`(${fn})(...${JSON.stringify(args)})`);
	const open = (query, width) =>
		openTable({
			page: liveBindings.page,
			query,
			width,
			height: heights[width],
		});

	const waitForNoticeDismissal = async () => {
		const plate = document.querySelector(".page-notice");
		for (
			let attempt = 0;
			attempt < 30 && plate.matches(":popover-open");
			attempt++
		) {
			await new Promise((done) => requestAnimationFrame(done));
		}
		return !plate.matches(":popover-open");
	};

	const plateMeasurements = () => {
		return [...document.querySelectorAll(".seat:not([hidden]) .plate")].map(
			(plate) => {
				const box = plate.getBoundingClientRect();
				const rect = (node) => node.getBoundingClientRect();
				const slots = [
					...plate.querySelectorAll(
						".who,.score,.answer-counts,.plate-bar,.hand-toggle,.hand-count",
					),
				].filter((node) => node.checkVisibility() && rect(node).width > 0);
				const faults = [];
				for (const [index, slot] of slots.entries()) {
					const a = rect(slot);
					if (
						a.left < box.left - 1 ||
						a.right > box.right + 1 ||
						(innerWidth === 360 && a.bottom > box.bottom + 1)
					)
						faults.push(`${slot.className} outside`);
					for (const other of slots.slice(index + 1)) {
						const b = rect(other);
						if (
							Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
							Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
						)
							faults.push(`${slot.className} covers ${other.className}`);
					}
				}
				const broken = [...plate.querySelectorAll(".who .name-word")]
					.filter((word) => {
						const range = document.createRange();
						range.selectNodeContents(word);
						return (
							new Set([...range.getClientRects()].map((r) => r.top)).size > 1
						);
					})
					.map((word) => word.textContent);
				return {
					at: plate.closest(".seat").dataset.at,
					faults,
					broken,
					box: [box.x, box.y, box.width, box.height].map(Math.round),
					lines: Math.round(
						rect(plate.querySelector(".points")).height /
							parseFloat(
								getComputedStyle(plate.querySelector(".answer-counts"))
									.lineHeight,
							),
					),
				};
			},
		);
	};
	const { speech, corners } = prepareSpeech();
	checkShuffle({
		liveBindings,
		heights,
		readTable,
		plateMeasurements,
		open,
		gameAddresses,
		caseHowWorksWhatWhichPattern,
		corners,
		casePlaceLeaderLeadsPattern,
		waitForNoticeDismissal,
		balloonIndex,
		caseThenStartPattern,
		speechStates,
		speech,
		caseInitialCapitalPattern,
		caseRungPattern,
		caseFirstPlacePattern,
	});
};
