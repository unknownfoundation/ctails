import assert from "node:assert/strict";

const SHADOW_8PX_0PX_PATTERN = /8px 8px 0px 0px$/;

export const balloonWindowActions = (close) => [
	[
		"question and finish shadows match the solid window offset",
		async ({ open, page }) => {
			for (const state of [
				"screen=question",
				"screen=question&state=wrong&example=long-wrong-answer",
				"screen=report",
				"screen=report&earlier-answers=all-right",
				"screen=setup",
			]) {
				await open(`?${state}`);
				const shadow = await page.read(
					() =>
						getComputedStyle(
							document.querySelector(
								"dialog:modal, .is-current .card-surface, .end-card",
							),
						).boxShadow,
				);
				assert.match(shadow, SHADOW_8PX_0PX_PATTERN, state);
			}
		},
	],
	[
		"the finish action pair retains the family widths and spacing",
		async ({ open, page }) => {
			for (const state of [
				"screen=report",
				"screen=report&earlier-answers=all-right",
			]) {
				await open(`?${state}`);
				const geometry = await page.read(() => {
					const group = [
						...document.querySelectorAll(".end-card .dialog-sheet-actions"),
					].find((targetRow) => targetRow.checkVisibility());
					const [first, second] = [...group.children].map((button) =>
						button.getBoundingClientRect(),
					);
					const natural = [...group.children].map((button) => {
						const face = button.firstElementChild,
							style = getComputedStyle(face),
							text = document.createRange();

						text.selectNodeContents(face);

						return (
							text.getBoundingClientRect().width +
							parseFloat(style.paddingLeft) +
							parseFloat(style.paddingRight)
						);
					});
					const row = group
						.closest(".end-ordinary, .end-summit")
						.getBoundingClientRect();

					return [
						first.width,
						second.width,
						first.left - row.left,
						row.right - second.right,
						natural,
					];
				});
				const [
					firstWidth,
					mainWidth,
					firstInset,
					mainInset,
					[firstNatural, mainNatural],
				] = geometry;
				close(
					firstWidth,
					firstNatural,
					`${state} first action fits its content`,
				);
				close(mainWidth, mainNatural, `${state} main action fits its content`);
				close(firstInset, 0, `${state} first action alignment`);
				close(mainInset, 0, `${state} main action alignment`);
			}
		},
	],
	[
		"setup places the actions at the content edges",
		async ({ open, page }) => {
			await open("?screen=setup");

			const insets = await page.read(() => {
				const row = document.querySelector("#dialog-set .dialog-sheet-actions");
				const fields = document
					.querySelector("#dialog-set .set-fields")
					.getBoundingClientRect();
				const actions = [
					...row.querySelectorAll(".action-button:not([hidden])"),
				].map((button) => button.getBoundingClientRect());

				return [
					actions[0].left - fields.left,
					fields.right - actions.at(-1).right,
				];
			});

			for (const inset of insets)
				close(inset, 0, "setup action meets the content edge");
		},
	],
	[
		"a notice keeps its single action against its inner right edge",
		async ({ open, page }) => {
			for (const state of [
				"screen=home&notice=progress-lost",
				"screen=question&state=picked&example=longest-two-answer-question&notice=progress-lost&area=analytics",
				"screen=question&state=picked&example=longest-two-answer-question&notice=progress-lost&area=analytics&answers-picked=1",
			]) {
				await open(`?${state}`);
				const inset = await page.read(() => {
					const notice = document.querySelector(".page-notice:popover-open");

					return (
						notice.getBoundingClientRect().right -
						parseFloat(getComputedStyle(notice).paddingRight) -
						notice
							.querySelector(".notice-action:not([hidden])")
							.getBoundingClientRect().right
					);
				});
				close(inset, 0, `${state} notice action inset`);
			}
		},
	],
];
