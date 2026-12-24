import assert from "node:assert/strict";

const INK = "rgb(16, 19, 28)";

const PAPER = "rgb(255, 255, 255)";

const MARK_HEIGHT = 32;

export const assertSearchMarkAppearance = async (read) => {
	const buttons = await read(() =>
		[...document.querySelectorAll("[data-web-search]")].map((link) => {
			const style = getComputedStyle(link);
			return {
				face: style.backgroundColor,
				border: style.borderTop,
				depth: style.boxShadow,
				height: link.offsetHeight,
				radius: style.borderTopLeftRadius,
				leading: style.lineHeight,
			};
		}),
	);
	const button = {
		face: PAPER,
		border: `0px none ${INK}`,
		depth: `${INK} 0px 0px 0px 1px inset`,
		height: MARK_HEIGHT,
		radius: "8px",
		leading: "20px",
	};
	assert.deepEqual(
		buttons,
		buttons.map(() => button),
		"Search the web must keep its paper face, quiet ink outline and compact leading",
	);
	assert.ok(buttons.length > 1);
};
