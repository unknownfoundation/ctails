import assert from "node:assert/strict";
import { test } from "../support/register-case.mjs";
import { DESKTOP } from "../support/look/built-pages.mjs";
import { PAUSE_WORDS } from "../../cloudforest/support/pause-actions.mjs";
import TABLE_LAYOUT from "../../../../src/cloudforest/config/table-layout/table.mjs";

const registerSourceLinkAndArtworkCases = ({
	registerViewportCase,
	caseSunsetDays,
	visit,
	read,
	entryLinks,
	frame,
	caseTolerance,
	caseChimeRightColumn,
	caseChimeLinks,
	caseAnimatedDrawings,
	caseTable,
}) => {
	registerViewportCase(
		"chime-link-row",
		"Chime source links share a row wherever their full widths fit",
		async (view, id) => {
			const layouts = [];
			for (const day of caseSunsetDays) {
				await visit({
					product: "cloudsunset",
					address: `${day}#amazon-chime`,
					view,
					id,
				});
				layouts.push(await read(entryLinks));
				await frame({ id, view, name: day ? "sunset-night" : "sunset-dusk" });
			}
			for (const { column, links, gap } of layouts) {
				const available = column[1];
				const needed =
					links.reduce((total, link) => total + link.natural, 0) +
					gap * (links.length - 1);
				const oneRow = links.every(
					(link) => Math.abs(link.top - links[0].top) <= caseTolerance,
				);
				assert.ok(
					links.every(
						(link) =>
							link.fits && Math.abs(link.width - link.natural) <= caseTolerance,
					),
					JSON.stringify(layouts),
				);
				if (view.width === DESKTOP.width)
					assert.ok(
						Math.abs(available - caseChimeRightColumn) <= caseTolerance,
					);
				assert.equal(oneRow, needed <= available, JSON.stringify(layouts));
			}
			for (const { links } of layouts)
				assert.deepEqual(
					links.map((link) => link.label),
					caseChimeLinks,
				);
		},
	);

	registerViewportCase(
		"artwork-pointer",
		"animated artwork has a pointer cursor",
		async (view, id) => {
			const sites = Object.entries(caseAnimatedDrawings);
			const drawings = [];
			for (const [product, count] of sites) {
				await visit({
					product,
					address: product === "cloudforest" ? caseTable : "",
					view,
					id,
				});
				const marked = await read(() =>
					[...document.querySelectorAll("[data-animated-press]")].map(
						(drawing) => [
							drawing.getAttribute("class"),
							getComputedStyle(drawing).cursor,
						],
					),
				);
				drawings.push({ product, count, marked });
				await frame({ id, view, name: product });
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
};

const registerFittingSunsetEntryHasOneCases = ({
	visit,
	read,
	caseTolerance,
	caseSunsetRegisterEntries,
	registerViewportCase,
	frame,
	caseClockTextPattern,
}) => {
	test("every fitting Sunset entry has one row of links at 1440", async () => {
		await visit({
			product: "cloudsunset",
			address: "",
			view: DESKTOP,
			id: "sunset-entry-link-fit",
		});
		const { entries, failures } = await read((tolerance) => {
			for (const group of document.querySelectorAll("#register details"))
				group.open = true;
			const selectedEntries = [
				...document.querySelectorAll("#register .rows > li:has(> .row)"),
			];
			const caseFailures = [];
			for (const entry of selectedEntries) {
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
						caseFailures.push({ id: entry.id, width, available: bounds.width });
				}
				row.classList.toggle("is-open", open);
			}
			return { entries: selectedEntries.length, failures: caseFailures };
		}, caseTolerance);
		assert.deepEqual(failures, []);
		assert.equal(
			entries,
			caseSunsetRegisterEntries,
			"the whole register was checked",
		);
	});

	registerViewportCase(
		"pause-window-stack",
		"only the pause window stands over the covered game",
		async (view, id) => {
			await visit({
				product: "cloudforest",
				address: "?screen=table&game=last-card&state=question&pause=pressed",
				view,
				id,
			});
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
			await frame({ id, view, name: "paused" });
			assert.ok(
				cover.coversViewport && !cover.duplicate,
				JSON.stringify(cover),
			);
			assert.deepEqual(cover.actions, PAUSE_WORDS);
			assert.match(cover.clock, caseClockTextPattern);
		},
	);
};

const registerOwlAndHandCases = ({
	registerViewportCase,
	visit,
	caseTable,
	read,
	frame,
	caseGames,
	handFaces,
	caseTolerance,
	casePlant,
	nextStops,
	caseSunsetDays,
	caseNextSlots,
}) => {
	registerViewportCase(
		"speaking-owl-focus",
		"only the speaking owl takes focus among the table animals",
		async (view, id) => {
			await visit({ product: "cloudforest", address: caseTable, view, id });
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
			await read(() => document.querySelector(".critter-owl").focus());
			await frame({ id, view, name: "owl-focus" });
			assert.equal(
				await read(() => document.activeElement.matches(".critter-owl")),
				true,
			);
		},
	);

	registerViewportCase(
		"hand-step-and-corners",
		"Ladder and Collect hands keep their minimum step and exposed corners",
		async (view, id) => {
			for (const [game, address] of caseGames.filter(
				([currentGame]) =>
					currentGame === "ladder" || currentGame === "collect",
			)) {
				await visit({ product: "cloudforest", address, view, id });
				const hands = await read(handFaces);
				await frame({ id, view, name: game });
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
									step + caseTolerance >=
									faceWidth * TABLE_LAYOUT.leastStepShare,
							),
						JSON.stringify(hand),
					);
					assert.deepEqual(clipped, [], JSON.stringify(hand));
				}
			}
		},
	);

	registerViewportCase(
		"next-to-go-height",
		"Next to go has no ellipsis and keeps its fixed height through the full dial",
		async (view, id) => {
			await visit({ product: "cloudsunset", address: "", view, id });
			if (casePlant)
				await read(() =>
					document
						.querySelector(".next-list")
						.insertAdjacentHTML("beforeend", '<li class="next-more">…</li>'),
				);
			const report = await read(nextStops);
			await frame({ id, view, name: "sunset-dusk", selector: ".next" });
			await visit({
				product: "cloudsunset",
				address: caseSunsetDays[1],
				view,
				id,
			});
			await frame({ id, view, name: "sunset-night", selector: ".next" });
			assert.equal(report.marker, null);
			assert.deepEqual(report.changed, []);
			assert.deepEqual(
				report.counts,
				Array.from({ length: caseNextSlots + 1 }, (_, count) => count),
			);
		},
	);
};

