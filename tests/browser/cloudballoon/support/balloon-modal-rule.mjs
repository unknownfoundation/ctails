import assert from "node:assert/strict";

const MODALS = [
	"screen=setup",
	"screen=setup&loading=waiting",
	"screen=setup&loading=failed",
	"screen=question&dialog=leave",
	"screen=question&pause=tab-hidden",
	"screen=home&dialog=about",
];

export const readModal = () => {
	const modal = document.querySelector("dialog:modal");
	const row = modal.querySelector(".dialog-sheet-actions");
	const foot = row.closest(".dialog-sheet-foot");
	const content = modal.querySelector("h2").getBoundingClientRect();
	const bounds = foot?.getBoundingClientRect();
	const style = foot && getComputedStyle(foot);
	const buttons = [...row.querySelectorAll(".action-button:not([hidden])")].map(
		(button) => button.getBoundingClientRect(),
	);
	return {
		edges: bounds
			? [bounds.left - content.left, bounds.right - content.right]
			: null,
		rule: style && [
			style.borderTopWidth,
			style.borderTopStyle,
			style.borderTopColor,
			style.paddingTop,
		],
		rowFits:
			bounds &&
			buttons.every(
				(button) =>
					button.left >= bounds.left &&
					button.right <= bounds.right &&
					button.top === buttons[0].top,
			),
	};
};

export const assertBalloonModalRule = async (readView) => {
	let reference;
	for (const query of MODALS) {
		const { edges, rule, rowFits } = await readView(query, readModal);
		assert.deepEqual(edges, [0, 0], `${query} rule spans the content`);
		const [width, style, , gap] = rule;
		assert.deepEqual([width, style, gap], ["3px", "solid", "16px"], query);
		reference ??= rule;
		assert.deepEqual(rule, reference, query);
		assert.ok(rowFits, `${query} actions are one row beneath the rule`);
	}
};
