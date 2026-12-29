import assert from "node:assert/strict";
import { readForestEllipsis } from "./addresses/forest-ellipsis.mjs";

const checkTestAtViews = ({
	testAtViews,
	casePhone,
	caseMidDesktop,
	caseDesktop,
	page,
	caseGamesOnOffer,
	caseOnePixel,
}) => {
	testAtViews({
		name: "the page of the games has no orphan, cards as tall as their content, centred, in the windows' shape",
		views: [casePhone, caseMidDesktop, caseDesktop],
		run: async (viewport) => {
			await page.open("");
			const grid = await page.read(() => {
				const cards = [...document.querySelectorAll(".games .game")];
				const rows = new Map();
				for (const card of cards) {
					const top = Math.round(card.getBoundingClientRect().top);
					rows.set(top, (rows.get(top) ?? 0) + 1);
				}
				const probe = document.createElement("span");
				probe.style.cssText =
					"border-radius:var(--sheet-corner);box-shadow:var(--window-shadow-on-veil);padding:var(--space-5)";
				document.body.append(probe);
				const token = getComputedStyle(probe);
				const step = parseFloat(token.paddingLeft);
				const shape = {
					radius: token.borderTopLeftRadius + token.borderBottomRightRadius,
					shadow: token.boxShadow,
				};
				probe.remove();
				return {
					counts: [...rows.values()],
					slack: cards.map((card) => {
						const box = card.getBoundingClientRect();
						const parts = [...card.children].filter(
							(child) =>
								child.checkVisibility() &&
								getComputedStyle(child).position !== "absolute",
						);
						const content =
							Math.max(
								...parts.map((part) => part.getBoundingClientRect().bottom),
							) -
							Math.min(
								...parts.map((part) => part.getBoundingClientRect().top),
							);
						const pad =
							parseFloat(getComputedStyle(card).paddingTop) +
							parseFloat(getComputedStyle(card).paddingBottom);
						return box.height - content - pad;
					}),
					step,
					look: cards.map((card) => {
						const style = getComputedStyle(card);
						return {
							radius: style.borderTopLeftRadius + style.borderBottomRightRadius,
							shadow: style.boxShadow,
						};
					}),
					shape,
					centred: cards.flatMap((card) => {
						const mid =
							card.getBoundingClientRect().left +
							card.getBoundingClientRect().width / 2;
						return [
							...card.querySelectorAll(
								".game-mark, h3, .game-how, .game-seats",
							),
						].map((part) => {
							const range = document.createRange();
							range.selectNodeContents(part);
							const box = part.matches(".game-mark")
								? part.getBoundingClientRect()
								: range.getBoundingClientRect();
							return Math.abs(box.left + box.width / 2 - mid);
						});
					}),
				};
			});
			assert.equal(grid.counts.length > 0, true);
			if (viewport.width > casePhone.width)
				assert.ok(
					grid.counts.length === 1 || !grid.counts.includes(1),
					`no row holds one card: ${grid.counts}`,
				);
			else assert.deepEqual([...new Set(grid.counts)], [1]);
			if (viewport.width === caseDesktop.width)
				assert.deepEqual(grid.counts, [caseGamesOnOffer]);
			for (const slack of grid.slack)
				assert.ok(
					slack <= grid.step,
					`a card is no more than a step taller than its content: ${slack}`,
				);
			for (const look of grid.look) assert.deepEqual(look, grid.shape);
			for (const offset of grid.centred)
				assert.ok(
					offset <= caseOnePixel * 2,
					`a part of the card is on its axis: ${offset}`,
				);
		},
	});
};

