// The owners' final review measures the rendered subjects and their unchanged neighbours.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, before, beforeEach, describe, it } from "node:test";
import { sleep } from "../lib/browser.mjs";
import { openPage } from "../../scripts/look/page.mjs";
import { builtAddress, DESKTOP, VIEWS } from "./built-address.mjs";
import { PAUSE_WORDS } from "../table/pause-actions.mjs";
import TABLE_LAYOUT from "../../src/cloudforest/config/table-layout.json" with {
	type: "json",
};

const FRAME_DIR = process.env.OWNER_FRAMES;
const OWNER_BUILD = process.env.OWNER_BUILD;
const PLANT = process.env.OWNER_PLANT === "1";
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
const TABLE = "?state=choose";
const LADDER = "?game=ladder&state=choose";
const GAMES = [
	["last-card", TABLE],
	["ladder", LADDER],
	["collect", "?game=collect&state=ready"],
	["flash", "?game=flash&state=pick&seats=4"],
];
const CHIME_LINKS = [
	"AWS page",
	"AWS lifecycle list",
	"Further reading",
	"Search the web",
];
const SUNSET_DAYS = ["", "?at=2027-05"];
const SOURCE_PAGES = [
	["cloudsoup", S3, "#amazon-s3--data-protection [data-web-search]"],
	["cloudballoon", "?state=right", ".source-links-compact"],
	["cloudforest", "?state=right", ".source-links-large"],
	["cloudsunset", "#snowball-edge", null],
];
const RETIREMENTS = ["s3-object-lambda", "s3-select"];

const FAULTS = {
	"OX.01": ".retire.is-part {display:block !important}",
	"OX.02":
		'.source-link::before {content:"" !important; display:block !important; flex:0 0 var(--sign)}',
	"OX.03": "#amazon-s3--choosing {margin-block-start:5rem !important}",
	"OX.05": "#over {order:-1}",
	"OX.06":
		'.table[data-engine="ladder"] .table-speech {inset-inline-end:0 !important;inset-block-end:calc(100% + 8px) !important}',
	"OX.07":
		".rules .rule-picture .cb::before {box-shadow:0 2px 2px black !important}",
	"OX.08":
		"#amazon-chime .source-links > li:last-child {flex-basis:100%}" +
		"@media (max-width:24rem) { #amazon-chime .source-links {display:flex;flex-wrap:nowrap} }",
	"OX.09":
		'.table[data-engine="ladder"] .seat.is-turn .hand > li:nth-child(2) { transform:translateX(-100%) }',
};

function handFaces() {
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
				return [...card.querySelectorAll(".corner :is(.rk,.sign)")]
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
}

function retirementRows() {
	return [...document.querySelectorAll(".retire-parts > .retire")].map(
		(row) => {
			const cells = [...row.children].map((element) =>
				element.getBoundingClientRect().toJSON(),
			);
			const link = row.querySelector("a");
			return {
				cells,
				name: row.firstElementChild.textContent.trim(),
				state: row.querySelector(".st").textContent.trim(),
				replacement: row.querySelector(".repl").textContent.trim(),
				href: link?.hash,
			};
		},
	);
}

function linkPaint() {
	return [...document.querySelectorAll("a:is(.source-link,.web-search-mark)")]
		.filter((link) => link.checkVisibility())
		.map((link) => {
			const box = link.getBoundingClientRect();
			const label = link
				.querySelector(":scope > span:not(.vh)")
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
				stretched: Boolean(link.closest(".sec-lists")),
				compact: Boolean(link.closest(".source-links-compact")),
			};
		});
}

function subsectionGaps() {
	const box = (selector) =>
		document.querySelector(selector).getBoundingClientRect();
	const head = box("#amazon-s3--choosing > .kind-head");
	const text = box("#amazon-s3--data-protection > .settings");
	const link = box("#amazon-s3--data-protection > .web-search-mark");
	const facts = box("#amazon-s3--numbers > .sec-head");
	const choice = box("#amazon-s3--choosing");
	return {
		subsection: head.top - text.bottom - link.height,
		choosing: facts.top - choice.bottom,
	};
}

function owlPlacement() {
	const owl = document.querySelector(".c-owl").getBoundingClientRect();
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
}

function rulePaint() {
	const sheet = document.querySelector("main .rules-page");
	const cardParts =
		".rule-picture, .rule-picture :is(.card, .cb, .corner, .field, .art, .sign, .effect-sign, .rule-deck-example, .rule-levels)";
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
			const surround = piece.matches(
				".rule-picture, .rule-deck-example, .rule-levels",
			);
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
		cards: sheet.querySelectorAll(".rule-picture :is(.card,.cb)").length,
		pieces: pieces.length,
	};
}

