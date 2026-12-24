// Rendered cases for the windows of Cloud Forest and Cloud Balloon: where a window keeps its actions, how its settings
// differ from them, what the question window and the pause hold, and the shapes of Forest's controls.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { readForestEllipsis } from "./forest-ellipsis.mjs";

const PHONE = { width: 360, height: 740, mobile: true };
const TABLET = { width: 840, height: 900, mobile: false };
const DESKTOP = { width: 1440, height: 900, mobile: false };
const MID_DESKTOP = { width: 1000, height: 900, mobile: false };
const WIDTHS = [PHONE, TABLET, DESKTOP];
// the four games on the page of the games, in one row on a wide screen; the three choices of a question of types
const GAMES_ON_OFFER = 4;
const CHOICES_OF_A_QUESTION = 3;
const HALF_PIXEL = 0.5;
const ONE_PIXEL = 1;
const CONTRAST_AA = 4.5;
const BUTTON_HEIGHT = 44;
// readings of the bar a quarter second apart across three quarters of a second: a bar that steps once a second stands still in two of them
const BAR_SETTLE = 1100;
const BAR_GAP = 250;
const BAR_READINGS = 4;
// long enough for the clock to tick twice, so a bar that steps once a second has stepped
// three whole rows of quizzes stand on the first phone screen under the title and the clear action
const PHONE_FIRST_SCREEN_ROWS = 3;
// the four names of a question's kind (src/shared/locales/kind.mjs); none stands on a Balloon page
const KIND_WORDS = [
	"How it works",
	"What it is",
	"When to take it",
	"Which to pick",
];
const GAME_STATES = [
	["last-card", "?state=played"],
	["collect", "?game=collect&state=question"],
	["ladder", "?game=ladder&state=question"],
	["flash", "?game=flash&state=question"],
];
const ROUND_CHECK_ADDRESSES = [
	"?step=2",
	"?step=3",
	"?state=picked",
	"?state=right",
	"?state=paused",
	"",
	"?state=choose",
];
const DASH_CHECK_ADDRESSES = [
	"",
	"?step=3&game=collect&seats=4&areas=identity",
	"?step=2",
	"?state=picked",
	"?state=paused",
];

// the page side: each function is sent to the browser whole, so it holds no name of this file
const windowBoxes = (dialogSelector, optionSelector, chosenSelector) => {
	const dialog = document.querySelector(dialogSelector);
	if (!dialog?.checkVisibility()) return null;
	const box = (element) => {
		const { left, top, right, bottom } = element.getBoundingClientRect();
		return { left, top, right, bottom };
	};
	const style = getComputedStyle(dialog);
	const probe = document.createElement("span");
	probe.style.padding = "var(--panel-padding)";
	dialog.append(probe);
	const inset = parseFloat(getComputedStyle(probe).paddingLeft);
	probe.remove();
	const row = dialog.querySelector(".dialog-sheet-actions");
	const foot = row?.closest(".dialog-sheet-foot");
	const actions = row
		? [...row.querySelectorAll(".action-button")].filter((button) =>
				button.checkVisibility(),
			)
		: [];
	const headerActions = [...dialog.querySelectorAll("header .action-button")]
		.filter((button) => button.checkVisibility())
		.map((button) => {
			const { left, top, right, bottom } = button.getBoundingClientRect();
			return { left, top, right, bottom, text: button.textContent.trim() };
		});
	const face = (button) => button.querySelector(":scope > span") ?? button;
	const naturalWidth = (element) => {
		const words = document.createRange(),
			style = getComputedStyle(element);
		words.selectNodeContents(element);
		return (
			words.getBoundingClientRect().width +
			parseFloat(style.paddingLeft) +
			parseFloat(style.paddingRight)
		);
	};
	const scroller =
		dialog.querySelector(".set-pages, .set-fields, .question-body") ?? dialog;
	const options = optionSelector
		? [...dialog.querySelectorAll(optionSelector)].filter((option) =>
				option.checkVisibility(),
			)
		: [];
	const chosen = chosenSelector ? dialog.querySelector(chosenSelector) : null;
	return {
		dialog: box(dialog),
		inset,
		padding: {
			left: parseFloat(style.paddingLeft),
			right: parseFloat(style.paddingRight),
			bottom: parseFloat(style.paddingBottom),
		},
		row: row && {
			...box(row),
			ruleWidth: parseFloat(getComputedStyle(foot ?? row).borderTopWidth),
			isFooter: Boolean(foot),
		},
		headerActions,
		actions: actions.map((button) => ({
			...box(button),
			quiet: button.classList.contains("quiet-button"),
			background: getComputedStyle(face(button)).backgroundColor,
			text: button.textContent.trim(),
			natural: naturalWidth(face(button)),
		})),
		scroller: box(scroller),
		options: options.map((option) => ({
			...box(option),
			background: getComputedStyle(
				option.querySelector(":scope > span") ?? option,
			).backgroundColor,
		})),
		chosenBackground: chosen
			? getComputedStyle(chosen.querySelector(":scope > span") ?? chosen)
					.backgroundColor
			: null,
	};
};

