import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { join } from "node:path";

const checkTestAtViews = ({
	testAtViews,
	casePhone,
	caseDesktop,
	page,
	caseHalfPixel,
}) => {
	testAtViews({
		name: "a question of one answer shows round radio marks in Forest, the picked one filled, and no count to pick",
		views: [casePhone, caseDesktop],
		run: async () => {
			for (const address of [
				"?screen=table&game=last-card&state=question",
				"?screen=table&game=last-card&state=picked",
			]) {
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
					`${address}: the choices carry their marks`,
				);
				assert.ok(
					marks.list.every(
						(mark) =>
							mark.role === "radio" &&
							mark.radius >= mark.height / 2 - caseHalfPixel,
					),
					`${address}: round radio marks ${JSON.stringify(marks.list)}`,
				);
				assert.equal(
					marks.list.filter((mark) => mark.checked === "true").length,
					address === "?screen=table&game=last-card&state=picked" ? 1 : 0,
				);
				assert.equal(
					marks.label,
					false,
					`${address}: a question of one answer has no count to pick`,
				);
			}
		},
	});

	testAtViews({
		name: "a picked choice is one clean shape: no second colour at its edge",
		views: [casePhone, caseDesktop],
		run: async () => {
			for (const address of [
				"?screen=table&game=last-card&state=picked",
				"?screen=table&game=last-card&state=picked&example=long-answers",
			]) {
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
	});
};

const checkTestAtViews2 = ({ testAtViews, casePhone, caseDesktop, page }) => {
	testAtViews({
		name: "every Forest window has the cut-paper corner and the hard shadow of its ground",
		views: [casePhone, caseDesktop],
		run: async () => {
			for (const [address, dialog] of [
				["?screen=table&game=last-card&state=question", "#question-window"],
				["?screen=table&game=last-card&state=right", "#question-window"],
				["?screen=setup&step=players&game=last-card", "#set"],
			]) {
				await page.open(address);
				const look = await page.read(
					(targetDialog, phoneWidth) => {
						const element = document.querySelector(targetDialog);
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
								(corner) => style[`border${corner}Radius`],
							),
							expected: [
								"TopLeft",
								"TopRight",
								"BottomRight",
								"BottomLeft",
							].map((corner) =>
								innerWidth === phoneWidth
									? "0px"
									: token[`border${corner}Radius`],
							),
							shadow: style.boxShadow,
							token: token.boxShadow,
						};
						probe.remove();
						return result;
					},
					dialog,
					casePhone.width,
				);
				assert.deepEqual(
					look.radii,
					look.expected,
					`${address}: the corners fit the viewport`,
				);
				assert.equal(
					look.shadow,
					look.token,
					`${address}: the shadow matches the token`,
				);
			}
		},
	});
};

const checkTestAtViews3 = ({
	testAtViews,
	caseDesktop,
	page,
	contrastOf,
	built,
	tab,
	caseButtonHeight,
	caseOnePixel,
	caseContrastAa,
}) => {
	testAtViews({
		name: "the Forest verdict uses full-height source faces in the same family style as Balloon",
		views: [caseDesktop],
		run: async () => {
			await page.open(
				"?screen=table&game=last-card&state=wrong&example=longest-explanation",
			);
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
				"?screen=table&game=last-card&state=right";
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
				assert.equal(link.faded, 1, `${name}: nothing fades the link`);
				assert.notEqual(
					link.background,
					link.optionGround,
					`${name}: the link stands on a ground no option has`,
				);
				assert.ok(
					name === "Forest"
						? Math.abs(link.height - caseButtonHeight) <= caseOnePixel
						: link.height < caseButtonHeight,
					`${name}: the source face has its approved height: ${link.height}`,
				);
			}
			assert.equal(forestLink.weight, balloonLink.weight);
			assert.ok(contrast >= caseContrastAa, `the link's contrast ${contrast}`);
			assert.equal(
				forest.explanation,
				forest.ink,
				"the explanation is in the window's main ink",
			);
			assert.equal(forest.explanationOpacity, "1");
		},
	});
};

export const registerForestChoiceAndSourceWindowCases = ({
	testAtViews,
	phone: casePhone,
	desktop: caseDesktop,
	page,
	halfPixel: caseHalfPixel,
	contrastOf,
	built,
	tab,
	buttonHeight: caseButtonHeight,
	onePixel: caseOnePixel,
	contrastAa: caseContrastAa,
}) => {
	checkTestAtViews({
		testAtViews,
		casePhone,
		caseDesktop,
		page,
		caseHalfPixel,
	});

	checkTestAtViews2({ testAtViews, casePhone, caseDesktop, page });

	checkTestAtViews3({
		testAtViews,
		caseDesktop,
		page,
		contrastOf,
		built,
		tab,
		caseButtonHeight,
		caseOnePixel,
		caseContrastAa,
	});
};
