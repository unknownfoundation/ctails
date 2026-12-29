// The review's remaining table, deck and ending cases in the built browser.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveSourceUrl } from "../../../../scripts/shared/testing/roots.mjs";
import { readSourceRecord } from "../../../../src/shared/build/source-record.mjs";
import { buildElapsedClock } from "../../../../src/shared/controls/clock-figure.mjs";
import { calculateTableLayout } from "../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import { test } from "../../shared/support/register-case.mjs";
import {
	forestIndex,
	forestOrigin,
	openTable,
} from "../support/table-page.mjs";
import {
	openTablePreview,
	openTableReview,
} from "../support/table-preview.mjs";
import { registerCardAndCeremonyCases } from "./register-card-and-ceremony-cases.mjs";
import { registerCollectAndVerdictCases } from "./register-collect-and-verdict-cases.mjs";
import { registerPlateStockAndClockCases } from "./register-plate-stock-and-clock-cases.mjs";

const prepareParamsCountOutcome = async ({
	link,
	width,
	height,
	stepState,
}) => {
	const params = new URLSearchParams(link),
		count = Number(params.get("seats")),
		outcome = params.get("places");
	const first =
		{ "all-share-first": count, "two-share-first": 2, "three-share-first": 3 }[
			outcome
		] ?? 1;
	await openTable({
		page: stepState.activePage,
		query: `${link}&awards=given`,
		width,
		height,
	});
	const result = await stepState.activePage.js(`(()=>{
        const end=document.querySelector('#end');
        return {screen:document.querySelector('main').dataset.screen,game:end.dataset.game,winner:end.querySelector('.end-winner').textContent.replaceAll('\u00a0',' '),
          seats:[...end.querySelectorAll('.end-seat')].map(seat=>{
            const figure=seat.querySelector('.end-figure'),box=figure.getBoundingClientRect();
            return {id:seat.dataset.seat,place:Number(seat.dataset.place),height:box.height,stumps:figure.querySelectorAll('.podium-stump').length,
              moves:figure.getAnimations({subtree:true}).length>0};
          })};
      })()`);
	assert.equal(result.screen, "end", link);
	assert.equal(result.game, params.get("game"));
	assert.equal(result.seats.length, count);
	const ranks = Array.from({ length: count }, (_, i) => {
		if (i < first) {
			return 1;
		}
		if (outcome === "two-share-second") {
			return 2;
		}
		return i + 1;
	});
	assert.deepEqual(
		result.seats.map((s) => s.place),
		ranks,
		link,
	);
	return { params, count, outcome, first, result };
};

const checkSeatResultSeatsAssertEqual = ({
	result,
	link,
	first,
	count,
	params,
	outcome,
}) => {
	for (const seat of result.seats) {
		assert.equal(seat.stumps, 1, link);
		assert.ok(seat.height > 0);
		assert.equal(
			seat.height,
			result.seats.find((s) => s.place === seat.place).height,
			link,
		);
		assert.equal(seat.moves, seat.place === 1, link);
	}
	// places shared at the top are announced by the headline: two winners by name, three or four as a share of the win
	if (first === 2) assert.match(result.winner, WIN_PATTERN, link);
	if (first === 3)
		assert.equal(result.winner, SHARED_WIN_WORDS.threeWinners, link);
	if (first === 4)
		assert.equal(result.winner, SHARED_WIN_WORDS.fourWinners, link);
	if (count === 1) assert.equal(result.winner, SHARED_WIN_WORDS.solo, link);
	else if (first === 1) assert.match(result.winner, WINS_PATTERN, link);
	if (
		params.get("game") === "collect" &&
		count === 4 &&
		params.get("finish") === "decks-empty" &&
		outcome === "two-share-first"
	) {
		assert.deepEqual(
			result.seats.filter((s) => s.moves).map((s) => s.id),
			["1", "3"],
		);
	}
};

const WIN_PATTERN = /^.+ and .+ win$/;