const overlap = (first, second) => {
	return (
		Math.min(first.right, second.right) - Math.max(first.left, second.left) >
			HALF_PIXEL &&
		Math.min(first.bottom, second.bottom) - Math.max(first.top, second.top) >
			HALF_PIXEL
	);
};

const assertWindowActions = (measure, label, { settings }) => {
	assert.ok(measure, label + ": the window is open");
	const {
		dialog,
		inset,
		padding,
		row,
		actions,
		headerActions,
		options,
		scroller,
		chosenBackground,
	} = measure;
	assert.ok(actions.length > 0, label + ": the window has footer actions");
	assert.equal(headerActions.length, 0, label + ": the header has no actions");
	assert.ok(
		padding.left >= inset - HALF_PIXEL &&
			padding.right >= inset - HALF_PIXEL &&
			padding.bottom >= inset - HALF_PIXEL,
		label +
			": the window pads by the family inset " +
			inset +
			" (left " +
			padding.left +
			", right " +
			padding.right +
			", bottom " +
			padding.bottom +
			")",
	);
	for (const action of actions) {
		assert.ok(
			action.left >= dialog.left + padding.left - HALF_PIXEL &&
				action.right <= dialog.right - padding.right + HALF_PIXEL &&
				action.bottom <= dialog.bottom - padding.bottom + HALF_PIXEL,
			label + ": " + action.text + " lies inside the window's padding",
		);
	}
	if (!settings) return;
	assert.ok(
		row?.isFooter && row.ruleWidth > 0,
		label + ": the actions are the window's footer, under a rule",
	);
	const [first, last] = [actions[0], actions.at(-1)];
	const main = actions.filter((action) => !action.quiet).at(-1);
	assert.ok(main, label + ": a main action");
	assert.ok(
		Math.abs(main.right - row.right) <= ONE_PIXEL,
		label + ": the main action stands at the row's end",
	);
	if (actions.length > 1) {
		assert.ok(
			first.quiet && Math.abs(first.left - row.left) <= ONE_PIXEL,
			label + ": Back stands at the row's start",
		);
		assert.ok(last === main, label + ": the main action is last");
	}
	for (const option of options) {
		assert.notEqual(
			main.background,
			option.background,
			label + ": the main action is no option's colour",
		);
		const visible = {
			left: option.left,
			right: option.right,
			top: Math.max(option.top, scroller.top),
			bottom: Math.min(option.bottom, scroller.bottom),
		};
		assert.ok(
			!overlap(visible, row),
			label + ": the footer overlaps no option",
		);
	}
	if (chosenBackground)
		assert.notEqual(
			main.background,
			chosenBackground,
			label + ": the main action is not the chosen option's colour",
		);
	for (const action of actions.filter((candidate) => candidate.quiet)) {
		assert.notEqual(
			action.background,
			options[0]?.background ?? "",
			label + ": the quiet action is no option's colour",
		);
	}
};

const pressableShapes = () => {
	const TARGET = 44,
		HALF_PIXEL = 0.5;
	const visible = (element) =>
		element.checkVisibility({ visibilityProperty: true }) &&
		!element.closest("[hidden],[inert]");
	const bad = [];
	for (const element of document.querySelectorAll(
		"button, a[href], summary, [role=button], .choice-item, .press-control, .chip",
	)) {
		if (!visible(element) || element.closest(".fam")) continue;
		for (const part of [element, element.querySelector(":scope > span")].filter(
			Boolean,
		)) {
			const { width, height } = part.getBoundingClientRect();
			if (!width || !height) continue;
			const style = getComputedStyle(part);
			const radius = Math.max(
				...["TopLeft", "TopRight", "BottomLeft", "BottomRight"].map((corner) =>
					parseFloat(style["border" + corner + "Radius"]),
				),
			);
			const isSmallRoundIcon =
				Math.abs(width - height) <= 1 && height <= TARGET;
			if (radius >= height / 2 - HALF_PIXEL && !isSmallRoundIcon)
				bad.push(
					(element.className || element.localName) +
						" " +
						Math.round(width) +
						"x" +
						Math.round(height) +
						" r" +
						radius,
				);
		}
	}
	return bad;
};

const dashedControls = () => {
	const bad = [];
	for (const element of document.querySelectorAll("body *")) {
		if (!element.checkVisibility()) continue;
		const style = getComputedStyle(element);
		if (
			[
				"outlineStyle",
				"borderTopStyle",
				"borderBottomStyle",
				"borderLeftStyle",
				"borderRightStyle",
			].some((property) => style[property] === "dashed")
		) {
			bad.push(element.localName + "." + element.className);
		}
	}
	return bad;
};

