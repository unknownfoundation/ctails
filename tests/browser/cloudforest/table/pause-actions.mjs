// Judge the pause's controls by their rendered icon and word boxes.
import assert from "node:assert/strict";

export const PAUSE_WORDS = ["End game", "Rules", "Play on"];

export const readPauseActions = () => {
	const centre = (box) => (box.left + box.right) / 2;
	return [...document.querySelectorAll("#cover .pause-actions > .tool")].map(
		(control) => {
			const face = control.firstElementChild.getBoundingClientRect();
			const icon = control.querySelector("svg");
			const glyph = icon.getBoundingClientRect();
			const label = control.querySelector(".tool-word");
			const style = getComputedStyle(label);
			const range = document.createRange();
			range.selectNodeContents(label);
			const lines = [...range.getClientRects()].filter(
				(line) => line.width && line.height,
			);
			const showsWord = style.clipPath === "none";
			const pieces = showsWord ? [glyph, ...lines] : [glyph];
			const left = Math.min(...pieces.map((piece) => piece.left));
			const right = Math.max(...pieces.map((piece) => piece.right));
			return {
				word: label.textContent.trim(),
				showsWord,
				icon: icon.querySelector("use").getAttribute("href"),
				glyphWidth: glyph.width,
				lines: showsWord ? lines.length : 0,
				left: face.left,
				top: face.top,
				centreOffset: Math.abs(centre({ left, right }) - centre(face)),
				fits: left >= face.left && right <= face.right,
			};
		},
	);
};

export const assertPauseActions = (actions, width) => {
	const phone = width === 360;
	assert.deepEqual(
		actions.map((action) => action.word),
		PAUSE_WORDS,
	);
	assert.deepEqual(
		actions.map((action) => action.icon),
		["#icon-exit", "#icon-rules", "#icon-play"],
	);
	assert.ok(
		actions.every(
			(action, index) =>
				action.showsWord !== phone &&
				action.glyphWidth > 0 &&
				action.fits &&
				action.lines === (phone ? 0 : 1) &&
				action.centreOffset <= 1 &&
				Math.abs(action.top - actions[0].top) <= 1 &&
				(index === 0 || action.left > actions[index - 1].left),
		),
		JSON.stringify(actions),
	);
};