function entryLinks() {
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
}

async function nextStops() {
	const slider = document.querySelector('input[type="range"]');
	const next = document.querySelector(".next");
	const initial = slider.value;
	const register = document.querySelector("#register");
	const subjects = [next, ...next.parentElement.children].filter(
		(element) =>
			element === next ||
			(element.compareDocumentPosition(next) &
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
	return { marker: marker ?? null, changed, counts: [...counts].sort() };
}

describe("Final owners’ remarks", () => {
	let page;
	before(() => {
		if (FRAME_DIR) mkdirSync(FRAME_DIR, { recursive: true });
	});
	beforeEach(async () => {
		page = await openPage(process.env.LOOK_BROWSER_PORT ?? "9752");
	});
	afterEach(async () => {
		await page?.close();
		page = undefined;
	});

	const read = (probe, ...args) =>
		page.js(`(${probe})(...${JSON.stringify(args)})`);
	async function visit(product, address, view, id) {
		const path = address.split(/[?#]/, 1)[0];
		const url = OWNER_BUILD
			? new URL(
					product + "/" + (path || "index.html") + address.slice(path.length),
					OWNER_BUILD,
				).href
			: builtAddress(product, address);
		if (!(await page.load(url, view))) throw new Error("Could not load " + url);
		if (product === "cloudforest" && address.includes("state=")) {
			await waitFor("#table:not([hidden]) .tools");
		}
		if (PLANT && FAULTS[id])
			await read((css) => {
				const style = document.createElement("style");
				style.textContent = css;
				document.head.append(style);
			}, FAULTS[id]);
	}
	async function waitFor(selector) {
		for (let attempt = 0; attempt < WAIT_ATTEMPTS; attempt++) {
			if (
				await read(
					(selector) => document.querySelector(selector)?.checkVisibility(),
					selector,
				)
			)
				return;
			await sleep(WAIT_INTERVAL);
		}
	}
	async function press(selector) {
		if (
			!(await page.press(`document.querySelector(${JSON.stringify(selector)})`))
		)
			throw new Error("Missing control " + selector);
	}
	async function frame(id, view, name, selector) {
		if (!FRAME_DIR) return;
		await page.settle({ holdLoops: true });
		if (id === "OX.06")
			await read(() => {
				for (const animation of document
					.querySelector(".table-speech")
					.getAnimations()) {
					animation.pause();
					animation.currentTime = 0;
				}
			});
		if (selector)
			await read(async (selector) => {
				document
					.querySelector(selector)
					?.scrollIntoView({ block: "center", behavior: "instant" });
				await new Promise((resolve) => requestAnimationFrame(resolve));
			}, selector);
		writeFileSync(
			join(FRAME_DIR, `${id}-${view.width}-${name}.png`),
			await page.frame(),
		);
	}
	function ownerCase(id, title, check) {
		for (const view of VIEWS)
			it(id + " " + title + " at " + view.width, async (context) => {
				await check(view, id, context);
				assert.deepEqual(page.errors(), []);
			});
	}

	ownerCase(
		"OX.01",
		"retired features align four cells per row",
		async (view, id) => {
			await visit("cloudsoup", S3, view, id);
			const rows = await read(retirementRows);
			await frame(id, view, "cloudsoup", ".retire-parts");
			assert.ok(
				rows.length === 2 &&
					rows.every(
						({ cells }) =>
							cells.length === RETIREMENT_COLUMNS &&
							cells.every(
								(cell, index) =>
									Math.abs(cell.top - cells[0].top) <= TOLERANCE &&
									Math.abs(cell.left - rows[0].cells[index].left) <=
										TOLERANCE &&
									(!index || cell.left >= cells[index - 1].right - TOLERANCE),
							),
					),
				JSON.stringify(rows),
			);
			assert.deepEqual(
				rows.map((row) => row.href),
				RETIREMENTS.map((id) => "#" + id),
			);
			assert.deepEqual(
				rows.map((row) => row.name),
				["Amazon S3 Object Lambda", "Amazon S3 Select"],
			);
			assert.ok(
				rows.every(
					(row) =>
						row.state === "No new customers" &&
						row.replacement.startsWith("Move to "),
				),
			);
		},
	);

	ownerCase(
		"OX.02",
		"fitted source buttons keep even insets and stretched source buttons centre the label and mark together",
		async (view, id) => {
			const samples = [];
			for (const [product, address, selector] of SOURCE_PAGES) {
				await visit(product, address, view, id);
				const links = await read(linkPaint);
				await frame(id, view, product, selector);
				samples.push({
					product,
					count: links.length,
					stretched: links.filter((link) => link.stretched).length,
					off: links.filter(
						({
							start,
							end,
							centreOffset,
							padding,
							markGap,
							stretched,
							compact,
						}) => {
							const gap =
								compact && view.width <= COMPACT_LINK_MAX_WIDTH
									? COMPACT_LINK_GAP
									: LINK_GAP;
							if (markGap !== null && Math.abs(markGap - gap) > TOLERANCE)
								return true;
							if (Math.abs(padding[0] - padding[1]) > TOLERANCE) return true;
							return stretched
								? centreOffset > TOLERANCE
								: Math.abs(start - end) > TOLERANCE ||
										start < padding[0] - TOLERANCE ||
										end < padding[1] - TOLERANCE;
						},
					),
				});
			}
			assert.ok(
				samples.every(({ count, off }) => count > 0 && off.length === 0),
				JSON.stringify(samples),
			);
			assert.ok(
				samples.find((sample) => sample.product === "cloudsunset").stretched >
					0,
			);
		},
	);

	ownerCase(
		"OX.03",
		"space below subsection text fits within the space after Choosing",
		async (view, id) => {
			await visit("cloudsoup", S3, view, id);
			const gaps = await read(subsectionGaps);
			await frame(
				id,
				view,
				"cloudsoup",
				"#amazon-s3--data-protection > .web-search-mark",
			);
			assert.ok(
				gaps.subsection > 0 && gaps.subsection <= gaps.choosing + TOLERANCE,
				JSON.stringify(gaps),
			);
		},
	);

	ownerCase(
		"OX.04",
		"Cloud Forest opens End game from the family link and ends directly from Pause",
		async (view, id) => {
			await visit("cloudforest", TABLE, view, id);
			await press(".fam-forest");
			await waitFor("#leave[open]");
			assert.equal(
				await read(() =>
					document.activeElement.matches("#leave [data-go=resume]"),
				),
				true,
			);
			await press("#leave [data-go=resume]");
			await waitFor('#table[data-cover=""]');
			await press("#pause");
			await waitFor('#table[data-cover="paused"] #cover');
			if (PLANT)
				await read(() => {
					document.querySelector(
						"#cover [data-paused-tool=end] .tool-word",
					).textContent = "Leave";
				});
			const words = await read(() =>
				[...document.querySelectorAll("#cover-h, .pause-actions > *")].map(
					(element) => element.textContent.trim(),
				),
			);
			await frame(id, view, "cloudforest");
			assert.deepEqual(words, ["Paused", "End game", "Rules", "Play on"]);
			assert.equal(await read(() => document.activeElement.id), "cover-h");
			await press("#cover [data-paused-tool=end]");
			await waitFor('main[data-screen="setup"] #setup-h:focus');
			assert.equal(await read(() => document.activeElement.id), "setup-h");
		},
	);

	ownerCase(
		"OX.05",
		"table tools lead to Pause, Rules and End game in order",
		async (view, id) => {
			await visit("cloudforest", TABLE, view, id);
			const order = await read(() =>
				[...document.querySelectorAll(".tools > .tool")].map((control) => ({
					id: control.id,
					left: control.getBoundingClientRect().left,
					rules:
						control.id === "rules-open" ? control.getAttribute("href") : null,
				})),
			);
			await frame(id, view, "cloudforest");
			assert.deepEqual(
				order.map((control) => control.id),
				["pause", "rules-open", "over"],
			);
			assert.ok(
				order.every(
					(control, index) =>
						index === 0 || control.left > order[index - 1].left,
				),
			);
			assert.equal(order[1].rules, "rules-last-card.html");
		},
	);

	ownerCase(
		"OX.06",
		"Ladder speech stands at its owl\u2019s left at both widths",
		async (view, id) => {
			await visit("cloudforest", LADDER, view, id);
			const geometry = await read(owlPlacement);
			await frame(id, view, "ladder");
			const atLeft =
				geometry &&
				geometry.speech.right <= geometry.owl.left &&
				geometry.speech.height > 0;
			assert.ok(atLeft && !geometry.overTools, JSON.stringify(geometry));
		},
	);

	ownerCase(
		"OX.07",
		"every card icon in every rules reading has no background plate or shadow",
		async (view, id, context) => {
			const readings = [];
			for (const [game, address] of GAMES) {
				for (const from of ["setup", "play"]) {
					await visit("cloudforest", from === "setup" ? "" : address, view, id);
					await press(
						from === "play"
							? "#rules-open"
							: 'a[href="rules-' + game + '.html"]',
					);
					await waitFor('main[data-engine="' + game + '"] .rules-page');
					if (PLANT)
						await read((css) => {
							const style = document.createElement("style");
							style.textContent = css;
							document.head.append(style);
						}, FAULTS[id]);
					readings.push({ game, from, ...(await read(rulePaint)) });
					await frame(id, view, game + "-" + from, "main .rules-page");
					await frame(
						id,
						view,
						game + "-" + from + "-scrolled",
						"main .rule-picture",
					);
				}
			}
			assert.deepEqual(
				readings.map((row) => [row.game, row.from, row.painted]),
				readings.map((row) => [row.game, row.from, []]),
			);
			assert.ok(
				readings.every((row) => row.cards > 0 && row.pieces >= row.cards),
			);
			const cards = readings.reduce((total, row) => total + row.cards, 0);
			const pieces = readings.reduce((total, row) => total + row.pieces, 0);
			context.diagnostic(
				`${readings.length} readings, ${cards} card icons, ${pieces} elements inspected`,
			);
		},
	);

	ownerCase(
		"OX.08",
		"Chime source links share a row wherever their full widths fit",
		async (view, id) => {
			const layouts = [];
			for (const day of SUNSET_DAYS) {
				await visit("cloudsunset", day + "#amazon-chime", view, id);
				layouts.push(await read(entryLinks));
				await frame(id, view, day ? "sunset-night" : "sunset-dusk");
			}
			for (const { column, links, gap } of layouts) {
				const available = column[1];
				const needed =
					links.reduce((total, link) => total + link.natural, 0) +
					gap * (links.length - 1);
				const oneRow = links.every(
					(link) => Math.abs(link.top - links[0].top) <= TOLERANCE,
				);
				assert.ok(
					links.every(
						(link) =>
							link.fits && Math.abs(link.width - link.natural) <= TOLERANCE,
					),
					JSON.stringify(layouts),
				);
				if (view.width === DESKTOP.width)
					assert.ok(Math.abs(available - CHIME_RIGHT_COLUMN) <= TOLERANCE);
				assert.equal(oneRow, needed <= available, JSON.stringify(layouts));
			}
			for (const { links } of layouts)
				assert.deepEqual(
					links.map((link) => link.label),
					CHIME_LINKS,
				);
		},
	);

	ownerCase(
		"OX.11",
		"animated artwork has a pointer cursor",
		async (view, id) => {
			const sites = Object.entries(ANIMATED_DRAWINGS);
			const drawings = [];
			for (const [product, count] of sites) {
				await visit(product, product === "cloudforest" ? TABLE : "", view, id);
				const marked = await read(() =>
					[...document.querySelectorAll("[data-animated-press]")].map(
						(drawing) => [
							drawing.getAttribute("class"),
							getComputedStyle(drawing).cursor,
						],
					),
				);
				drawings.push({ product, count, marked });
				await frame(id, view, product);
			}
			assert.ok(
				drawings.every(
					({ count, marked }) =>
						marked.length >= count &&
						marked.every(([, cursor]) => cursor === "pointer"),
				),
				JSON.stringify(drawings),
			);
		},
	);

	it("OX.14 every fitting Sunset entry has one row of links at 1440", async () => {
		await visit("cloudsunset", "", DESKTOP, "OX.14");
		const { entries, failures } = await read((tolerance) => {
			for (const group of document.querySelectorAll("#register details"))
				group.open = true;
			const entries = [
				...document.querySelectorAll("#register .rows > li:has(> .row)"),
			];
			const failures = [];
			for (const entry of entries) {
				const row = entry.querySelector(":scope > .row");
				const open = row.classList.contains("is-open");
				row.classList.add("is-open");
				const list = entry.querySelector(".card .source-links");
				if (list) {
					const items = [...list.children];
					const bounds = list.getBoundingClientRect();
					const boxes = items.map((item) => item.getBoundingClientRect());
					const natural = list.cloneNode(true);
					natural.style.cssText =
						"position:absolute;visibility:hidden;inline-size:max-content;max-inline-size:none;flex-wrap:nowrap";
					list.after(natural);
					const width = natural.getBoundingClientRect().width;
					natural.remove();
					const fits = boxes.every(
						(box) =>
							box.width > 0 &&
							box.right <= bounds.right + tolerance &&
							box.left >= bounds.left - tolerance,
					);
					const oneRow = boxes.every(
						(box) => Math.abs(box.top - boxes[0].top) <= tolerance,
					);
					if (!fits || width <= bounds.width !== oneRow)
						failures.push({ id: entry.id, width, available: bounds.width });
				}
				row.classList.toggle("is-open", open);
			}
			return { entries: entries.length, failures };
		}, TOLERANCE);
		assert.deepEqual(failures, []);
		assert.equal(
			entries,
			SUNSET_REGISTER_ENTRIES,
			"the whole register was checked",
		);
	});

	ownerCase(
		"OX.21",
		"only the pause window stands over the covered game",
		async (view, id) => {
			await visit("cloudforest", "?state=paused", view, id);
			const cover = await read(() => {
				const curtain = document.querySelector("#cover");
				const bar = document.querySelector(".fam").getBoundingClientRect();
				const bounds = curtain.getBoundingClientRect();
				return {
					coversViewport:
						bounds.top <= bar.bottom &&
						bounds.bottom >= innerHeight &&
						bounds.left <= 0 &&
						bounds.right >= innerWidth,
					actions: [...curtain.querySelectorAll(".pause-actions > .tool")].map(
						(button) => button.textContent.trim(),
					),
					duplicate: document
						.querySelector(".tools")
						.checkVisibility({ visibilityProperty: true }),
					clock: curtain.querySelector("time")?.textContent,
				};
			});
			await frame(id, view, "paused");
			assert.ok(
				cover.coversViewport && !cover.duplicate,
				JSON.stringify(cover),
			);
			assert.deepEqual(cover.actions, PAUSE_WORDS);
			assert.match(cover.clock, /\d+:\d{2}/);
		},
	);

	ownerCase(
		"OX.24",
		"only the speaking owl takes focus among the table animals",
		async (view, id) => {
			await visit("cloudforest", TABLE, view, id);
			const controls = await read(() =>
				[...document.querySelectorAll(".critter")].map((animal) => [
					animal.className,
					animal.tabIndex,
					animal.getAttribute("aria-hidden"),
				]),
			);
			assert.deepEqual(
				controls.map(([, tabIndex, hidden]) => [tabIndex, hidden]),
				[
					[0, null],
					[-1, "true"],
					[-1, "true"],
				],
			);
			await read(() => document.querySelector(".c-owl").focus());
			await frame(id, view, "owl-focus");
			assert.equal(
				await read(() => document.activeElement.matches(".c-owl")),
				true,
			);
		},
	);

	ownerCase(
		"OX.09",
		"Ladder and Collect hands keep their minimum step and exposed corners",
		async (view, id) => {
			for (const [game, address] of GAMES.filter(
				([game]) => game === "ladder" || game === "collect",
			)) {
				await visit("cloudforest", address, view, id);
				const hands = await read(handFaces);
				await frame(id, view, game);
				assert.ok(hands.length > 0, game);
				assert.ok(
					hands.some((hand) => hand.steps.length > 0),
					game,
				);
				for (const hand of hands) {
					const { faceWidth, steps, clipped } = hand;
					assert.ok(
						faceWidth > 0 &&
							steps.every(
								(step) =>
									step + TOLERANCE >= faceWidth * TABLE_LAYOUT.leastStepShare,
							),
						JSON.stringify(hand),
					);
					assert.deepEqual(clipped, [], JSON.stringify(hand));
				}
			}
		},
	);

	ownerCase(
		"OX.10",
		"Next to go has no ellipsis and keeps its fixed height through the full dial",
		async (view, id) => {
			await visit("cloudsunset", "", view, id);
			if (PLANT)
				await read(() =>
					document
						.querySelector(".next-list")
						.insertAdjacentHTML("beforeend", '<li class="next-more">…</li>'),
				);
			const report = await read(nextStops);
			await frame(id, view, "sunset-dusk", ".next");
			await visit("cloudsunset", SUNSET_DAYS[1], view, id);
			await frame(id, view, "sunset-night", ".next");
			assert.equal(report.marker, null);
			assert.deepEqual(report.changed, []);
			assert.deepEqual(
				report.counts,
				Array.from({ length: NEXT_SLOTS + 1 }, (_, count) => count),
			);
		},
	);
});