const checkTestAtViews2 = ({
	testAtViews,
	casePhone,
	caseDesktop,
	caseControlShapeAddresses,
	page,
	pressableShapes,
	caseDashCheckAddresses,
	dashedControls,
}) => {
	testAtViews({
		name: "no pressable of Forest is an oval, on the pages of the setup, the question, the pause, the games and a live table with its critters",
		views: [casePhone, caseDesktop],
		run: async (viewport) => {
			for (const address of caseControlShapeAddresses) {
				await page.open(address);
				assert.deepEqual(
					await page.read(pressableShapes),
					[],
					`${address} at ${viewport.width}`,
				);
			}
		},
	});

	testAtViews({
		name: "no Forest control has a dashed border and Ladder keeps every height available",
		views: [caseDesktop],
		run: async () => {
			for (const address of caseDashCheckAddresses) {
				await page.open(address);
				assert.deepEqual(await page.read(dashedControls), [], address);
			}
			await page.open(
				"?screen=setup&step=game&game=ladder&seats=4&areas=identity",
			);
			const options = await page.read(() =>
				[...document.querySelectorAll("#set input[name=length]")].map(
					(input) => [input.value, input.disabled],
				),
			);
			assert.deepEqual(options, [
				["5", false],
				["10", false],
				["15", false],
			]);
		},
	});

	testAtViews({
		name: "the rules specimens use a readable ellipsis and keep the full area names at 360",
		views: [casePhone],
		run: async () => {
			await page.open("", { file: "rules-last-card.html" });
			const measured = await page.read((read) => {
				const specimens = [
					...document.querySelectorAll(".game-cards .caption-text"),
				].filter((text) => text.checkVisibility());
				const overflowing = specimens.filter(
					(text) => text.scrollWidth > text.clientWidth,
				);
				const valid = (text) => {
					const ellipsis = read(text);
					const bounds = text.getBoundingClientRect(),
						rim = text.closest(".caption").getBoundingClientRect();
					return (
						ellipsis?.name === text.textContent.trim() &&
						bounds.left >= rim.left - 1 &&
						bounds.right <= rim.right + 1
					);
				};
				const cuts = overflowing
					.filter((text) => !valid(text))
					.map((text) => text.textContent);
				const sample = overflowing.find(valid);
				if (!sample) return { count: overflowing.length, cuts };
				sample.style.textOverflow = "clip";
				const bareCut = valid(sample);
				sample.style.removeProperty("text-overflow");
				sample.setAttribute("aria-hidden", "true");
				const unnamed = valid(sample);
				sample.removeAttribute("aria-hidden");
				return { count: overflowing.length, cuts, bareCut, unnamed };
			}, readForestEllipsis);
			assert.ok(measured.count > 0);
			assert.deepEqual(measured.cuts, []);
			assert.equal(measured.bareCut, false);
			assert.equal(measured.unnamed, false);
		},
	});
};

const registerResultsKeepDangerRoleNewCases = ({
	testAtViews,
	casePhone,
	caseDesktop,
	page,
	test,
}) => {
	testAtViews({
		name: "Forest's rules pages put pictures and plain bullets in one column",
		views: [casePhone, caseDesktop],
		run: async () => {
			await page.open("", { file: "rules-last-card.html" });
			const rules = await page.read(() => {
				const sections = [
					...document.querySelectorAll(".rules-page .rules-sections section"),
				];
				const boxes = sections.map((section) =>
					section.getBoundingClientRect(),
				);
				const rows = [
					...document.querySelectorAll(".rules-page .rules-sections ul > li"),
				];
				return {
					columns: new Set(boxes.map((box) => box.left)).size,
					lists: sections.filter((section) =>
						section.querySelector(":scope > ul"),
					).length,
					total: sections.length,
					pictured: rows
						.filter((row) => row.querySelector(":scope > .rule-picture"))
						.map((row) => ({
							bullet: getComputedStyle(row).display.includes("list-item"),
							beside:
								row.firstElementChild.getBoundingClientRect().right <=
								row.lastElementChild.getBoundingClientRect().left,
						})),
					plain: rows
						.filter((row) => !row.querySelector(":scope > .rule-picture"))
						.map(
							(row) =>
								getComputedStyle(row).display.includes("list-item") &&
								getComputedStyle(row).listStyleType !== "none",
						),
				};
			});
			assert.equal(rules.columns, 1);
			assert.ok(rules.total > 0 && rules.lists === rules.total);
			assert.ok(
				rules.pictured.length > 0 &&
					rules.pictured.every((row) => row.beside && !row.bullet),
			);
		},
	});

	test("the results keep the danger role on New game", async () => {
		await page.open("?screen=end&game=last-card");
		const [action, danger] = await page.read(() => {
			const face = document.querySelector("#end-other > span");
			const probe = document.createElement("span");
			probe.style.background = "var(--verdict-wrong)";
			document.body.append(probe);
			const expected = getComputedStyle(probe).backgroundColor;
			probe.remove();
			return [getComputedStyle(face).backgroundColor, expected];
		});
		assert.equal(action, danger);
	});
};

export const registerForestRulesAndResultsWindowCases = ({
	testAtViews,
	phone: casePhone,
	midDesktop: caseMidDesktop,
	desktop: caseDesktop,
	page,
	gamesOnOffer: caseGamesOnOffer,
	onePixel: caseOnePixel,
	controlShapeAddresses: caseControlShapeAddresses,
	pressableShapes,
	dashCheckAddresses: caseDashCheckAddresses,
	dashedControls,
	test,
}) => {
	checkTestAtViews({
		testAtViews,
		casePhone,
		caseMidDesktop,
		caseDesktop,
		page,
		caseGamesOnOffer,
		caseOnePixel,
	});

	checkTestAtViews2({
		testAtViews,
		casePhone,
		caseDesktop,
		caseControlShapeAddresses,
		page,
		pressableShapes,
		caseDashCheckAddresses,
		dashedControls,
	});

	registerResultsKeepDangerRoleNewCases({
		testAtViews,
		casePhone,
		caseDesktop,
		page,
		test,
	});
};
