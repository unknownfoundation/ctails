import assert from "node:assert/strict";

const INK = "rgb(16, 19, 28)";
const PAPER = "rgb(255, 255, 255)";
const MARK_HEIGHT = 44;

export const assertSearchMarkAppearance = async (read) => {
	const buttons = await read(() =>
		[...document.querySelectorAll("[data-web-search]")].map((link) => {
			const style = getComputedStyle(link);
			const section = link.closest(".sec");
			const final = section.lastElementChild;
			return {
				label: link.textContent.trim(),
				face: style.backgroundColor,
				border: style.borderTop,
				depth: style.boxShadow,
				height: link.offsetHeight,
				radius: style.borderTopLeftRadius,
				atEnd: link === final || final.contains(link),
				glyphs: link.querySelectorAll("svg").length,
			};
		}),
	);
	const button = {
		label: "Search the web",
		face: PAPER,
		border: `3px solid ${INK}`,
		depth: `${INK} 0px 3px 0px 0px`,
		height: MARK_HEIGHT,
		radius: "8px",
		atEnd: true,
		glyphs: 1,
	};
	assert.deepEqual(
		buttons,
		buttons.map(() => button),
		"Search the web must keep its paper face, ink border, ink depth and word",
	);
	assert.ok(buttons.length > 1);
	assert.deepEqual(
		await read(() =>
			[...document.querySelectorAll(".panel .sec")]
				.filter(
					(section) => !section.querySelector(":scope > [data-web-search]"),
				)
				.map((section) => section.id),
		),
		[],
	);
	assert.ok(
		await read(() =>
			[...document.querySelectorAll("[data-web-search]")].every(
				(link) =>
					link.matches('a[target="_blank"][rel="noopener noreferrer"]') &&
					new URL(link.href).protocol === "https:" &&
					[...new URL(link.href).searchParams.keys()].join() === "q",
			),
		),
	);
};