export const registerSourceMotionAndSunsetCases = ({
	registerViewportCase,
	sunsetDays: caseSunsetDays,
	visit,
	read,
	entryLinks,
	frame,
	tolerance: caseTolerance,
	chimeRightColumn: caseChimeRightColumn,
	chimeLinks: caseChimeLinks,
	animatedDrawings: caseAnimatedDrawings,
	table: caseTable,
	sunsetRegisterEntries: caseSunsetRegisterEntries,
	clockTextPattern: caseClockTextPattern,
	games: caseGames,
	handFaces,
	plant: casePlant,
	nextStops,
	nextSlots: caseNextSlots,
}) => {
	registerSourceLinkAndArtworkCases({
		registerViewportCase,
		caseSunsetDays,
		visit,
		read,
		entryLinks,
		frame,
		caseTolerance,
		caseChimeRightColumn,
		caseChimeLinks,
		caseAnimatedDrawings,
		caseTable,
	});

	registerFittingSunsetEntryHasOneCases({
		visit,
		read,
		caseTolerance,
		caseSunsetRegisterEntries,
		registerViewportCase,
		frame,
		caseClockTextPattern,
	});

	registerOwlAndHandCases({
		registerViewportCase,
		visit,
		caseTable,
		read,
		frame,
		caseGames,
		handFaces,
		caseTolerance,
		casePlant,
		nextStops,
		caseSunsetDays,
		caseNextSlots,
	});
};
