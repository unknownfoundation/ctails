import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { sleep } from "../support/browser-session.mjs";
import { loadPreviewPage } from "../support/load-preview-page.mjs";
import { builtAddress, VIEWS } from "../support/look/built-pages.mjs";
import { test, usingBrowser } from "../support/register-case.mjs";
import { registerSourceMotionAndSunsetCases } from "./register-source-motion-and-sunset-cases.mjs";
import { registerFamilySourceAndForestCases } from "./register-family-source-and-forest-cases.mjs";

const QUERY_OR_FRAGMENT_PATTERN = /[?#]/;

const CLOCK_TEXT_PATTERN = /\d+:\d{2}/;

const FRAME_DIR = process.env.FAMILY_ELEMENT_FRAMES;

const FAMILY_ELEMENT_BUILD = process.env.FAMILY_ELEMENT_BUILD;

const PLANT = process.env.FAMILY_ELEMENT_PLANT === "1";

const TOLERANCE = 1;

const NEXT_SLOTS = 3;

const RETIREMENT_COLUMNS = 4;

const CHIME_RIGHT_COLUMN = 528;

const LINK_GAP = 8;

const COMPACT_LINK_GAP = 1;

const COMPACT_LINK_MAX_WIDTH = 384;

const ANIMATED_DRAWINGS = {
	cloudsoup: 1,
	cloudballoon: 3,
	cloudforest: 5,
	cloudsunset: 9,
};

const SUNSET_REGISTER_ENTRIES = 142;

const WAIT_ATTEMPTS = 60;

const WAIT_INTERVAL = 30;

const S3 = "storage/amazon-s3/index.html";

const TABLE = "?screen=table&game=last-card&state=your-turn";

const LADDER = "?screen=table&game=ladder&state=your-turn";

const GAMES = [
	["last-card", TABLE],
	["ladder", LADDER],
	["collect", "?screen=table&game=collect&state=your-turn"],
	["flash", "?screen=table&game=flash&state=your-turn&seats=4"],
];

const CHIME_LINKS = [
	"AWS page",
	"AWS lifecycle list",
	"Further reading",
	"Search the web",
];

const SUNSET_DAYS = ["", "?day=2027-05"];

const SOURCE_PAGES = [
	["cloudsoup", S3, "#amazon-s3--data-protection [data-web-search]"],
	["cloudballoon", "?screen=question&state=right", ".source-links-compact"],
	[
		"cloudforest",
		"?screen=table&game=last-card&state=right",
		".source-links-large",
	],
	["cloudsunset", "#snowball-edge", null],
];

const RETIREMENTS = ["s3-object-lambda", "s3-select"];

const FAULTS = {
	"retired-feature-columns": ".retire.is-part {display:block !important}",
	"source-link-insets":
		'.source-link::before {content:"" !important; display:block !important; flex:0 0 var(--sign)}',
	"subsection-spacing":
		"#amazon-s3--choosing {margin-block-start:5rem !important}",
	"table-tool-order": "#over {order:-1}",
	"ladder-speech-left":
		'.table[data-game="ladder"] .table-speech {inset-inline-end:0 !important;inset-block-end:calc(100% + 8px) !important}',
	"rule-card-icon-paint":
		".rules .rule-picture .card-back::before {box-shadow:0 2px 2px black !important}",
	"chime-link-row":
		"#amazon-chime .source-links > li:last-child {flex-basis:100%}" +
		"@media (max-width:24rem) { #amazon-chime .source-links {display:flex;flex-wrap:nowrap} }",
	"hand-step-and-corners":
		'.table[data-game="ladder"] .seat.is-turn .hand > li:nth-child(2) { transform:translateX(-100%) }',
};

const handFaces = () => {
	return [...document.querySelectorAll(".seat .hand")]
		.filter((hand) => hand.checkVisibility())
		.map((hand) => {
			const cards = [
				...hand.querySelectorAll(":scope > li:not(.gone,.drawn) .card"),
			].filter((card) => card.checkVisibility());
			const faceWidth = cards[0]?.offsetWidth;
			const centres = cards.map((card) => {
				const bounds = card.getBoundingClientRect();
				const shift =
					parseFloat(
						card.closest("li").style.getPropertyValue("--hand-shift"),
					) || 0;
				return (bounds.left + bounds.right) / 2 - shift;
			});
			const steps = centres
				.slice(1)
				.map((centre, index) => centre - centres[index]);
			const clipped = cards.flatMap((card, index) => {
				const rail = hand.getBoundingClientRect();
				const next = cards[index + 1]?.getBoundingClientRect();
				return [...card.querySelectorAll(".corner :is(.rank,.sign)")]
					.filter((mark) => {
						const bounds = mark.getBoundingClientRect();
						if (
							!bounds.width ||
							bounds.left < rail.left ||
							bounds.right > rail.right ||
							bounds.top < 0 ||
							bounds.bottom > innerHeight
						)
							return false;
						const x = (bounds.left + bounds.right) / 2,
							y = (bounds.top + bounds.bottom) / 2;
						return (
							next &&
							next.left < x &&
							document.elementFromPoint(x, y)?.closest(".card") !== card
						);
					})
					.map((mark) => mark.className.baseVal ?? mark.className);
			});
			return { id: hand.id, faceWidth, steps, clipped };
		});
};

const retirementRows = () => {
	return [...document.querySelectorAll(".retire-parts > .retire")].map(
		(row) => {
			const cells = [...row.children].map((element) =>
				element.getBoundingClientRect().toJSON(),
			);
			const link = row.querySelector("a");
			return {
				cells,
				name: row.firstElementChild.textContent.trim(),
				state: row.querySelector(".status-mark").textContent.trim(),
				replacement: row.querySelector(".replacement").textContent.trim(),
				href: link?.hash,
			};
		},
	);
};

const linkPaint = () => {
	return [...document.querySelectorAll("a:is(.source-link,.web-search-mark)")]
		.filter((link) => link.checkVisibility())
		.map((link) => {
			const box = link.getBoundingClientRect();
			const label = link
				.querySelector(":scope > span:not(.visually-hidden)")
				.getBoundingClientRect();
			const icon = link.querySelector("svg")?.getBoundingClientRect();
			const style = getComputedStyle(link);
			const start = label.left - box.left - parseFloat(style.borderLeftWidth);
			const end =
				box.right -
				(icon?.right ?? label.right) -
				parseFloat(style.borderRightWidth);
			const centreOffset = Math.abs(
				(label.left + (icon?.right ?? label.right) - box.left - box.right) / 2,
			);
			return {
				label: link.textContent.trim(),
				start,
				end,
				centreOffset,
				markGap: icon ? icon.left - label.right : null,
				padding: [
					parseFloat(style.paddingLeft),
					parseFloat(style.paddingRight),
				],
				stretched: Boolean(link.closest(".section-lists")),
				compact: Boolean(link.closest(".source-links-compact")),
			};
		});
};

const owlPlacement = () => {
	const owl = document.querySelector(".critter-owl").getBoundingClientRect();
	const speech = document.querySelector(".owl-line").getBoundingClientRect();
	const overlaps = (box) =>
		speech.left < box.right &&
		speech.right > box.left &&
		speech.top < box.bottom &&
		speech.bottom > box.top;
	const tools = [...document.querySelectorAll(".tools button")].map((button) =>
		button.getBoundingClientRect(),
	);
	return {
		above:
			speech.height > 0 &&
			speech.bottom <= owl.top &&
			speech.left < owl.right &&
			speech.right > owl.left,
		overTools: tools.some(overlaps),
		owl: owl.toJSON(),
		speech: speech.toJSON(),
	};
};

const rulePaint = () => {
	const sheet = document.querySelector("main .rules-page");
	const cardParts =
		".rule-picture, .rule-picture :is(.card, .card-back, .corner, .field, .art, .sign, .effect-sign, .rule-deck-example)";
	const pieces = [...sheet.querySelectorAll(cardParts)];
	const painted = [];
	for (const piece of pieces) {
		for (const pseudo of ["", "::before", "::after"]) {
			const style = getComputedStyle(piece, pseudo || null);
			if (
				pseudo &&
				(style.content === "none" ||
					style.display === "none" ||
					style.opacity === "0")
			)
				continue;
			const surround = piece.matches(".rule-picture, .rule-deck-example");
			if (
				(surround &&
					(style.backgroundColor !== "rgba(0, 0, 0, 0)" ||
						style.backgroundImage !== "none")) ||
				style.boxShadow !== "none" ||
				style.filter !== "none"
			) {
				painted.push(piece.classList.value + pseudo);
			}
		}
	}
	return {
		painted: [...new Set(painted)],
		cards: sheet.querySelectorAll(".rule-picture :is(.card,.card-back)").length,
		pieces: pieces.length,
	};
};

const entryLinks = () => {
	const list = document.querySelector("#amazon-chime .card .source-links");
	const column = list.getBoundingClientRect();
	return {
		column: [column.left, column.width],
		gap: parseFloat(getComputedStyle(list).columnGap),
		links: [...list.querySelectorAll("a")].map((link) => {
			const { top, left, right, width } = link.getBoundingClientRect();
			const preferred = link.cloneNode(true);
			preferred.style.cssText =
				"position:absolute;visibility:hidden;inline-size:max-content;max-inline-size:none";
			list.append(preferred);
			const natural = preferred.getBoundingClientRect().width;
			preferred.remove();
			return {
				top,
				left,
				right,
				width,
				natural,
				fits: left >= column.left - 1 && right <= column.right + 1,
				label: link.textContent.trim(),
			};
		}),
	};
};

const nextStops = async () => {
	const slider = document.querySelector('input[type="range"]');
	const next = document.querySelector(".next");
	const initial = slider.value;
	const register = document.querySelector("#register");
	const subjects = [next, ...next.parentElement.children].filter(
		(element) =>
			element === next ||
			((Math.floor(
				element.compareDocumentPosition(next) /
					Node.DOCUMENT_POSITION_PRECEDING,
			) %
				2) *
				Node.DOCUMENT_POSITION_PRECEDING &&
				!element.matches(".sky-background")),
	);
	subjects.push(document.querySelector("#finder"), register);
	const geometry = () =>
		subjects.map((element) => {
			const { x, y, width, height } = element.getBoundingClientRect();
			return element === register
				? [x, y + scrollY, width]
				: [x, y + scrollY, width, height];
		});
	const first = geometry();
	const marker = document.querySelector(".next-more")?.textContent.trim();
	if (marker) return { marker };
	const changed = [];
	const counts = new Set();
	for (
		let stop = Number(slider.min);
		stop <= Number(slider.max);
		stop += Number(slider.step)
	) {
		slider.value = String(stop);
		slider.dispatchEvent(new Event("input"));
		await new Promise((resolve) => requestAnimationFrame(resolve));
		const boxes = geometry();
		if (
			boxes.some((box, index) =>
				box.some((value, edge) => Math.abs(value - first[index][edge]) > 1),
			)
		)
			changed.push(stop);
		counts.add(next.querySelectorAll("li[data-end]:not([hidden])").length);
	}
	slider.value = initial;
	slider.dispatchEvent(new Event("input"));
	await new Promise((resolve) => requestAnimationFrame(resolve));
	return {
		marker: marker ?? null,
		changed,
		counts: [...counts].sort((firstEntry, second) => {
			const firstText = String(firstEntry);
			const secondText = String(second);
			return Number(firstText > secondText) - Number(firstText < secondText);
		}),
	};
};

test.describe("Family source links, table controls and motion", () => {
	let page;
	test.beforeAll(() => {
		if (FRAME_DIR) mkdirSync(FRAME_DIR, { recursive: true });
	});
	test.beforeEach(async () => {
		page = await loadPreviewPage(process.env.LOOK_BROWSER_PORT ?? "9752");
	});
	test.afterEach(async () => {
		await page?.close();
		page = undefined;
	});

	const read = (probe, ...args) =>
		page.js(`(${probe})(...${JSON.stringify(args)})`);
	const visit = async ({ product, address, view, id }) => {
		const path = address.split(QUERY_OR_FRAGMENT_PATTERN, 1)[0];
		const url = FAMILY_ELEMENT_BUILD
			? new URL(
					`${product}/${path || "index.html"}${address.slice(path.length)}`,
					FAMILY_ELEMENT_BUILD,
				).href
			: builtAddress(product, address);
		if (!(await page.load(url, view))) throw new Error(`Could not load ${url}`);
		if (product === "cloudforest" && address.includes("state=")) {
			await waitFor("#table:not([hidden]) .tools");
		}
		if (PLANT && FAULTS[id])
			await read((css) => {
				const style = document.createElement("style");
				style.textContent = css;
				document.head.append(style);
			}, FAULTS[id]);
	};
	const waitFor = async (selector) => {
		for (let attempt = 0; attempt < WAIT_ATTEMPTS; attempt++) {
			if (
				await page.js(
					`document.querySelector(${JSON.stringify(selector)})?.checkVisibility()`,
					{ navigating: true },
				)
			)
				return;
			await sleep(WAIT_INTERVAL);
		}
	};
	const press = async (selector) => {
		if (
			!(await page.press(`document.querySelector(${JSON.stringify(selector)})`))
		)
			throw new Error(`Missing control ${selector}`);
	};
	const frame = async ({ id, view, name, selector }) => {
		if (!FRAME_DIR) return;
		await page.settle({ holdLoops: true });
		if (id === "ladder-speech-left")
			await read(() => {
				for (const animation of document
					.querySelector(".table-speech")
					.getAnimations()) {
					animation.pause();
					animation.currentTime = 0;
				}
			});
		if (selector)
			await read(async (targetSelector) => {
				document
					.querySelector(targetSelector)
					?.scrollIntoView({ block: "center", behavior: "instant" });
				await new Promise((resolve) => requestAnimationFrame(resolve));
			}, selector);
		writeFileSync(
			join(FRAME_DIR, `${id}-${view.width}-${name}.png`),
			await page.captureFrame(),
		);
	};
	const registerViewportCase = (id, title, check) => {
		const createFamilyElementObservationsViewCase =
			({ view }) =>
			async (context) => {
				await check(view, id, context);
				assert.deepEqual(page.errors(), []);
			};
		for (const view of VIEWS)
			test(
				`${title} at ${view.width}`,
				usingBrowser(createFamilyElementObservationsViewCase({ view })),
			);
	};

	registerFamilySourceAndForestCases({
		registerViewportCase,
		visit,
		s3: S3,
		read,
		retirementRows,
		frame,
		retirementColumns: RETIREMENT_COLUMNS,
		tolerance: TOLERANCE,
		retirements: RETIREMENTS,
		sourcePages: SOURCE_PAGES,
		linkPaint,
		compactLinkMaxWidth: COMPACT_LINK_MAX_WIDTH,
		compactLinkGap: COMPACT_LINK_GAP,
		linkGap: LINK_GAP,
		table: TABLE,
		press,
		waitFor,
		plant: PLANT,
		ladder: LADDER,
		owlPlacement,
		games: GAMES,
		faults: FAULTS,
		rulePaint,
	});

	registerSourceMotionAndSunsetCases({
		registerViewportCase,
		sunsetDays: SUNSET_DAYS,
		visit,
		read,
		entryLinks,
		frame,
		tolerance: TOLERANCE,
		chimeRightColumn: CHIME_RIGHT_COLUMN,
		chimeLinks: CHIME_LINKS,
		animatedDrawings: ANIMATED_DRAWINGS,
		table: TABLE,
		sunsetRegisterEntries: SUNSET_REGISTER_ENTRIES,
		clockTextPattern: CLOCK_TEXT_PATTERN,
		games: GAMES,
		handFaces,
		plant: PLANT,
		nextStops,
		nextSlots: NEXT_SLOTS,
	});
});
