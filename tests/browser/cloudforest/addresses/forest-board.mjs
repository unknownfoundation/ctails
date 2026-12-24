// The accepted Forest board's dimensions and live controls at each review address.
import { readSourceRecord } from "../../../../src/shared/build/source-record.mjs";
import { buildSourceFileReader } from "../../../../src/shared/build/source-files.mjs";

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
	"cloudforest/index.html?state=choose": ["F05 T.01", "T.08", "F03 T.12"],
	"cloudforest/index.html?state=choose&seats=2": ["F05 T.01", "T.08"],
	"cloudforest/index.html?state=choose&seats=3": ["F05 T.01", "T.08"],
	"cloudforest/index.html?state=joker-ready": ["F03 T.12"],
	"cloudforest/index.html?game=ladder&state=choose": ["F03 T.12"],
	"cloudforest/index.html?state=suit": ["T.10", "T.11", "T.12"],
	"cloudforest/index.html?state=played": ["T.27"],
	"cloudforest/index.html?screen=end&ceremony=1": ["T.13"],
	"cloudforest/index.html?state=paused": ["T.15", "T.18", "T.19", "T.21"],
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

const forestBoardMeasures = (address, board) => {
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

	if (game === "last-card" && state === "choose" && !query.has("turn")) {
		const outer = rect(".glow");
		const shade = find(".shade-ground")
			? style(".shade-ground").fill
			: style(".table", "::before").backgroundColor;
		const spot = style(".turn-light");
		const light = [
			outer.width,
			outer.height,
			alpha(style(".glow").backgroundColor),
			alpha(spot.backgroundColor),
			alpha(shade),
		];
		const spotlight = rect(".turn-light");
		const cards = all(".seat.is-turn .hand .card").filter(visible).map(box);
		const hand = rect(".seat.is-turn .hand");
		const handCentre =
			cards.length &&
			(Math.min(...cards.map((card) => card.top)) +
				Math.max(...cards.map((card) => card.bottom))) /
				2;
		const cardHeight = find(".seat.is-turn .hand .card").offsetHeight;
		const { padShare, poolHeightShare } = board.turnLight;
		const spread = 1 + padShare;
		const paintedWidth = phone
			? hand.width
			: Math.max(...cards.map((card) => card.right)) -
				Math.min(...cards.map((card) => card.left));
		const expectedWidth = Math.max(
			paintedWidth * spread,
			(cardHeight * spread) / poolHeightShare,
		);
		check(
			"F05 T.01",
			cards.length > 1 &&
				Math.abs(spotlight.width - expectedWidth) <= board.tiltReach &&
				near(spotlight.height, spotlight.width * poolHeightShare) &&
				near(centreY(spotlight), handCentre),
			{
				seatCount,
				spot: [spotlight.width, spotlight.height, centreY(spotlight)],
				expectedWidth,
				handCentre,
			},
		);
		check(
			"T.01",
			light.every(
				(value, index) => Math.abs(value - board.lights[index]) < 0.02,
			),
			light,
		);
		const picks = all(".seat.is-turn .hand .pick");
		const faded = picks.filter(
			(pick) =>
				getComputedStyle(pick.querySelector(".card")).opacity !== "1" ||
				getComputedStyle(pick.querySelector(".card"), "::after").content !==
					"none",
		);
		check(
			"T.02",
			picks.some((pick) => pick.matches(":enabled:has([data-playable])")) &&
				!faded.length &&
				picks.every(
					(pick) => pick.disabled === !pick.querySelector("[data-playable]"),
				),
			{ picks: picks.length, faded: faded.length },
		);
		const hedgehog = find(".creature-hedgehog");
		const cloud = hedgehog.querySelector(".hedgehog-cloud");
		const hog = hedgehog.querySelector(".hedgehog-drawing");
		const cloudOffset =
			cloud && hog ? centreX(box(cloud)) - centreX(box(hog)) : null;
		check(
			"T.03",
			cloudOffset !== null &&
				near(cloudOffset, 0) &&
				!hedgehog.querySelector(".creature-ground") &&
				getComputedStyle(hog).filter.includes("drop-shadow"),
			cloudOffset,
		);
		if (!phone && seatCount === board.maxSeats) {
			const left = rect('.seat[data-place="left"] .hand');
			const right = rect('.seat[data-place="right"] .hand');
			const bounds = rect("#table");
			const leftPlate = rect('.seat[data-place="left"] .plate'),
				rightPlate = rect('.seat[data-place="right"] .plate');
			const leftEdge = left.left - bounds.left,
				calculateRightEdge = bounds.right - right.right;
			const leftPlateEdge = leftPlate.left - bounds.left,
				rightPlateEdge = bounds.right - rightPlate.right;
			const edges = [
				leftEdge,
				calculateRightEdge,
				leftPlateEdge,
				rightPlateEdge,
			];
			const acting = find(".seat.is-turn").dataset.place;
			const pairedWidths = (turn, waiting) =>
				near(turn, waiting) ||
				(turn > waiting && turn <= waiting * board.turnCardShare + 1);
			const widthsMatch =
				acting === "left"
					? pairedWidths(left.width, right.width)
					: acting === "right"
						? pairedWidths(right.width, left.width)
						: near(left.width, right.width);
			check(
				"T.07",
				edges.every((edge) => edge >= 0) &&
					near(leftEdge, calculateRightEdge) &&
					near(leftPlateEdge, rightPlateEdge) &&
					widthsMatch &&
					near(leftPlate.width, rightPlate.width),
				{ edges, acting, widths: [left.width, right.width] },
			);
		}
		const mark = find(".pile .follow-mark")?.getBoundingClientRect();
		const pile = rect(".pile-stack");
		const left = rect(".deck .deck-left");
		const front = rect(".deck .stack .card-back:nth-child(3)");
		check(
			"T.08",
			!find(".deck .sp-suit") &&
				(!mark ||
					(mark.left >= pile.left &&
						mark.top >= pile.top &&
						mark.right <= pile.right &&
						mark.bottom <= pile.bottom)) &&
				left.left >= front.left &&
				left.right <= front.right &&
				left.top >= front.top &&
				left.bottom <= front.bottom,
			{ mark, pile, left, front },
		);
	}
	if (game === "collect" && ["ready", "exchanged"].includes(state)) {
		const aim = find(".collect-aim > li .icon-backing");
		const matched = find(".collect-aim [data-matched]");
		const open = find(".collect-aim > li:not([data-matched])");
		const bar = matched && getComputedStyle(matched, "::after");
		const aimMeasure = [
			box(aim).width,
			getComputedStyle(aim).backgroundColor,
			bar?.height,
			bar?.marginTop,
			bar?.marginLeft,
			bar?.marginRight,
			open && getComputedStyle(open, "::after").content,
		];
		if (state === "exchanged")
			check(
				"T.04",
				aimMeasure.join("|") === "24|rgba(0, 0, 0, 0)|3px|7px|2px|2px|none",
				aimMeasure,
			);
		const faces = all(
			'.seat .collect-face:has([data-caption="service"])',
		).filter(visible);
		const icons = faces.map((face) => {
			const caption = face.querySelector(".caption");
			const icon = caption.querySelector(".icon-backing");
			const { left, bottom } = getComputedStyle(caption);
			const frame = getComputedStyle(icon);
			const seat = face.closest(".seat");
			const acting = seat.classList.contains("is-turn");
			const slot = face.closest(".hand > li");
			let next = slot.nextElementSibling;
			while (next?.matches(".gone,.drawn")) next = next.nextElementSibling;
			const inset = face.offsetWidth * board.rimShare + board.indexGap;
			const covered = Boolean(next);
			const padding = parseFloat(frame.paddingLeft);
			const size = icon.offsetWidth;
			let phoneTurn;
			if (phone && acting) {
				const bounds = box(icon);
				const card = box(face);
				const stripRight = next
					? box(next.querySelector(".card")).left
					: card.right;
				const profile = seat.querySelector(
					".collect-aim .icon-backing",
				)?.offsetWidth;
				const art = box(icon.querySelector("img,svg"));
				const corner = box(face.querySelector(".corner"));
				phoneTurn = {
					profile,
					artWidth: art.width,
					artHeight: art.height,
					leftClearance: bounds.left - card.left,
					rightClearance: stripRight - bounds.right,
					cornerClearance: bounds.top - corner.bottom,
				};
			}
			return {
				acting,
				covered,
				left: parseFloat(left),
				bottom: parseFloat(bottom),
				inset,
				size,
				padding,
				radius: parseFloat(frame.borderRadius),
				phoneTurn,
				count: face.querySelectorAll(".icon-backing").length,
				ground: frame.backgroundColor,
			};
		});
		const coveredPhoneIcons = icons.filter(
			(icon) => icon.phoneTurn && icon.covered,
		);
		// At the normal inset the profile-size frame would extend into the next card.
		const coveredLeft = coveredPhoneIcons[0]?.phoneTurn.leftClearance;
		const fits = ({
			left,
			inset,
			acting,
			covered,
			size,
			padding,
			phoneTurn,
		}) => {
			if (!phoneTurn)
				return near(left, !phone && acting && covered ? 1 : inset);
			return (
				(covered
					? phoneTurn.leftClearance === coveredLeft
					: near(left, inset)) &&
				phoneTurn.leftClearance >= 0 &&
				phoneTurn.rightClearance >= 0 &&
				phoneTurn.cornerClearance >= 0 &&
				phoneTurn.artWidth === phoneTurn.profile &&
				phoneTurn.artHeight === phoneTurn.profile &&
				size === phoneTurn.profile + 2 * padding
			);
		};
		const invalidIcons = icons.filter(
			(icon) =>
				!fits(icon) ||
				!near(icon.bottom, icon.inset) ||
				icon.size <= 0 ||
				icon.count !== 1 ||
				icon.radius !== board.serviceFrameRadius ||
				icon.padding !== 2 ||
				alpha(icon.ground) === 0,
		);
		check(
			"T.05",
			icons.some((icon) => icon.acting) && invalidIcons.length === 0,
			{ coveredLeft, invalidIcons },
		);
		if (phone && state === "ready") {
			const hand = find(".seat.is-turn .hand");
			const cards = [...hand.children].map(box);
			const steps = cards
				.slice(1)
				.map((card, index) => card.left - cards[index].left);
			check(
				"T.06",
				cards.length === board.collectCount &&
					cards.every(
						(card) =>
							near(card.width, board.collectWidth) &&
							near(card.top, cards[0].top),
					) &&
					steps.every((step) => near(step, board.phoneStep)) &&
					hand.clientWidth === board.phoneRail &&
					hand.scrollWidth === board.phoneRail,
				{
					count: cards.length,
					width: cards[0]?.width,
					steps,
					lane: hand.clientWidth,
					scroll: hand.scrollWidth,
				},
			);
		}
	}
	if (phone && game === "flash" && state === "pick") {
		const slots = all(".flash-board > li").filter(visible);
		check(
			"Z.01",
			slots.length >= board.flashSlots && !all(".seat .hand").some(visible),
			{ slots: slots.length },
		);
	}
	if (
		phone &&
		(state === "choose" || (game === "collect" && state === "ready"))
	) {
		const hand = find(".seat.is-turn .hand");
		const cards = [...hand.children].filter(visible).map(box);
		const step = style(".hand").getPropertyValue("--phone-hand-step").trim();
		check(
			"Z.01",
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
	if (
		(["choose", "draw", "suit", "joker-ready"].includes(state) &&
			game === "last-card") ||
		(game === "ladder" && state === "choose")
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
		const wantsSuit =
			state !== "suit" &&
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
			"F03 T.12",
			lineBox.width > 0 &&
				lineBox.width <= board.lineWidth &&
				portrait?.getAttribute("src") === actor?.getAttribute("src") &&
				portrait?.checkVisibility() &&
				inside &&
				(game === "ladder"
					? !rung && !/Rung \d/.test(line.textContent)
					: !wantsSuit ||
						(cue?.dataset.suit && cue.dataset.suit === pileCue.dataset.suit)) &&
				(!playableJokers.length ||
					!wantsSuit ||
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
	if (state === "suit") {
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
			"T.10",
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
			"T.11",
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
			"T.12",
			["Your call. Pick a suit", "Pick the next suit"].includes(
				line.querySelector(".owl-words")?.textContent.trim() ??
					line.textContent.trim(),
			),
			line.textContent.trim(),
		);
	}
	if (state === "played") {
		const overlay = style(".table", "::after");
		const shadow = style(".question-window").boxShadow;
		check("T.27", overlay.content === "none" && shadow.includes("12px 12px"), [
			overlay.content,
			shadow,
		]);
	}
	if (screen === "end" && game === "last-card") {
		const first = rect('.end-seat[data-place="1"]');
		const places = rect(".end-places");
		const actions = all(".end .dialog-sheet-actions .action-button");
		const labels = actions.map((action) => action.textContent.trim());
		const tops = actions.map((action) => box(action).top);
		const order = all(".end-seat").sort((left, right) =>
			phone ? box(left).top - box(right).top : box(left).left - box(right).left,
		);
		const firstIndex = order.findIndex((seat) => seat.dataset.place === "1");
		if (phone) {
			const stump = rect('.end-seat[data-place="1"] .end-figure');
			check(
				"F07 T.13",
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
			"T.13",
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
	if (state === "paused") {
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
			"T.15",
			owl &&
				near(dimensions[0], expected) &&
				near(dimensions[1], board.owlClear) &&
				near(dimensions[2], board.owlClear) &&
				clock?.textContent &&
				!clock.hasAttribute("data-running"),
			dimensions,
		);
		check(
			"T.18",
			bubble &&
				style(".pause-bubble").position === "absolute" &&
				bubble.parentElement === clear,
			bubble && style(".pause-bubble").position,
		);
		const actions = all("#cover .pause-actions > :is(button,a[href])");
		const words = actions.map((control) => control.textContent.trim());
		check(
			"T.19",
			owl &&
				actions.length === board.pauseToolCount &&
				actions[1].matches("a[href]") &&
				words.join("|") === "End game|Rules|Play on" &&
				actions.every(
					(control) =>
						visible(control) &&
						!(control.closest("[inert]") || control.disabled) &&
						(getComputedStyle(control.querySelector(".tool-word")).clipPath !==
							"none") ===
							phone,
				),
			words,
		);
		const line = find(".cover-owl")?.textContent.trim();
		check(
			"T.21",
			line?.includes("Play on") &&
				find("#pause .tool-word-resume").textContent.trim() === "Play on",
			line,
		);
	}
	return rows;
};

export const forestBoardObservations = async (page, address, width) => {
	if (!BOARD_WIDTHS.includes(width))
		throw new Error("Unplanned Forest board width " + width);
	const rows = await page.read(forestBoardMeasures, address, FOREST_BOARD);
	const expected = [...(REQUIRED_BOARD_OBSERVATIONS[address] ?? [])];
	if (
		width === PHONE_WIDTH &&
		address === "cloudforest/index.html?screen=end&ceremony=1"
	)
		expected.push("F07 T.13");
	if (
		width === PHONE_WIDTH &&
		address === "cloudforest/index.html?game=flash&state=pick&seats=4"
	)
		expected.push("Z.01");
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