// the roles and the painted marks of the open question's choices, read in the browser
const shapeOfChoices = () => {
	const choices = [
		...document.querySelectorAll(".question.is-current .choice"),
	];
	return {
		count: choices.length,
		roles: choices.map((choice) => choice.getAttribute("role")),
		marks: choices.map((choice) => {
			const mark = choice.querySelector(".choice-mark");
			const { height } = mark.getBoundingClientRect();
			return {
				height,
				radius: parseFloat(getComputedStyle(mark).borderTopLeftRadius),
			};
		}),
	};
};

const _colourOf = (selector, property) => {
	const element = document.querySelector(selector);
	return element ? getComputedStyle(element)[property] : null;
};

const contrastOf = (selector) => {
	const element = document.querySelector(selector);
	if (!element) return null;
	// the relative luminance and the contrast ratio of WCAG 2.2 (1.4.3): the sRGB curve, its channel weights and its flare of 0.05
	const RGB_CHANNELS = 3,
		CHANNEL_MAX = 255,
		LINEAR_BELOW = 0.03928,
		LINEAR_DIVISOR = 12.92,
		CURVE_OFFSET = 0.055,
		CURVE_DIVISOR = 1.055,
		CURVE_POWER = 2.4;
	const WEIGHTS = [0.2126, 0.7152, 0.0722],
		FLARE = 0.05;
	const channels = (css) =>
		css
			.match(/[\d.]+/g)
			.slice(0, RGB_CHANNELS)
			.map(Number);
	const luminance = (rgb) =>
		rgb
			.map((value) => {
				const c = value / CHANNEL_MAX;
				return c <= LINEAR_BELOW
					? c / LINEAR_DIVISOR
					: ((c + CURVE_OFFSET) / CURVE_DIVISOR) ** CURVE_POWER;
			})
			.reduce((sum, channel, index) => sum + channel * WEIGHTS[index], 0);
	const style = getComputedStyle(element);
	const [a, b] = [
		luminance(channels(style.color)),
		luminance(channels(style.backgroundColor)),
	].sort((x, y) => y - x);
	return (a + FLARE) / (b + FLARE);
};

