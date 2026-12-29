import assert from "node:assert/strict";

const readTableControlCentres = () => {
	return [...document.querySelectorAll("#pause, #rules-open, #over")].map(
		(button) => {
			const { left, top, width, height } = button.getBoundingClientRect();
			return button.contains(
				document.elementFromPoint(left + width / 2, top + height / 2),
			);
		},
	);
};

const checkTestAtViews = ({
	testAtViews,
	caseWidths,
	page,
	windowBoxes,
	assertWindowActions,
	casePhone,
	caseDesktop,
}) => {
	testAtViews({
		name: "every Forest window keeps its actions inside its padding by the family inset, at 360, 840 and 1440",
		views: caseWidths,
		run: async (viewport) => {
			for (const [address, dialog, options, chosen, settings] of [
				[
					"?screen=setup&step=players&game=last-card",
					"#set",
					null,
					null,
					false,
				],
				["?screen=setup&step=game&game=last-card", "#set", null, null, false],
				[
					"?screen=table&game=last-card&state=picked",
					"#question-window",
					".choice-item .choice-face",
					".choice[data-state=picked] .choice-face",
					true,
				],
			]) {
				await page.open(address);
				const measure = await page.read(windowBoxes, dialog, options, chosen);
				assertWindowActions(measure, `${address} at ${viewport.width}`, {
					settings,
				});
			}
		},
	});

	testAtViews({
		name: "Forest's setup, on both steps, has its actions as a footer under a rule, Back at the start, the main action at the end in the accent, no option overlapped",
		views: caseWidths,
		run: async (viewport) => {
			for (const address of [
				"?screen=setup&step=players&game=last-card",
				"?screen=setup&step=game&game=last-card",
			]) {
				await page.open(address);
				const measure = await page.read(
					windowBoxes,
					"#set",
					"#set [data-page-of]:not([hidden]) .set-choice, #set .chip",
					"#set .set-choice:has(input:checked)",
				);
				assertWindowActions(measure, `${address} at ${viewport.width}`, {
					settings: true,
				});
			}
		},
	});

	testAtViews({
		name: "the second setup step starts with Choose and Say, each on one line",
		views: [casePhone, caseDesktop],
		run: async () => {
			await page.open("?screen=setup&step=players&game=last-card");
			assert.equal(
				await page.read(
					() =>
						document.querySelectorAll(
							'#set [data-page-of="1"] input[name=answers]',
						).length,
				),
				0,
			);
			await page.open("?screen=setup&step=game&game=last-card");
			const group = await page.read(() => {
				const first = document.querySelector(
					'#set [data-page-of="2"] fieldset:not([hidden])',
				);
				return {
					legend: first.querySelector("legend").textContent,
					options: [...first.querySelectorAll(".set-choice")].map((option) => {
						const face = option.querySelector(".press-face");
						const range = document.createRange();
						range.selectNodeContents(face);
						return {
							text: option.textContent.trim(),
							lines: range.getClientRects().length,
							parts: face.children.length,
						};
					}),
				};
			});
			assert.equal(group.legend, "Answers");
			assert.deepEqual(group.options, [
				{ text: "Choose", lines: 1, parts: 0 },
				{ text: "Say", lines: 1, parts: 0 },
			]);
		},
	});
};

const checkTestAtViews2 = ({
	testAtViews,
	casePhone,
	caseDesktop,
	caseGameStates,
	page,
}) => {
	testAtViews({
		name: "the question window holds the step alone, and the table's three buttons stand live above it, while the pause window holds the three actions itself, in each of five games",
		views: [casePhone, caseDesktop],
		run: async (viewport) => {
			for (const [game, question] of caseGameStates) {
				await page.open(question);
				const held = await page.read((readCentres) => {
					const window = document.querySelector("#question-window");
					const centres = readCentres();
					return {
						open: window.open && window.checkVisibility(),
						tools: window.querySelectorAll("#pause, #rules-open, #over, .tools")
							.length,
						board: window.querySelectorAll(
							".heap, .centre, .seat, .board, .lanes",
						).length,
						centres,
					};
				}, readTableControlCentres);
				assert.ok(
					held.open,
					`${game} ${viewport.width}: the question window is open`,
				);
				assert.equal(held.tools, 0, `${game}: no table tool inside the window`);
				assert.equal(held.board, 0, `${game}: no board inside the window`);
				assert.deepEqual(
					held.centres,
					[true, true, true],
					game +
						": the bar's three buttons are hit at their centres under a question",
				);
				await page.open(question);
				await page.pointer("#pause");
				await page.until(
					() => document.querySelector("#table").dataset.cover === "paused",
					`${game}: a press on Pause did not cover the table`,
				);
				const cover = await page.read((readCentres) => {
					const element = document.querySelector("#cover");
					const centres = readCentres();
					return {
						visible: element.checkVisibility(),
						isDialog: element.localName === "dialog",
						actions: [
							...element.querySelectorAll(".pause-actions :is(a,button)"),
						].map((button) => button.textContent.trim()),
						modal: document.querySelectorAll("dialog:modal").length,
						centres,
						hiddenTools: [
							...document.querySelectorAll("#pause, #rules-open, #over"),
						].map((button) => getComputedStyle(button).visibility),
					};
				}, readTableControlCentres);
				assert.ok(
					cover.visible && !cover.isDialog && cover.modal === 0,
					`${game}: the pause is a cover on the table, not a native window`,
				);
				assert.deepEqual(
					cover.actions,
					["End game", "Rules", "Play on"],
					`${game}: the pause window holds End game, Rules and Play on`,
				);
				assert.deepEqual(
					cover.hiddenTools,
					["hidden", "hidden", "hidden"],
					`${game}: the bar's three buttons are hidden behind the pause window`,
				);
				assert.deepEqual(
					cover.centres,
					[false, false, false],
					`${game}: the bar's three buttons are not hit while paused`,
				);
			}
		},
	});
};