const WINS_PATTERN = /^.+ wins$/;

const GAME_ICON_PATTERN = /^#game-icon-/;

const REPEATING_LINEAR_GRADIENT_PATTERN = /repeating-linear-gradient/;

const TEXT_PATTERN = /\b\d+:\d\d\b/;

const POINTS_PATTERN = /^\d+ points?$/;

const PHONE = 360,
	PHYSICAL_CARD_RADIUS = 6,
	PICTURE_INSET_TOLERANCE = 0.5;

const DESKTOP = 1440;

const WIDTHS = [PHONE, DESKTOP];

const NEXT_TURN_PRESSES = 12;

const LIVE_DEAL_SEEDS = [1, 3];

const COURT_PICTURES = {
	jack: "#game-icon-fox-head",
	queen: "#game-icon-boar",
	king: "#game-icon-wolf-howl",
	ace: "#game-icon-oak",
};

const FLASH = "?screen=table&game=flash&state=your-turn";

const END = "?screen=end&game=last-card";

const ENDINGS = [
	END,
	`${END}&seats=3`,
	`${END}&seats=2`,
	"?screen=end&game=flash",
];

const previewSession = { page: undefined };

const read = (measure, ...args) =>
	previewSession.page.js(`(${measure})(...${JSON.stringify(args)})`);

const open = (query, width) =>
	openTable({ page: previewSession.page, query, width });

const visible = (selector) =>
	read(
		(value) =>
			[...document.querySelectorAll(value)].filter((node) =>
				node.checkVisibility(),
			).length,
		selector,
	);

const near = (actual, expected) => Math.abs(actual - expected) <= 1;

const flashGrid = () => {
	const board = document.querySelector(".flash-board");
	const box = board.getBoundingClientRect();
	const cards = [...board.children].map((card) => ({
		x: card.offsetLeft,
		y: card.offsetTop,
		width: card.offsetWidth,
		points: card.querySelector(".worth")?.checkVisibility(),
	}));
	const first = cards.filter((card) => card.y === cards[0].y);
	const last = cards.filter((card) => card.y === cards.at(-1).y);
	return {
		columns: first.length,
		gap: first[1].x - first[0].x - first[0].width,
		cardWidth: first[0].width,
		width: box.width,
		count: cards.length,
		points: cards.every((card) => card.points),
		lastCount: last.length,
		lastCentre: (last.at(-1).x + last.at(-1).width + last[0].x) / 2,
		firstCentre: (first.at(-1).x + first.at(-1).width + first[0].x) / 2,
		sideways: document.documentElement.scrollWidth - innerWidth,
		plateGaps: [...document.querySelectorAll(".seat .plate")]
			.filter((plate) => plate.checkVisibility())
			.map((plate) => {
				const edge = plate.getBoundingClientRect();
				return Math.hypot(
					Math.max(0, box.left - edge.right, edge.left - box.right),
					Math.max(0, box.top - edge.bottom, edge.top - box.bottom),
				);
			}),
	};
};

const endSeats = () => {
	return [...document.querySelectorAll(".end-seat")].map((seat) => {
		const figure = seat.querySelector(".end-figure").getBoundingClientRect();
		const name = seat.querySelector(".end-seat-name").getBoundingClientRect();
		return {
			place: Number(seat.dataset.place),
			centre: (figure.left + figure.right) / 2,
			bottom: figure.bottom,
			height: name.height,
			inside: name.left >= 0 && name.right <= innerWidth,
		};
	});
};

