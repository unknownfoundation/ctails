import assert from "node:assert/strict";
import { tableLayoutSettings as tableLayout } from "../../../../src/cloudforest/build/content/page-settings.mjs";
import { calculateDeckArrowBox as deckArrowBox } from "../../../../src/cloudforest/features/table/engine/layout/table-heap.mjs";
import { test, usingBrowser } from "../../shared/support/register-case.mjs";
import { openTable } from "../support/table-page.mjs";

const registerShowsFooterUnderTableBelowCases = ({ liveBindings, read }) => {
	const createShowsFooterUnderTableBelowFirstCase =
		({ state, game, width, height }) =>
		async () => {
			await openTable({
				page: liveBindings.page,
				query: `?screen=table&game=${game}&state=${state}`,
				width,
				height,
			});
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('main').dataset.screen",
				),
				"play",
			);
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('footer.foot').checkVisibility()",
				),
				true,
			);
			const { footTop, tableBottom } = await read(() => ({
				footTop:
					document.querySelector("footer.foot").getBoundingClientRect().top +
					scrollY,
				tableBottom:
					document.querySelector(".table").getBoundingClientRect().bottom +
					scrollY,
			}));
			assert.ok(footTop >= tableBottom - 1, "the footer lies over the table");
		};
	for (const [width, height] of [
		[360, 780],
		[1440, 847],
	]) {
		for (const [game, state] of [
			["last-card", "your-turn"],
			["ladder", "your-turn"],
			["collect", "your-turn"],
			["flash", "your-turn"],
		]) {
			test(
				"shows the footer under the " +
					game +
					" table at " +
					width +
					", below its first screenful",
				createShowsFooterUnderTableBelowFirstCase({
					state,
					game,
					width,
					height,
				}),
			);
		}
	}
	const createKeepsOwlClearTitlePlatesPhoneCase =
		({ game, state }) =>
		async () => {
			await openTable({
				page: liveBindings.page,
				query: `?screen=table&game=${game}&state=${state}`,
				width: 360,
				height: 780,
			});
			const collisions = await read(() => {
				const speech = document
					.querySelector(".table-speech")
					.getBoundingClientRect();
				return [...document.querySelectorAll(".table .title,.seat .plate")]
					.filter((el) => el.checkVisibility())
					.filter((el) => {
						const box = el.getBoundingClientRect();
						return (
							box.left < speech.right &&
							box.right > speech.left &&
							box.top < speech.bottom &&
							box.bottom > speech.top
						);
					})
					.map((el) => el.className);
			});
			assert.deepEqual(collisions, []);
		};
	for (const [game, state] of [
		["collect", "your-turn"],
		["collect", "must-draw"],
		["flash", "your-turn"],
	]) {
		test(
			"keeps the owl clear of the title and plates in " +
				game +
				" " +
				state +
				" on a phone",
			createKeepsOwlClearTitlePlatesPhoneCase({ game, state }),
		);
	}
};

const prepareCreateClearsTitleToolsOwlSpeechPlateCase = ({
	liveBindings,
	read,
}) => {
	const createClearsTitleToolsOwlSpeechPlateCase =
		({ state, width, height }) =>
		async (t) => {
			await openTable({ page: liveBindings.page, query: state, width, height });
			const { deck, neighbours, extremes, topBack } = await read(() => {
				const rect = (element) => element.getBoundingClientRect().toJSON();
				const arrow = document.querySelector(".deck-arrow"),
					[bob] = arrow.getAnimations();
				bob.pause();
				const motionExtremes = [0, bob.effect.getTiming().duration].map(
					(time) => {
						bob.currentTime = time;
						return rect(arrow);
					},
				);
				const neighbouringSeats = [
					...document.querySelectorAll(
						".table > .title,.table > .tools,.table .critter-owl,.table-speech,.seat .plate",
					),
				]
					.filter((el) => el.checkVisibility())
					.map((el) => [el.getAttribute("class"), rect(el)]);
				// the arrow stands over the top back, which lies one stack step up and to the left of the stack's box
				const step = -parseFloat(
					getComputedStyle(arrow).translate.split(" ").at(-1),
				);
				return {
					deck: rect(document.querySelector(".deck .stack")),
					neighbours: neighbouringSeats,
					extremes: motionExtremes,
					topBack: step,
				};
			});
			assert.ok(topBack > 0, "the top back stands up and left of the stack");
			const swept = deckArrowBox(tableLayout, {
				...deck,
				x: deck.x - topBack,
				y: deck.y - topBack,
			});
			assert.ok(Math.abs(extremes[0].bottom - swept.y - swept.height) < 0.2);
			assert.ok(
				Math.abs(extremes[1].top - swept.y) < 0.2,
				JSON.stringify({ extremes, swept }),
			);
			for (const box of extremes) {
				assert.ok(
					Math.abs(box.x - swept.x) < 0.2 &&
						Math.abs(box.width - swept.width) < 0.2,
				);
			}
			const gaps = neighbours.map(([name, box]) => [
				name,
				Math.hypot(
					Math.max(0, box.left - swept.x - swept.width, swept.x - box.right),
					Math.max(0, box.top - swept.y - swept.height, swept.y - box.bottom),
				),
			]);
			for (const name of [
				"title",
				"tools",
				"critter-owl",
				"table-speech",
				"plate",
			]) {
				assert.ok(
					gaps.some(([classes]) => classes.split(" ").includes(name)),
					name,
				);
			}
			for (const [name, gap] of gaps)
				assert.ok(gap >= tableLayout.air - 0.1, `${name} gap ${gap}`);
			t.diagnostic(
				"Arrow gaps at " +
					width +
					"×" +
					height +
					" " +
					state +
					" " +
					gaps.map(([name, gap]) => `${name} ${gap.toFixed(1)}`).join(", "),
			);
		};
	return { createClearsTitleToolsOwlSpeechPlateCase };
};

export const registerTableFooterAndOwlCases = ({ read, liveBindings }) => {
	registerShowsFooterUnderTableBelowCases({ liveBindings, read });
	const { createClearsTitleToolsOwlSpeechPlateCase } =
		prepareCreateClearsTitleToolsOwlSpeechPlateCase({ liveBindings, read });
	for (const [width, height] of [
		[360, 780],
		[768, 900],
		[1024, 768],
		[1440, 847],
	]) {
		for (const state of [
			"?screen=table&game=last-card&state=must-draw",
			"?screen=table&game=last-card&state=king-debt",
			"?screen=table&game=collect&state=must-draw",
			"?screen=table&game=ladder&state=must-draw",
		]) {
			test(
				"clears the title, tools, owl, speech and every plate through the deck arrow’s travel at " +
					width +
					" " +
					state,
				usingBrowser(
					createClearsTitleToolsOwlSpeechPlateCase({ state, width, height }),
				),
			);
		}
	}
};