const checkTestAtViews3 = ({
	testAtViews,
	casePhone,
	caseDesktop,
	page,
	caseOnePixel,
}) => {
	testAtViews({
		name: "the window's action is the family's main button: no box of its own around it, the size and colours of the setup's main action",
		views: [casePhone, caseDesktop],
		run: async () => {
			await page.open("?screen=table&game=last-card&state=picked");
			const confirm = await page.read(() => {
				const row = document.querySelector(
					"#question-window .question-actions",
				);
				const button = row.querySelector(".action-button");
				const face = button.firstElementChild;
				const isPlain = (element) => {
					const style = getComputedStyle(element);
					return (
						style.backgroundColor === "rgba(0, 0, 0, 0)" &&
						style.borderTopWidth === "0px" &&
						style.boxShadow === "none"
					);
				};
				const style = getComputedStyle(face);
				const { width, height } = face.getBoundingClientRect();
				return {
					plain: isPlain(button),
					count: row.children.length,
					outer: button.getBoundingClientRect().width,
					width,
					height,
					background: style.backgroundColor,
					color: style.color,
					radius: style.borderTopLeftRadius,
				};
			});
			await page.open("?screen=setup&step=game&game=last-card");
			const start = await page.read(() => {
				const face = document.querySelector("#start").firstElementChild;
				const style = getComputedStyle(face);
				const { width, height } = face.getBoundingClientRect();
				return {
					width,
					height,
					background: style.backgroundColor,
					color: style.color,
					radius: style.borderTopLeftRadius,
				};
			});
			assert.ok(
				confirm.plain && confirm.count === 1,
				"the button has no plate, border or shadow of its own",
			);
			assert.ok(
				Math.abs(confirm.outer - confirm.width) <= caseOnePixel,
				"no outer box wider than the face: " +
					confirm.outer +
					" against " +
					confirm.width,
			);
			assert.deepEqual(
				{
					height: confirm.height,
					radius: confirm.radius,
					background: confirm.background,
					color: confirm.color,
				},
				{
					height: start.height,
					radius: start.radius,
					background: start.background,
					color: start.color,
				},
			);
			const natural = await page.read(() => {
				const face = document.querySelector("#start > span"),
					style = getComputedStyle(face),
					words = document.createRange();
				words.selectNodeContents(face);
				return (
					words.getBoundingClientRect().width +
					parseFloat(style.paddingLeft) +
					parseFloat(style.paddingRight)
				);
			});
			assert.ok(
				Math.abs(start.width - natural) <= caseOnePixel,
				"Start fits its label and padding",
			);
		},
	});
};

export const registerForestSetupAndQuestionWindowCases = ({
	testAtViews,
	widths: caseWidths,
	page,
	windowBoxes,
	assertWindowActions,
	phone: casePhone,
	desktop: caseDesktop,
	gameStates: caseGameStates,
	onePixel: caseOnePixel,
}) => {
	checkTestAtViews({
		testAtViews,
		caseWidths,
		page,
		windowBoxes,
		assertWindowActions,
		casePhone,
		caseDesktop,
	});

	checkTestAtViews2({
		testAtViews,
		casePhone,
		caseDesktop,
		caseGameStates,
		page,
	});

	checkTestAtViews3({
		testAtViews,
		casePhone,
		caseDesktop,
		page,
		caseOnePixel,
	});
};
