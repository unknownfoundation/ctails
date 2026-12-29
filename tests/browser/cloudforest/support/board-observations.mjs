// The accepted Forest board's dimensions and live controls at each review address.
import { readSourceRecord } from "../../../../src/shared/build/source-record.mjs";
import { buildSourceFileReader } from "../../../../src/shared/build/source-files.mjs";
import { checkForestBoardPresentation } from "./forest-board-presentation.mjs";

const tableLayout = readSourceRecord(
	buildSourceFileReader().read(
		"src/cloudforest/config/table-layout/table.mjs",
		"utf8",
	),
);

const PHONE_WIDTH = 360;

const DESKTOP_WIDTH = 1440;

const MAX_SEATS = 4;

const CROW_FACE_SIZES = [136, 96, 80];

const CROW_ART_SHARE = 0.62;

const FLASH_BOARD_SIZE = 20;

const OWL_LINE_WIDTH = 264;

const PAUSE_TOOL_COUNT = 3;

const TILT_REACH = 6;

const SERVICE_FRAME_RADIUS = 6;

// the lantern's one flat ellipse (width, height at the pool's height share), its colour, the hand's pool colour, the shade
const LANTERN_LIGHTS = [190, 190 * 0.61, 0.22, 0.22, 0.26];

const RIM_SHARE = 0.05;

const INDEX_GAP = 3;

const COLLECT_COUNT = 6;

const COLLECT_WIDTH = 96;

const PHONE_RAIL = 336;

const PHONE_STEP = 40;

const SUIT_WINDOW = 324;

const SUIT_COUNT = 4;

const SUIT_KEY = 64;

const SUIT_GAP = 12;

const RULE_PHONE_WIDTH = 328;

const OWL_WIDE = 112;

const OWL_PHONE = 88;

const OWL_CLEAR = 32;

const BOARD_WIDTHS = [PHONE_WIDTH, DESKTOP_WIDTH];

const REQUIRED_BOARD_OBSERVATIONS = {
	"cloudforest/index.html?screen=table&game=last-card&state=your-turn": [
		"turn-light-fits-hand",
		"stock-count-and-pile-mark",
		"owl-play-line",
	],
	"cloudforest/index.html?screen=table&game=last-card&state=your-turn&seats=2":
		["turn-light-fits-hand", "stock-count-and-pile-mark"],
	"cloudforest/index.html?screen=table&game=last-card&state=your-turn&seats=3":
		["turn-light-fits-hand", "stock-count-and-pile-mark"],
	"cloudforest/index.html?screen=table&game=last-card&state=joker-ready": [
		"owl-play-line",
	],
	"cloudforest/index.html?screen=table&game=ladder&state=your-turn": [
		"owl-play-line",
	],
	"cloudforest/index.html?screen=table&game=last-card&state=suit-choice": [
		"crow-art-proportions",
		"suit-window-and-keys",
		"suit-choice-prompt",
	],
	"cloudforest/index.html?screen=table&game=last-card&state=question": [
		"question-shadow-and-overlay",
	],
	"cloudforest/index.html?screen=end&game=last-card&awards=given": [
		"podium-order-and-actions",
	],
	"cloudforest/index.html?screen=table&game=last-card&state=question&pause=pressed":
		[
			"pause-owl-and-clock",
			"pause-bubble-placement",
			"pause-actions",
			"play-on-words",
		],
};

const FOREST_BOARD = Object.freeze({
	phone: PHONE_WIDTH,
	maxSeats: MAX_SEATS,
	crowFaceSizes: CROW_FACE_SIZES,
	crowArtShare: CROW_ART_SHARE,
	lights: LANTERN_LIGHTS,
	rimShare: RIM_SHARE,
	indexGap: INDEX_GAP,
	collectCount: COLLECT_COUNT,
	collectWidth: COLLECT_WIDTH,
	phoneRail: PHONE_RAIL,
	phoneStep: PHONE_STEP,
	flashSlots: FLASH_BOARD_SIZE,
	lineWidth: OWL_LINE_WIDTH,
	pauseToolCount: PAUSE_TOOL_COUNT,
	tiltReach: TILT_REACH,
	serviceFrameRadius: SERVICE_FRAME_RADIUS,
	suitWindow: SUIT_WINDOW,
	suitCount: SUIT_COUNT,
	suitKey: SUIT_KEY,
	suitGap: SUIT_GAP,
	rulesPhone: RULE_PHONE_WIDTH,
	turnLight: tableLayout.turnLight,
	turnCardShare: tableLayout.turnCardShare,
	owlWide: OWL_WIDE,
	owlPhone: OWL_PHONE,
	owlClear: OWL_CLEAR,
});

