// Measure the fitted actions and their position in a built window.
import assert from "node:assert/strict";

const RENDERING_TOLERANCE = 1;

export const readActionPositions = (container) => {
	const panel = document.querySelector(container);
	const row = panel?.querySelector(".dialog-sheet-actions");
	if (!row) return null;
	const panelBox = panel.getBoundingClientRect();
	const panelStyle = getComputedStyle(panel);
	const left =
		panelBox.left +
		parseFloat(panelStyle.borderLeftWidth) +
		parseFloat(panelStyle.paddingLeft);
	const right =
		panelBox.right -
		parseFloat(panelStyle.borderRightWidth) -
		parseFloat(panelStyle.paddingRight);
	const buttons = [...row.children].filter(
		(button) =>
			button.matches(".action-button") && button.getClientRects().length,
	);
	const boxes = buttons.map((button) => button.getBoundingClientRect());
	return {
		labels: buttons.map((button) => button.textContent.trim()),
		leftInset: boxes.length > 1 ? boxes[0].left - left : 0,
		rightInset: boxes.length ? right - boxes.at(-1).right : null,
		gaps: boxes.slice(1).map((box, index) => box.left - boxes[index].right),
		topOffsets: boxes.map((box) => box.top - boxes[0].top),
		widthOffsets: buttons.map((button, index) => {
			const style = button.getAttribute("style");
			button.style.cssText =
				"position:fixed;inline-size:max-content;max-inline-size:none;visibility:hidden";
			const width = button.getBoundingClientRect().width;
			if (style === null) button.removeAttribute("style");
			else button.setAttribute("style", style);
			return boxes[index].width - width;
		}),
	};
};

export const assertActionPositions = (geometry, state, labels) => {
	const nearZero = (value) =>
		value !== null && Math.abs(value) <= RENDERING_TOLERANCE;
	const rowsHold =
		geometry?.topOffsets.every(nearZero) &&
		geometry.gaps.every(
			(gap) => gap >= -RENDERING_TOLERANCE && nearZero(gap - geometry.gaps[0]),
		);
	assert.ok(
		geometry &&
			geometry.labels.join() === labels.join() &&
			nearZero(geometry.leftInset) &&
			nearZero(geometry.rightInset) &&
			rowsHold &&
			geometry.widthOffsets.every(nearZero),
		state +
			" actions fit their labels at the content edges with equal gaps: " +
			JSON.stringify(geometry),
	);
};
