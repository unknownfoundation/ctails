import assert from "node:assert/strict";

const buildSetQuizKeepsBackStartCases = ({
	opened,
	setup,
	assertWindowActions,
	page,
	windowBoxes,
	width,
	at,
	caseOnePixel,
	caseHalfPixel,
	ready,
	caseShadow0PxPattern,
}) => [
	[
		"Set the quiz keeps Back and Start in a footer under a rule inside the window's inset, Start in the accent",
		async () => {
			// Start takes the muted look of an action not yet available until the questions have loaded
			await opened(
				setup,
				() =>
					document.querySelector("dialog:modal") !== null &&
					document.querySelector(
						"#dialog-set [data-do=start]:not(:disabled)",
					) !== null,
			);
			assertWindowActions(
				await page.read(
					windowBoxes,
					"#dialog-set",
					"#dialog-set .length-choice",
					"#dialog-set .length-choice:has(:checked)",
				),
				`Set the quiz at ${width}`,
				{ settings: true },
			);
		},
	],
	[
		"a window with one action keeps that action at the end of the row, inside the window's padding",
		async () => {
			await opened(
				at("?screen=question&pause=tab-hidden"),
				() => document.querySelector("#dialog-away")?.open === true,
			);
			const window = await page.read(windowBoxes, "#dialog-away", null, null);
			assert.equal(window.actions.length, 1, "the window holds one action");
			const [action] = window.actions;
			assert.ok(
				Math.abs(window.dialog.right - window.padding.right - action.right) <=
					caseOnePixel,
				"the action ends at " +
					action.right +
					", the padding box at " +
					(window.dialog.right - window.padding.right),
			);
			assert.ok(
				action.left >= window.dialog.left + window.padding.left - caseHalfPixel,
				"the action starts inside the inset",
			);
			assert.ok(
				Math.abs(action.right - action.left - action.natural) <= caseOnePixel,
				"the action fits its label and padding",
			);
		},
	],
	[
		"an open window of Balloon casts the hard offset shadow of the sheet token, and the page does not scroll sideways",
		async () => {
			await opened(setup, ready);
			const look = await page.read(() => {
				const dialog = document.querySelector("#dialog-set");
				const probe = document.createElement("span");
				probe.style.boxShadow = "var(--sheet-shadow)";
				document.body.append(probe);
				const token = getComputedStyle(probe).boxShadow;
				probe.remove();
				return {
					shadow: getComputedStyle(dialog).boxShadow,
					token,
					sideways: document.documentElement.scrollWidth > innerWidth,
				};
			});
			assert.equal(look.shadow, look.token);
			assert.match(look.shadow, caseShadow0PxPattern, "solid with an offset");
			assert.equal(look.sideways, false);
		},
	],
	[
		"the first visit chooses two minutes and explicit times remain selectable",
		async () => {
			for (const [address, seconds] of [
				[setup, "120"],
				[`${setup}&question-time=60`, "60"],
				[`${setup}&question-time=180`, "180"],
			]) {
				await opened(address, ready);
				assert.equal(
					await page.read(
						() => document.querySelector(".time-choices input:checked").value,
					),
					seconds,
				);
			}
		},
	],
];

const buildLengthAreaCannotServeMutedCases = ({
	opened,
	short,
	ready,
	page,
	dashedControls,
	home,
	caseBarSettle,
	caseBarReadings,
	caseBarGap,
}) => [
	[
		"a length the area cannot serve is muted, says why in its name and takes no press, with a solid outline",
		async () => {
			await opened(short, ready);
			const options = await page.read(() => {
				const available = document.querySelector(
					"#dialog-set .length-choice:not([aria-disabled]) > span",
				);
				return [
					...document.querySelectorAll(
						'#dialog-set .length-choice[aria-disabled="true"]',
					),
				].map((label) => {
					const input = label.querySelector("input");
					const face = getComputedStyle(label.querySelector(":scope > span"));
					return {
						struck: face.textDecorationLine,
						name: input.labels[0].textContent,
						length: input.value,
						disabled: input.disabled,
						outline: face.outlineStyle,
						muted: face.color !== getComputedStyle(available).color,
					};
				});
			});
			assert.ok(options.length > 0, "Identity has a length it cannot serve");
			for (const option of options) {
				assert.equal(
					option.name,
					`${option.length}, This area has too few questions for this length.`,
				);
				assert.equal(option.struck, "none");
				assert.ok(option.disabled);
				assert.equal(option.outline, "solid");
				assert.ok(option.muted);
			}
			assert.deepEqual(await page.read(dashedControls), []);
		},
	],
	[
		"the bar of the time left runs down continuously: two readings 250 ms apart within one second differ",
		async () => {
			await opened(
				home,
				() => document.querySelector(".quiz-row:not(:disabled)") !== null,
			);
			await page.pointer(".quiz-row");
			await page.until(
				() =>
					document.querySelector(
						"#dialog-set [data-do=start]:not(:disabled)",
					) !== null,
				"Start did not become available",
			);
			{
				await page.pointer("#dialog-set [data-do=start]");
				await page.until(
					() =>
						document.querySelector(".question.is-current .bar-fill") !== null,
					"no question opened",
				);
				const measuredWidth = () =>
					page.read(
						() =>
							document
								.querySelector(".question.is-current .bar-fill")
								.getBoundingClientRect().width,
					);
				await new Promise((resolve) => setTimeout(resolve, caseBarSettle));
				const readings = [];
				for (let reading = 0; reading < caseBarReadings; reading++) {
					readings.push(await measuredWidth());
					await new Promise((resolve) => setTimeout(resolve, caseBarGap));
				}
				assert.ok(
					readings.every(
						(reading, index) => index === 0 || reading < readings[index - 1],
					),
					`the bar ran ${readings.join(" > ")}`,
				);
				assert.equal(
					await page.read(
						() =>
							getComputedStyle(
								document.querySelector(".question.is-current .bar-fill"),
							).transitionTimingFunction,
					),
					"linear",
					"the run is one straight run",
				);
			}
		},
	],
];