const forestBoardMeasures = (address, board, checkPresentation) => {
	const query = new URL(address, location.href).searchParams;
	const state = query.get("state");
	const game = query.get("game") ?? "last-card";
	const screen = query.get("screen");
	const phone = innerWidth === board.phone;
	const seatCount = Number(query.get("seats") ?? board.maxSeats);
	const rows = [];
	const check = (id, holds, measured) =>
		rows.push({ id, holds: Boolean(holds), measured });
	const find = (selector) => document.querySelector(selector);
	const all = (selector) => [...document.querySelectorAll(selector)];
	const box = (element) => element.getBoundingClientRect();
	const rect = (selector) => box(find(selector));
	const style = (selector, pseudo) => getComputedStyle(find(selector), pseudo);
	const near = (first, second) => Math.abs(first - second) <= 1;
	const alpha = (color) => Number(/(?:\/|,)\s*([.\d]+)\s*\)$/.exec(color)?.[1]);
	const visible = (node) => node.checkVisibility({ visibilityProperty: true });
	const centreX = (bounds) => bounds.left + bounds.width / 2;
	const centreY = (bounds) => bounds.top + bounds.height / 2;

	checkPresentation({
		game,
		state,
		query,
		rect,
		find,
		style,
		alpha,
		all,
		visible,
		box,
		board,
		phone,
		check,
		near,
		centreY,
		seatCount,
		centreX,
	});
	const checkPhoneHandLayout = () => {
		if (phone && game === "flash" && state === "your-turn") {
			const slots = all(".flash-board > li").filter(visible);
			check(
				"phone-flash-grid",
				slots.length >= board.flashSlots && !all(".seat .hand").some(visible),
				{ slots: slots.length },
			);
		} else if (phone && state === "your-turn") {
			const hand = find(".seat.is-turn .hand");
			const cards = [...hand.children].filter(visible).map(box);
			const step = style(".hand").getPropertyValue("--phone-hand-step").trim();
			check(
				"phone-hand-step",
				step === "2.5rem" &&
					cards.length >= 2 &&
					cards
						.slice(1)
						.every((card, index) =>
							near(card.left - cards[index].left, board.phoneStep),
						),
				[step, cards.length],
			);
		}
	};
	checkPhoneHandLayout();
	const checkOwlPlayLine = () => {
		if (
			(["your-turn", "must-draw", "suit-choice", "joker-ready"].includes(
				state,
			) &&
				game === "last-card") ||
			(game === "ladder" && state === "your-turn")
		) {
			const line = find(".owl-line");
			const portrait = line?.querySelector("img");
			const actor = find('.seat[aria-current="true"] .plate img');
			const lineBox = box(line);
			const prompt = find(".owl-prompt")?.textContent;
			const cue = line?.querySelector(".suit-sign");
			const pileCue = find(
				".top-card .follow-mark .suit-sign, .top-card .corner .sign",
			);
			const rung = line?.querySelector(".owl-rung");
			const joker = line?.querySelector(".owl-joker use")?.getAttribute("href");
			const playableJokers = all(
				'.seat.is-turn .hand [data-playable][data-kind="joker"] use[href^="#game-icon-"]',
			).map((use) => use.getAttribute("href"));
			// A card owed to the deck is drawn whatever the suit in play, so the owl names none.
			const wantsSuit =
				!["suit-choice", "must-draw"].includes(state) &&
				game === "last-card" &&
				pileCue?.checkVisibility({ visibilityProperty: true });
			const words = line?.querySelector(".owl-words");
			const inside =
				words &&
				[...words.childNodes].every((node) => {
					const range = document.createRange();
					range.selectNode(node);
					return [...range.getClientRects()].every(
						(fragment) =>
							fragment.left >= lineBox.left &&
							fragment.right <= lineBox.right &&
							fragment.top >= lineBox.top &&
							fragment.bottom <= lineBox.bottom,
					);
				});
			check(
				"owl-play-line",
				lineBox.width > 0 &&
					lineBox.width <= board.lineWidth &&
					portrait?.getAttribute("src") === actor?.getAttribute("src") &&
					portrait?.checkVisibility() &&
					inside &&
					(game === "ladder"
						? !(rung || /Rung \d/.test(line.textContent))
						: !wantsSuit ||
							(cue?.dataset.suit &&
								cue.dataset.suit === pileCue.dataset.suit)) &&
					(!(playableJokers.length && wantsSuit) ||
						playableJokers.includes(joker)) &&
					(state !== "joker-ready" ||
						(playableJokers.length > 0 && (!wantsSuit || Boolean(joker)))) &&
					Boolean(prompt),
				{
					line: line?.textContent,
					portrait: portrait?.getAttribute("src"),
					actor: actor?.getAttribute("src"),
					prompt,
					width: lineBox.width,
					joker,
					playableJokers,
				},
			);
		}
	};
	checkOwlPlayLine();
	const checkSuitChoice = () => {
		if (state === "suit-choice") {
			const face = find('.top-card .card[data-kind="joker"]');
			const sizes = face
				? board.crowFaceSizes.map((width) => {
						const clone = face.cloneNode(true);
						clone.style.cssText =
							"--card-width:" +
							width +
							"px; width:" +
							width +
							"px; position:absolute;";
						document.body.append(clone);
						const art = clone.querySelector(".art");
						const bounds = [box(clone).width, box(art).width, box(art).height];
						clone.remove();
						return bounds;
					})
				: [];
			check(
				"crow-art-proportions",
				sizes.length === board.crowFaceSizes.length &&
					sizes.every(
						([card, width, height], index) =>
							near(card, board.crowFaceSizes[index]) &&
							near(width, card * board.crowArtShare) &&
							near(width, height),
					),
				sizes,
			);
			const window = rect(".name-suit");
			const keys = all(".suits button").map(box);
			const colors = all(".suits button > span").map(
				(node) => getComputedStyle(node).backgroundColor,
			);
			const fitsWindow = phone
				? near(window.width, innerWidth) &&
					near(window.top, rect(".fam").bottom) &&
					near(window.bottom, innerHeight)
				: near(window.width, board.suitWindow) &&
					near(centreX(window), innerWidth / 2) &&
					near(centreY(window), innerHeight / 2);
			check(
				"suit-window-and-keys",
				fitsWindow &&
					keys.length === board.suitCount &&
					keys.every(
						(key, index) =>
							near(key.width, board.suitKey) &&
							near(key.height, board.suitKey) &&
							(!index || near(key.left - keys[index - 1].right, board.suitGap)),
					) &&
					new Set(colors).size === board.suitCount &&
					!find(".name-suit footer"),
				{
					window: [window.width, centreX(window), centreY(window)],
					keys: keys.map((key) => [key.width, key.height]),
					colors,
				},
			);
			const line = find(".owl-line") ?? find(".owl-prompt");
			check(
				"suit-choice-prompt",
				["Your call. Pick a suit", "Pick the next suit"].includes(
					line.querySelector(".owl-words")?.textContent.trim() ??
						line.textContent.trim(),
				),
				line.textContent.trim(),
			);
		}
	};
	checkSuitChoice();
	if (state === "question" && game === "last-card") {
		const overlay = style(".table", "::after");
		const shadow = style(".question-window").boxShadow;
		check(
			"question-shadow-and-overlay",
			overlay.content === "none" && shadow.includes("12px 12px"),
			[overlay.content, shadow],
		);
	}
	const checkEndingLayout = () => {
		if (screen === "end" && game === "last-card") {
			const first = rect('.end-seat[data-place="1"]');
			const places = rect(".end-places");
			const actions = all(".end .dialog-sheet-actions .action-button");
			const labels = actions.map((action) => action.textContent.trim());
			const tops = actions.map((action) => box(action).top);
			const order = all(".end-seat").sort((left, right) =>
				phone
					? box(left).top - box(right).top
					: box(left).left - box(right).left,
			);
			const firstIndex = order.findIndex((seat) => seat.dataset.place === "1");
			if (phone) {
				const stump = rect('.end-seat[data-place="1"] .end-figure');
				check(
					"phone-podium-stump",
					near(places.width, board.rulesPhone) &&
						stump.width > 0 &&
						stump.bottom <= rect(".end-seat-name").top,
					{
						listWidth: places.width,
						stump: [stump.width, stump.height, stump.bottom],
					},
				);
			}
			check(
				"podium-order-and-actions",
				(phone
					? firstIndex === 0
					: firstIndex === Math.floor(order.length / 2)) &&
					labels.join("|") === "New game|Play again" &&
					near(...tops) &&
					actions[0].classList.contains("leave-button"),
				{
					winner: [centreX(first), first.top],
					places: [centreX(places), places.top],
					labels,
					tops,
					order: order.map((seat) => seat.dataset.place),
				},
			);
		}
	};
	checkEndingLayout();
	const checkPauseLayout = () => {
		if (query.get("pause") === "pressed") {
			const owl = find(".pause-owl");
			const clock = find("#cover .game-elapsed");
			const clear = owl?.closest(".pause-art");
			const bubble = find(".pause-bubble");
			const expected = phone ? board.owlPhone : board.owlWide;
			// the owl keeps its pointer margin above it and at its outer side; the lantern stands beside it in the same group
			const dimensions = [
				owl && box(owl).width,
				clear && box(clear).right - box(owl).right,
				clear && box(owl).top - box(clear).top,
				clock?.textContent,
			];
			check(
				"pause-owl-and-clock",
				owl &&
					near(dimensions[0], expected) &&
					near(dimensions[1], board.owlClear) &&
					near(dimensions[2], board.owlClear) &&
					clock?.textContent &&
					!clock.hasAttribute("data-running"),
				dimensions,
			);
			check(
				"pause-bubble-placement",
				bubble &&
					style(".pause-bubble").position === "absolute" &&
					bubble.parentElement === clear,
				bubble && style(".pause-bubble").position,
			);
			const actions = all("#cover .pause-actions > :is(button,a[href])");
			const words = actions.map((control) => control.textContent.trim());
			check(
				"pause-actions",
				owl &&
					actions.length === board.pauseToolCount &&
					actions[1].matches("a[href]") &&
					words.join("|") === "End game|Rules|Play on" &&
					actions.every(
						(control) =>
							visible(control) &&
							!(control.closest("[inert]") || control.disabled) &&
							(getComputedStyle(control.querySelector(".tool-word"))
								.clipPath !==
								"none") ===
								phone,
					),
				words,
			);
			const line = find(".cover-owl")?.textContent.trim();
			check(
				"play-on-words",
				line?.includes("Play on") &&
					find("#pause .tool-word-resume").textContent.trim() === "Play on",
				line,
			);
		}
	};
	checkPauseLayout();
	return rows;
};

export const forestBoardObservations = async (page, address, width) => {
	if (!BOARD_WIDTHS.includes(width))
		throw new Error(`Unplanned Forest board width ${width}`);
	const rows = await page.read(
		forestBoardMeasures,
		address,
		FOREST_BOARD,
		checkForestBoardPresentation,
	);
	const expected = [...(REQUIRED_BOARD_OBSERVATIONS[address] ?? [])];
	if (
		width === PHONE_WIDTH &&
		address === "cloudforest/index.html?screen=end&game=last-card&awards=given"
	)
		expected.push("phone-podium-stump");
	if (
		width === PHONE_WIDTH &&
		address ===
			"cloudforest/index.html?screen=table&game=flash&state=your-turn&seats=4"
	)
		expected.push("phone-flash-grid");
	for (const id of expected) {
		if (rows.filter((row) => row.id === id).length !== 1)
			rows.push({
				id,
				holds: false,
				measured: "Required observation missing or repeated",
			});
	}
	return rows;
};