const inks = () => {
	return [...document.querySelectorAll(".seat:not([hidden]) .portrait")]
		.filter((portrait) => portrait.checkVisibility())
		.map((portrait) => {
			const style = getComputedStyle(portrait);
			const plate = getComputedStyle(portrait.closest(".plate"));
			const box = portrait.getBoundingClientRect(),
				image = portrait.firstElementChild.getBoundingClientRect();
			return {
				seat: portrait.closest(".seat").dataset.seat,
				acting:
					portrait.closest(".seat").getAttribute("aria-current") === "true",
				portraitRing: style.outlineStyle !== "none",
				width:
					plate.outlineStyle === "solid" ? parseFloat(plate.outlineWidth) : 0,
				color: plate.outlineColor,
				opacity: getComputedStyle(portrait.parentElement).opacity,
				centred:
					Math.abs(box.left + box.right - image.left - image.right) <= 2 &&
					Math.abs(box.top + box.bottom - image.top - image.bottom) <= 2,
			};
		});
};

const physicalFaces = () => {
	return [...document.querySelectorAll(".last-card-face")].map((face) => ({
		kind: face.dataset.kind,
		suit: face.dataset.suit,
		centre: face.querySelector(".art use")?.getAttribute("href"),
		corner: face.querySelector(".corner .sign use")?.getAttribute("href"),
		seal: Boolean(face.querySelector(".field .seal")),
		accessibleName: face.matches('[role="img"]')
			? face.getAttribute("aria-label")
			: null,
		pattern: getComputedStyle(face, "::before").backgroundImage,
	}));
};

const openRules = async (game, width) => {
	assert.ok(
		await previewSession.page.load(
			new URL(`rules-${game}.html`, forestIndex).href,
			{
				width,
				height: width === PHONE ? 740 : 900,
				wait: 300,
				origin: forestOrigin,
			},
		),
		game,
	);
};

// the layout module's answer for the large Flash board the page lays, from the layout the page carries
const modelledLargeBoard = async () => {
	const config = await previewSession.page.js(
		"JSON.parse(document.querySelector('#game-data').textContent).layout",
	);
	const box = await previewSession.page.js(
		"(()=>{const {width,height}=document.querySelector('#table').getBoundingClientRect();return {width,height};})()",
	);
	const layout = calculateTableLayout(config, {
		game: "flash",
		seatCount: 3,
		box,
		turn: 0,
		counts: [0, 0, 0],
		boardPlaces: 30,
	});
	return {
		columns: layout.board.columns,
		cardWidth: layout.cardWidth,
		boardWidth: layout.board.width,
		wideColumnChoices: config.games.flash.board.large.wideColumnChoices,
	};
};

test.describe("Cloud Forest standings and results", () => {
	openTablePreview((preview) => {
		previewSession.page = preview;
	});

	registerCardAndCeremonyCases({
		widths: WIDTHS,
		open,
		read,
		physicalFaces,
		gameIconPattern: GAME_ICON_PATTERN,
		courtPictures: COURT_PICTURES,
		repeatingLinearGradientPattern: REPEATING_LINEAR_GRADIENT_PATTERN,
		visible,
		liveDealSeeds: LIVE_DEAL_SEEDS,
		desktop: DESKTOP,
		phone: PHONE,
		flash: FLASH,
		flashGrid,
		near,
		modelledLargeBoard,
		end: END,
		endSeats,
		endings: ENDINGS,
		liveBindings: previewSession,
	});

	registerCollectAndVerdictCases({
		widths: WIDTHS,
		open,
		desktop: DESKTOP,
		read,
		near,
		physicalCardRadius: PHYSICAL_CARD_RADIUS,
		pictureInsetTolerance: PICTURE_INSET_TOLERANCE,
		visible,
		flash: FLASH,
		liveBindings: previewSession,
	});

	registerPlateStockAndClockCases({
		widths: WIDTHS,
		flash: FLASH,
		open,
		read,
		inks,
		near,
		nextTurnPresses: NEXT_TURN_PRESSES,
		visible,
		openRules,
		phone: PHONE,
		desktop: DESKTOP,
		modelledLargeBoard,
		liveBindings: previewSession,
	});
});

const WIDTHS_RESULT_TIME = [360, 1440];