export const forestWindowCases = ({ test, testAtViews, page, tab, built }) => {
	testAtViews(
		"every Forest window keeps its actions inside its padding by the family inset, at 360, 840 and 1440",
		WIDTHS,
		async (viewport) => {
			for (const [address, dialog, options, chosen, settings] of [
				["?step=2", "#set", null, null, false],
				["?step=3", "#set", null, null, false],
				[
					"?state=picked",
					"#question-window",
					".choice-item .choice-face",
					".choice[data-state=picked] .choice-face",
					true,
				],
			]) {
				await page.open(address);
				const measure = await page.read(windowBoxes, dialog, options, chosen);
				assertWindowActions(measure, address + " at " + viewport.width, {
					settings,
				});
			}
		},
	);

	testAtViews(
		"Forest's setup, on both steps, has its actions as a footer under a rule, Back at the start, the main action at the end in the accent, no option overlapped",
		WIDTHS,
		async (viewport) => {
			for (const address of ["?step=2", "?step=3"]) {
				await page.open(address);
				const measure = await page.read(
					windowBoxes,
					"#set",
					"#set [data-page-of]:not([hidden]) .set-choice, #set .chip",
					"#set .set-choice:has(input:checked)",
				);
				assertWindowActions(measure, address + " at " + viewport.width, {
					settings: true,
				});
			}
		},
	);

	testAtViews(
		"the second setup step starts with Choose and Say, each on one line",
		[PHONE, DESKTOP],
		async () => {
			await page.open("?step=2");
			assert.equal(
				await page.read(
					() =>
						document.querySelectorAll(
							'#set [data-page-of="1"] input[name=answers]',
						).length,
				),
				0,
			);
			await page.open("?step=3");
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
	);

	testAtViews(
		"the question window holds the step alone, and the table's three buttons stand live above it, while the pause window holds the three actions itself, in each of five games",
		[PHONE, DESKTOP],
		async (viewport) => {
			for (const [game, question] of GAME_STATES) {
				await page.open(question);
				const held = await page.read(() => {
					const window = document.querySelector("#question-window");
					const centres = [
						...document.querySelectorAll("#pause, #rules-open, #over"),
					].map((button) => {
						const { left, top, width, height } = button.getBoundingClientRect();
						return button.contains(
							document.elementFromPoint(left + width / 2, top + height / 2),
						);
					});
					return {
						open: window.open && window.checkVisibility(),
						tools: window.querySelectorAll("#pause, #rules-open, #over, .tools")
							.length,
						board: window.querySelectorAll(
							".heap, .centre, .seat, .board, .lanes",
						).length,
						centres,
					};
				});
				assert.ok(
					held.open,
					game + " " + viewport.width + ": the question window is open",
				);
				assert.equal(held.tools, 0, game + ": no table tool inside the window");
				assert.equal(held.board, 0, game + ": no board inside the window");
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
					game + ": a press on Pause did not cover the table",
				);
				const cover = await page.read(() => {
					const element = document.querySelector("#cover");
					const centres = [
						...document.querySelectorAll("#pause, #rules-open, #over"),
					].map((button) => {
						const { left, top, width, height } = button.getBoundingClientRect();
						return button.contains(
							document.elementFromPoint(left + width / 2, top + height / 2),
						);
					});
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
				});
				assert.ok(
					cover.visible && !cover.isDialog && cover.modal === 0,
					game + ": the pause is a cover on the table, not a native window",
				);
				assert.deepEqual(
					cover.actions,
					["End game", "Rules", "Play on"],
					game + ": the pause window holds End game, Rules and Play on",
				);
				assert.deepEqual(
					cover.hiddenTools,
					["hidden", "hidden", "hidden"],
					game + ": the bar's three buttons are hidden behind the pause window",
				);
				assert.deepEqual(
					cover.centres,
					[false, false, false],
					game + ": the bar's three buttons are not hit while paused",
				);
			}
		},
	);

	testAtViews(
		"the window's action is the family's main button: no box of its own around it, the size and colours of the setup's main action",
		[PHONE, DESKTOP],
		async () => {
			await page.open("?state=picked");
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
			await page.open("?step=3");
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
				Math.abs(confirm.outer - confirm.width) <= ONE_PIXEL,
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
				Math.abs(start.width - natural) <= ONE_PIXEL,
				"Start fits its label and padding",
			);
		},
	);

	testAtViews(
		"a question of one answer shows round radio marks in Forest, the picked one filled, and no count to pick",
		[PHONE, DESKTOP],
		async () => {
			for (const address of ["?state=played", "?state=picked"]) {
				await page.open(address);
				const marks = await page.read(() => ({
					list: [
						...document.querySelectorAll(
							"#question-window .choice-item .choice-mark",
						),
					].map((mark) => ({
						role: mark.getAttribute("role"),
						checked: mark.getAttribute("aria-checked"),
						height: mark.getBoundingClientRect().height,
						radius: parseFloat(getComputedStyle(mark).borderTopLeftRadius),
					})),
					label:
						document.querySelector("#question-window .pick-count") !== null,
				}));
				assert.ok(
					marks.list.length >= 2,
					address + ": the choices carry their marks",
				);
				assert.ok(
					marks.list.every(
						(mark) =>
							mark.role === "radio" &&
							mark.radius >= mark.height / 2 - HALF_PIXEL,
					),
					address + ": round radio marks " + JSON.stringify(marks.list),
				);
				assert.equal(
					marks.list.filter((mark) => mark.checked === "true").length,
					address === "?state=picked" ? 1 : 0,
				);
				assert.equal(
					marks.label,
					false,
					address + ": a question of one answer has no count to pick",
				);
			}
		},
	);

	testAtViews(
		"a picked choice is one clean shape: no second colour at its edge",
		[PHONE, DESKTOP],
		async () => {
			for (const address of ["?state=picked", "?state=picked&face=long"]) {
				await page.open(address);
				const edge = await page.read(() => {
					const after = getComputedStyle(
						document.querySelector(
							"#question-window .choice[data-state=picked] .choice-face",
						),
						"::after",
					);
					return { shadow: after.boxShadow, fill: after.backgroundColor };
				});
				assert.ok(
					edge.shadow === "none" || edge.shadow.startsWith(edge.fill),
					address +
						": the edge is the pill's own colour: " +
						edge.shadow +
						" on " +
						edge.fill,
				);
			}
		},
	);

	testAtViews(
		"every Forest window has the cut-paper corner and the hard shadow of its ground",
		[PHONE, DESKTOP],
		async () => {
			for (const [address, dialog] of [
				["?state=played", "#question-window"],
				["?state=right", "#question-window"],
				["?step=2", "#set"],
			]) {
				await page.open(address);
				const look = await page.read(
					(dialog, phoneWidth) => {
						const element = document.querySelector(dialog);
						const probe = document.createElement("span");
						probe.style.cssText =
							"border-radius:var(--sheet-corner);box-shadow:var(--sheet-shadow)";
						if (element.matches(".question-window"))
							probe.style.boxShadow = "var(--window-shadow-on-wood)";
						if (element.matches("#table .leave"))
							probe.style.boxShadow = "var(--window-shadow-on-veil)";
						element.append(probe);
						const token = getComputedStyle(probe);
						const style = getComputedStyle(element);
						const result = {
							radii: ["TopLeft", "TopRight", "BottomRight", "BottomLeft"].map(
								(corner) => style["border" + corner + "Radius"],
							),
							expected: [
								"TopLeft",
								"TopRight",
								"BottomRight",
								"BottomLeft",
							].map((corner) =>
								innerWidth === phoneWidth
									? "0px"
									: token["border" + corner + "Radius"],
							),
							shadow: style.boxShadow,
							token: token.boxShadow,
						};
						probe.remove();
						return result;
					},
					dialog,
					PHONE.width,
				);
				assert.deepEqual(
					look.radii,
					look.expected,
					address + ": the corners fit the viewport",
				);
				assert.equal(
					look.shadow,
					look.token,
					address + ": the shadow matches the token",
				);
			}
		},
	);

	testAtViews(
		"the Forest verdict uses full-height source faces in the same family style as Balloon",
		[DESKTOP],
		async () => {
			await page.open("?state=wrong&face=explanation");
			const readLink = () => {
				const link = document.querySelector(".source-link");
				const style = getComputedStyle(link);
				const probe = document.createElement("span");
				probe.style.cssText =
					"color:var(--local-ink);background:var(--local-background)";
				link.parentElement.append(probe);
				const roles = {
					colour: getComputedStyle(probe).color,
					background: getComputedStyle(probe).backgroundColor,
				};
				probe.style.background = "var(--local-well)";
				const optionGround = getComputedStyle(probe).backgroundColor;
				probe.remove();
				let faded = 1;
				for (
					let element = link;
					element && element !== document.body;
					element = element.parentElement
				)
					faded *= Number(getComputedStyle(element).opacity);
				return {
					colour: style.color,
					background: style.backgroundColor,
					weight: style.fontWeight,
					roles,
					faded,
					optionGround,
					height: link.getBoundingClientRect().height,
				};
			};
			const forest = await page.read(() => {
				const explanation = document.querySelector("#question-window .from");
				return {
					explanation: getComputedStyle(explanation).color,
					ink: getComputedStyle(document.querySelector("#question-window"))
						.color,
					explanationOpacity: getComputedStyle(
						explanation.closest(".why") ?? explanation,
					).opacity,
				};
			});
			const forestLink = await page.read(readLink);
			const contrast = await page.read(
				contrastOf,
				"#question-window .source-link",
			);
			const balloon =
				pathToFileURL(join(built, "..", "cloudballoon", "index.html")).href +
				"?state=right&q=6";
			await tab.open(balloon);
			await tab.until(
				() => document.querySelector(".source-link"),
				"Balloon showed no source link",
			);
			const balloonLink = await tab.read(readLink);
			for (const [name, link] of [
				["Forest", forestLink],
				["Balloon", balloonLink],
			]) {
				assert.deepEqual(
					{ colour: link.colour, background: link.background },
					link.roles,
					name +
						": the link wears its surface's ink and well, recoloured by nothing",
				);
				assert.equal(link.faded, 1, name + ": nothing fades the link");
				assert.notEqual(
					link.background,
					link.optionGround,
					name + ": the link stands on a ground no option has",
				);
				assert.ok(
					name === "Forest"
						? Math.abs(link.height - BUTTON_HEIGHT) <= ONE_PIXEL
						: link.height < BUTTON_HEIGHT,
					name + ": the source face has its approved height: " + link.height,
				);
			}
			assert.equal(forestLink.weight, balloonLink.weight);
			assert.ok(contrast >= CONTRAST_AA, "the link's contrast " + contrast);
			assert.equal(
				forest.explanation,
				forest.ink,
				"the explanation is in the window's main ink",
			);
			assert.equal(forest.explanationOpacity, "1");
		},
	);

	testAtViews(
		"1.23 the page of the games has no orphan, cards as tall as their content, centred, in the windows' shape",
		[PHONE, MID_DESKTOP, DESKTOP],
		async (viewport) => {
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
			if (viewport.width > PHONE.width)
				assert.ok(
					grid.counts.length === 1 || !grid.counts.includes(1),
					"no row holds one card: " + grid.counts,
				);
			else assert.deepEqual([...new Set(grid.counts)], [1]);
			if (viewport.width === DESKTOP.width)
				assert.deepEqual(grid.counts, [GAMES_ON_OFFER]);
			for (const slack of grid.slack)
				assert.ok(
					slack <= grid.step,
					"a card is no more than a step taller than its content: " + slack,
				);
			for (const look of grid.look) assert.deepEqual(look, grid.shape);
			for (const offset of grid.centred)
				assert.ok(
					offset <= ONE_PIXEL * 2,
					"a part of the card is on its axis: " + offset,
				);
		},
	);

	testAtViews(
		"no pressable of Forest is an oval, on the pages of the setup, the question, the pause, the games and a live table with its creatures",
		[PHONE, DESKTOP],
		async (viewport) => {
			for (const address of ROUND_CHECK_ADDRESSES) {
				await page.open(address);
				assert.deepEqual(
					await page.read(pressableShapes),
					[],
					address + " at " + viewport.width,
				);
			}
		},
	);

	testAtViews(
		"no Forest control has a dashed border and Ladder keeps every height available",
		[DESKTOP],
		async () => {
			for (const address of DASH_CHECK_ADDRESSES) {
				await page.open(address);
				assert.deepEqual(await page.read(dashedControls), [], address);
			}
			await page.open("?step=3&game=ladder&seats=4&areas=identity");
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
	);

	testAtViews(
		"the rules specimens use a readable ellipsis and keep the full area names at 360",
		[PHONE],
		async () => {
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
	);

	testAtViews(
		"Forest's rules pages put pictures and plain bullets in one column",
		[PHONE, DESKTOP],
		async () => {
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
	);

	test("the results keep the danger role on New game", async () => {
		await page.open("?screen=end");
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

export const balloonWindowCases = ({ page, url, width }) => {
	const setup = url.split("?")[0] + "?state=setup";
	const short = url.split("?")[0] + "?state=setup&area=identity";
	const home = url.split("?")[0] + "?state=home";
	const ready = () => document.querySelector("dialog:modal") !== null;
	const at = (state) => url.split("?")[0] + state;
	const questionShown = () =>
		document.querySelector(".question.is-current .stem") !== null &&
		document.querySelector(".world")?.classList.contains("settled");
	const opened = async (address, until) => {
		await page.open(address);
		await page.until(until, "the page did not settle");
	};
	return [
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
					"Set the quiz at " + width,
					{ settings: true },
				);
			},
		],
		[
			"a window with one action keeps that action at the end of the row, inside the window's padding",
			async () => {
				await opened(
					at("?state=question&dialog=away"),
					() => document.querySelector("#dialog-away")?.open === true,
				);
				const window = await page.read(windowBoxes, "#dialog-away", null, null);
				assert.equal(window.actions.length, 1, "the window holds one action");
				const [action] = window.actions;
				assert.ok(
					Math.abs(window.dialog.right - window.padding.right - action.right) <=
						ONE_PIXEL,
					"the action ends at " +
						action.right +
						", the padding box at " +
						(window.dialog.right - window.padding.right),
				);
				assert.ok(
					action.left >= window.dialog.left + window.padding.left - HALF_PIXEL,
					"the action starts inside the inset",
				);
				assert.ok(
					Math.abs(action.right - action.left - action.natural) <= ONE_PIXEL,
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
				assert.match(
					look.shadow,
					/^rgb\(\d+, \d+, \d+\) \d+(\.\d+)?px \d+(\.\d+)?px 0px 0px$/,
					"solid with an offset",
				);
				assert.equal(look.sideways, false);
			},
		],
		[
			"the first visit chooses two minutes and explicit times remain selectable",
			async () => {
				for (const [address, seconds] of [
					[setup, "120"],
					[setup + "&time=60", "60"],
					[setup + "&time=180", "180"],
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
		[
			"LM.02 a length the area cannot serve is muted, says why in its name and takes no press, with a solid outline",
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
					const width = () =>
						page.read(
							() =>
								document
									.querySelector(".question.is-current .bar-fill")
									.getBoundingClientRect().width,
						);
					await new Promise((resolve) => setTimeout(resolve, BAR_SETTLE));
					const readings = [];
					for (let reading = 0; reading < BAR_READINGS; reading++) {
						readings.push(await width());
						await new Promise((resolve) => setTimeout(resolve, BAR_GAP));
					}
					assert.ok(
						readings.every(
							(reading, index) => index === 0 || reading < readings[index - 1],
						),
						"the bar ran " + readings.join(" > "),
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
						const name = row
							.querySelector(".quiz-name")
							.getBoundingClientRect();
						const count = row.querySelector(".quiz-count");
						const box = count.getBoundingClientRect();
						return {
							count: count.textContent.trim(),
							below: box.top >= name.bottom - 1,
							whole: count.scrollWidth <= count.clientWidth + 1,
							visible: box.width > 0,
						};
					});
					const firstScreen = [
						...document.querySelectorAll(".quiz-row"),
					].filter(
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
						/^\d+ questions?$/.test(row.count) &&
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
				if (width === PHONE.width)
					assert.ok(
						rows.firstScreen >= PHONE_FIRST_SCREEN_ROWS,
						"the first screen shows " + rows.firstScreen + " rows",
					);
			},
		],
		[
			"the question and its verdict show no kind of question, and the line of progress stands whole",
			async () => {
				for (const state of ["?state=question", "?state=right"]) {
					await opened(at(state), questionShown);
					const shown = await page.read((words) => {
						const head = document.querySelector(
							".question.is-current .question-head",
						);
						const progress = head.querySelector(".question-where");
						return {
							text: document.body.innerText,
							kinds: document.querySelectorAll(
								".question.is-current .kind, .question.is-current [data-kind]",
							).length,
							headHeight: head.getBoundingClientRect().height,
							progressHeight: progress.getBoundingClientRect().height,
							words: words.filter((word) =>
								document.body.innerText.includes(word),
							),
						};
					}, KIND_WORDS);
					assert.deepEqual(
						shown.words,
						[],
						state + ": a kind's name is on the page",
					);
					assert.equal(
						shown.kinds,
						0,
						state + ": a kind's mark is on the card",
					);
					assert.ok(
						Math.abs(shown.headHeight - shown.progressHeight) <= ONE_PIXEL,
						state +
							": the row of progress leaves a hole " +
							shown.headHeight +
							" against " +
							shown.progressHeight,
					);
				}
			},
		],
		[
			"the text of a sentence choice stands beside its mark, not under it, at every width",
			async () => {
				await opened(at("?state=question"), questionShown);
				const choices = await page.read(() =>
					[
						...document.querySelectorAll(
							".question.is-current .choice.is-sentence",
						),
					].map((choice) => {
						const mark = choice
								.querySelector(".choice-mark")
								.getBoundingClientRect(),
							text = choice
								.querySelector(".choice-text")
								.getBoundingClientRect();
						return {
							markBottom: mark.bottom,
							markRight: mark.right,
							textTop: text.top,
							textLeft: text.left,
						};
					}),
				);
				assert.ok(choices.length > 0, "the question has no sentence choice");
				for (const choice of choices) {
					assert.ok(
						choice.textLeft >= choice.markRight - HALF_PIXEL,
						"the text starts before the mark ends",
					);
					assert.ok(
						choice.textTop < choice.markBottom,
						"the text starts at " +
							choice.textTop +
							", under the mark that ends at " +
							choice.markBottom,
					);
				}
			},
		],
		[
			"a running question shows no control that changes the time",
			async () => {
				await opened(at("?state=question&signal=10"), questionShown);
				const controls = await page.read(() => ({
					inTimer: document.querySelectorAll(
						".question.is-current .timer button",
					).length,
					extra: [
						...document.querySelectorAll(".question.is-current button"),
					].filter((button) => /^\+\s*\d+\s*s$/.test(button.textContent.trim()))
						.length,
				}));
				assert.deepEqual(controls, { inTimer: 0, extra: 0 });
			},
		],
		[
			"Set the quiz holds no list of service groups and no fold",
			async () => {
				await opened(
					at("?state=setup&area=storage"),
					() =>
						document.querySelector(
							"#dialog-set [data-do=start]:not(:disabled)",
						) !== null,
				);
				const window = await page.read(() => ({
					folds: document.querySelectorAll(
						"#dialog-set details, #dialog-set .set-groups, #dialog-set ul, #dialog-set ol",
					).length,
					name: document
						.querySelector("#dialog-set .set-name")
						.textContent.trim(),
					settings: document.querySelectorAll("#dialog-set fieldset").length,
				}));
				assert.equal(window.folds, 0);
				assert.ok(
					window.name.length > 0 && window.settings >= 1,
					"the window still names the area and holds its settings",
				);
			},
		],
		[
			"the choices of a question of types are names alone before the answer, and each choice gives its value after it",
			async () => {
				await opened(at("?state=facts"), questionShown);
				const before = await page.read(() => ({
					facts: document.querySelectorAll(
						".question.is-current .choice-fact, .question.is-current .fact-head",
					).length,
					text: document.querySelector(".question.is-current").innerText,
				}));
				assert.equal(
					before.facts,
					0,
					"a value or the attribute's label is in the question before the answer",
				);
				await page.pointer(".question.is-current .choice");
				await page.until(
					() =>
						document.querySelector(".question.is-current.has-verdict") !== null,
					"no verdict",
				);
				const after = await page.read(() =>
					[
						...document.querySelectorAll(
							".question.is-current .choice-explanation",
						),
					].map((explanation) =>
						[...explanation.querySelectorAll(".choice-fact")].map((line) =>
							line.innerText.trim(),
						),
					),
				);
				assert.equal(
					after.length,
					CHOICES_OF_A_QUESTION,
					"a verdict for each of the three choices",
				);
				for (const lines of after) {
					assert.equal(lines.length, 1);
					assert.match(
						lines[0],
						/^[^:]+: .+$/,
						"the value reads with the attribute's name before it, in one line",
					);
					assert.ok(
						!before.text.includes(lines[0].split(": ")[0]),
						"the attribute's label was on the page before the answer",
					);
				}
			},
		],
		[
			"a question of two answers shows square marks that a screen reader hears as check boxes, and one of one answer round radio marks",
			async () => {
				await opened(at("?state=picktwo&picked=1"), questionShown);
				const pair = await page.read(shapeOfChoices);
				await opened(at("?state=question"), questionShown);
				const single = await page.read(shapeOfChoices);
				assert.ok(pair.count >= 2 && single.count >= 2);
				assert.deepEqual(pair.roles, Array(pair.count).fill("checkbox"));
				assert.deepEqual(single.roles, Array(single.count).fill("radio"));
				assert.ok(
					pair.marks.every(
						(mark) => mark.radius < mark.height / 2 - HALF_PIXEL,
					),
					"a check box mark is square: " + JSON.stringify(pair.marks),
				);
				assert.ok(
					single.marks.every(
						(mark) => mark.radius >= mark.height / 2 - HALF_PIXEL,
					),
					"a radio mark is round: " + JSON.stringify(single.marks),
				);
			},
		],
		[
			'a question of two answers says "Pick 2" before the choices, and a question of one answer has no label',
			async () => {
				await opened(at("?state=picktwo&picked=1"), questionShown);
				const pair = await page.read(() => {
					const label = document.querySelector(
						".question.is-current .pick-count",
					);
					const choices = document.querySelector(
						".question.is-current .choices",
					);
					return {
						text: label?.checkVisibility() ? label.innerText.trim() : null,
						before: label
							? label.compareDocumentPosition(choices) &
								Node.DOCUMENT_POSITION_FOLLOWING
							: 0,
					};
				});
				assert.equal(pair.text, "Pick 2");
				assert.ok(pair.before, "the label stands before the choices");
				await opened(at("?state=question"), questionShown);
				assert.equal(
					await page.read(
						() =>
							document
								.querySelector(".question.is-current .pick-count")
								?.checkVisibility() ?? false,
					),
					false,
				);
			},
		],
		[
			"the action of a question of two answers is not available with one pick and is with two",
			async () => {
				await opened(at("?state=picktwo&picked=1"), questionShown);
				const ready = () =>
					document
						.querySelector(".question.is-current .confirm-two")
						.getAttribute("aria-disabled") === "false";
				assert.equal(
					await page.read(ready),
					false,
					"Confirm is ready with one pick",
				);
				await page.read(() =>
					document
						.querySelector(".question.is-current .choice[aria-checked=false]")
						.scrollIntoView({ block: "center" }),
				);
				await page.pointer(".question.is-current .choice[aria-checked=false]");
				await page.until(
					ready,
					"Confirm did not become available with two picks",
				);
			},
		],
		[
			"with two picks made a third is refused: the picks stay as they were and the rest are disabled",
			async () => {
				await opened(at("?state=picktwo"), questionShown);
				const state = () =>
					page.read(() =>
						[...document.querySelectorAll(".question.is-current .choice")].map(
							(choice) => ({
								checked: choice.getAttribute("aria-checked"),
								disabled: choice.disabled,
							}),
						),
					);
				const before = await state();
				assert.equal(
					before.filter((choice) => choice.checked === "true").length,
					2,
				);
				const free = before.filter((choice) => choice.checked !== "true");
				assert.ok(
					free.length > 0 && free.every((choice) => choice.disabled),
					"a choice that is not picked can still be pressed",
				);
				assert.ok(
					before
						.filter((choice) => choice.checked === "true")
						.every((choice) => !choice.disabled),
					"a pick cannot be put back",
				);
			},
		],
		[
			"RR.06 R006 a short quiz keeps Start ready with time options and no length count",
			async () => {
				await opened(
					at("?state=setup&area=cost"),
					() =>
						document.querySelector(
							"#dialog-set [data-do=start]:not(:disabled)",
						) !== null,
				);
				const shown = await page.read(() => ({
					dialog: document.querySelector("#dialog-set").innerText,
					times: [
						...document.querySelectorAll("#dialog-set .time-choices label"),
					].map((option) => option.innerText.trim()),
					lengths: [
						...document.querySelectorAll(
							"#dialog-set .length-choices:not(.time-choices) .length-choice",
						),
					].filter((option) => option.checkVisibility()).length,
					row: [...document.querySelectorAll(".quiz-row")]
						.find((row) => row.dataset.area === "cost")
						?.querySelector(".quiz-count")
						.textContent.trim(),
				}));
				assert.equal(shown.lengths, 0);
				assert.doesNotMatch(shown.dialog, /\b\d+\s+questions?\b/i);
				assert.deepEqual(shown.times, ["1 min", "2 min", "3 min"]);
				assert.match(shown.row, /^\d+ questions$/);
			},
		],
	];
};