const buildRowsQuizzesStandControlGapCases = ({
	opened,
	home,
	page,
	caseQuestionsTextPattern,
	width,
	casePhone,
	casePhoneFirstScreenRows,
}) => [
	[
		"the rows of quizzes stand a control gap apart, each two lines with its count under the name, whole",
		async () => {
			await opened(
				home,
				() => document.querySelector(".quiz-row:not(:disabled)") !== null,
			);
			const rows = await page.read(() => {
				const list = document.querySelector(".quizzes");
				const probe = document.createElement("span");
				probe.style.cssText =
					"padding-left:var(--control-gap);padding-right:var(--list-gap)";
				document.body.append(probe);
				const gaps = {
					control: parseFloat(getComputedStyle(probe).paddingLeft),
					list: parseFloat(getComputedStyle(probe).paddingRight),
				};
				probe.remove();
				const all = [...document.querySelectorAll(".quiz-row")].map((row) => {
					const name = row.querySelector(".quiz-name").getBoundingClientRect();
					const count = row.querySelector(".quiz-count");
					const box = count.getBoundingClientRect();
					return {
						count: count.textContent.trim(),
						below: box.top >= name.bottom - 1,
						whole: count.scrollWidth <= count.clientWidth + 1,
						visible: box.width > 0,
					};
				});
				const firstScreen = [...document.querySelectorAll(".quiz-row")].filter(
					(row) => row.getBoundingClientRect().bottom <= innerHeight,
				).length;
				return {
					gap: parseFloat(getComputedStyle(list).rowGap),
					gaps,
					all,
					firstScreen,
				};
			});
			assert.equal(rows.gap, rows.gaps.control);
			assert.ok(rows.gap > rows.gaps.list);
			for (const row of rows.all)
				assert.ok(
					caseQuestionsTextPattern.test(row.count) &&
						row.below &&
						row.whole &&
						row.visible,
					JSON.stringify(row),
				);
			const figures = rows.all.map((row) => Number(row.count.split(" ")[0]));
			assert.equal(
				figures[0],
				figures.slice(1).reduce((sum, figure) => sum + figure, 0),
				"all areas carries the whole count",
			);
			if (width === casePhone.width)
				assert.ok(
					rows.firstScreen >= casePhoneFirstScreenRows,
					`the first screen shows ${rows.firstScreen} rows`,
				);
		},
	],
];

export const buildBalloonSetupAndWindowCases = ({
	opened,
	setup,
	assertWindowActions,
	page,
	windowBoxes,
	width,
	at,
	onePixel: caseOnePixel,
	halfPixel: caseHalfPixel,
	ready,
	shadow0PxPattern: caseShadow0PxPattern,
	short,
	dashedControls,
	home,
	barSettle: caseBarSettle,
	barReadings: caseBarReadings,
	barGap: caseBarGap,
	questionsTextPattern: caseQuestionsTextPattern,
	phone: casePhone,
	phoneFirstScreenRows: casePhoneFirstScreenRows,
}) => [
	...buildSetQuizKeepsBackStartCases({
		opened,
		setup,
		assertWindowActions,
		page,
		windowBoxes,
		width,
		at,
		caseOnePixel,
		caseHalfPixel,
		ready,
		caseShadow0PxPattern,
	}),
	...buildLengthAreaCannotServeMutedCases({
		opened,
		short,
		ready,
		page,
		dashedControls,
		home,
		caseBarSettle,
		caseBarReadings,
		caseBarGap,
	}),
	...buildRowsQuizzesStandControlGapCases({
		opened,
		home,
		page,
		caseQuestionsTextPattern,
		width,
		casePhone,
		casePhoneFirstScreenRows,
	}),
];