const registerResultTime = () => {
	test.describe("Cloud Forest standings and results", () => {
		const { open: opened, read: readReview } = openTableReview();
		test("puts static elapsed time after the game name and above the standings", async () => {
			for (const width of WIDTHS_RESULT_TIME)
				for (const query of ENDINGS) {
					await opened(query, width);
					const time = await readReview(() => {
						const clock = document.querySelector(".end-time"),
							name = document.querySelector(".end-game");
						return {
							header:
								clock.closest(".end-heading") === name.closest(".end-heading"),
							order: Boolean(
								(Math.floor(
									name.compareDocumentPosition(clock) /
										Node.DOCUMENT_POSITION_FOLLOWING,
								) %
									2) *
									Node.DOCUMENT_POSITION_FOLLOWING,
							),
							above:
								clock.getBoundingClientRect().bottom <=
								document.querySelector(".end-places").getBoundingClientRect()
									.top,
							text: clock.textContent,
							animations: clock.getAnimations({ subtree: true }).length,
							seatTimes: [...document.querySelectorAll(".end-seat")].every(
								(seat) =>
									/\bin turns\b/i.test(
										seat.querySelector(".end-seat-time").textContent,
									),
							),
						};
					});
					assert.ok(
						time.header && time.order && time.above,
						JSON.stringify(time),
					);
					assert.match(time.text, TEXT_PATTERN);
					assert.equal(time.animations, 0);
					assert.ok(time.seatTimes);
				}
			assert.equal(buildElapsedClock(3599000).reading, "59:59");
			assert.equal(buildElapsedClock(3661000).reading, "1:01:01");
		});
	});
};

// Usage:
// The review addresses of every game with a table honour the seats parameter, and Flash's plate carries its unit.
const SHARED_WIN_WORDS = readSourceRecord(
	readFileSync(resolveSourceUrl("src/cloudforest/locales/end.mjs"), "utf8"),
);

const WIDTH = 1440;

const FLASH_TABLE = "?screen=table&game=flash&state=your-turn";

test.describe("The review addresses of the games", () => {
	openTablePreview((preview) => {
		previewSession.page = preview;
	});
	test("shows each seat of Flash's table its score with its unit", async () => {
		await openTable({
			page: previewSession.page,
			query: FLASH_TABLE,
			width: WIDTH,
		});
		const scores = await previewSession.page.js(
			"[...document.querySelectorAll('.seat .score')].map(score=>score.textContent.trim())",
		);
		assert.equal(scores.length, 4);
		for (const score of scores) assert.match(score, POINTS_PATTERN);
	});
});

test.describe("The end review table", () => {
	let activePage;
	openTablePreview((preview) => {
		activePage = preview;
	});
	const createOpensLinkedOutcomeCase =
		({ width, height }) =>
		async () => {
			await activePage.load(new URL("review-cases.html", forestIndex).href, {
				width,
				height,
				wait: 300,
				origin: forestOrigin,
			});
			const links = await activePage.js(
				"[...document.querySelectorAll('table a')].map(a=>a.search)",
			);
			assert.equal(new Set(links).size, 80);
			const readActivePage = () => {
				return activePage;
			};
			for (const link of links) {
				const { params, count, outcome, first, result } =
					await prepareParamsCountOutcome({
						link,
						width,
						height,
						stepState: Object.defineProperties(
							{},
							{
								activePage: {
									get: readActivePage,
									enumerable: true,
									configurable: true,
								},
							},
						),
					});
				checkSeatResultSeatsAssertEqual({
					result,
					link,
					first,
					count,
					params,
					outcome,
				});
			}
			await openTable({
				page: activePage,
				query:
					"?screen=end&game=collect&seats=2&finish=early&places=two-share-second",
				width,
				height,
			});
			assert.notEqual(
				await activePage.js("document.querySelector('main').dataset.screen"),
				"end",
			);
		};
	for (const [width, height] of [
		[1440, 847],
		[360, 780],
	])
		test(
			`opens every linked outcome at ${width}`,
			createOpensLinkedOutcomeCase({ width, height }),
		);
});

registerResultTime();
