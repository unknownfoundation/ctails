// A length that cannot be chosen in setup (an area with fewer questions) is flat, muted and in a quiet outline, as every
// option that cannot be chosen is, and its number is not struck through: a line through it reads as an error.
// Usage:
import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { browser } from "../../shared/support/browser-session.mjs";
import {
	PORT,
	VIEWS,
	builtAddress,
} from "../../shared/support/look/built-pages.mjs";
import { openPreviewFixture } from "../../shared/support/preview-fixture.mjs";

// Identity holds fewer questions than the two longer lengths ask for
const AREA_WITH_SHORT_POOL = "index.html?screen=setup&area=identity";

const readChips = () => {
	const face = (label) => label.querySelector(":scope > span");
	return [...document.querySelectorAll(".length-choice")]
		.filter(
			(label) =>
				label.closest(".setup-length:not([hidden])") &&
				!label.closest(".time-choices"),
		)
		.map((label) => {
			const style = getComputedStyle(face(label));
			return {
				text: label.textContent.trim(),
				disabled: label.querySelector("input").disabled,
				checked: label.querySelector("input").checked,
				line: style.textDecorationLine,
				shadow: style.boxShadow,
				atDepth:
					face(label).getBoundingClientRect().bottom ===
					label.getBoundingClientRect().bottom,
				raised:
					getComputedStyle(label, "::before").opacity !== "0" &&
					getComputedStyle(label, "::before").display !== "none",
				outline: style.outlineStyle,
				ground: style.backgroundColor,
				ink: style.color,
			};
		});
};

let tab;
openPreviewFixture(
	() => browser(PORT, { settled: true, steady: true }),
	(preview) => {
		tab = preview;
	},
);

test.describe("The setup chip of a length that cannot be chosen", () => {
	const createFlatMutedQuietOutlineNotStruckCase =
		({ view }) =>
		async () => {
			assert.ok(
				await tab.load(
					builtAddress("cloudballoon", AREA_WITH_SHORT_POOL),
					view,
				),
			);
			const chips = await tab.js(`(${readChips.toString()})()`);
			const unavailable = chips.filter((chip) => chip.disabled),
				available = chips.filter((chip) => !chip.disabled);
			assert.ok(
				unavailable.length > 0 && available.length > 0,
				"the area offers one length and refuses another: " +
					JSON.stringify(chips),
			);
			for (const chip of unavailable) {
				assert.equal(chip.shadow, "none", `${chip.text} has no raised shadow`);
				assert.ok(chip.atDepth, `${chip.text} rests at its pressed depth`);
				assert.equal(chip.raised, false, `${chip.text} has no raised block`);
				assert.equal(chip.line, "none", `${chip.text} is not struck through`);
				assert.equal(
					chip.outline,
					"solid",
					`${chip.text} has its quiet outline`,
				);
				assert.notEqual(
					chip.ink,
					available[0].ink,
					`${chip.text} is muted against a length that can be chosen`,
				);
			}
			assert.equal(
				available.every((chip) => chip.line === "none"),
				true,
			);
		};
	for (const view of VIEWS) {
		test(
			`is flat, muted, in a quiet outline and not struck through, beside a chip that can be chosen, at ${view.width}`,
			createFlatMutedQuietOutlineNotStruckCase({ view }),
		);
	}
});
