import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { openTablePreview } from "../support/table-preview.mjs";
import { openTable } from "../support/table-page.mjs";

const prepareGamesTurnPlate = () => {
	const GAMES_TURN_PLATE = [
		["Last card", "?screen=table&game=last-card&state=your-turn"],
		[
			"Last card, a played card answered by the next seat",
			"?screen=table&game=last-card&state=question&seats=2",
		],

		["Ladder", "?screen=table&game=ladder&state=your-turn"],
		["Collect", "?screen=table&game=collect&state=your-turn"],
	];
	const LAST_CARD_TABLE = "?screen=table&game=last-card&state=your-turn";
	const ROUNDING_TURN_PLATE = 0.5;
	// a waiting seat's portrait is muted, never dimmed to under this share, so it does not read as disabled
	const WAITING_PORTRAIT_OPACITY_AT_LEAST = 0.6;
	const GOLD = `(() => {
  const sample = document.createElement('i');
  sample.style.color = 'var(--gold)';
  document.querySelector('#table').append(sample);
  const colour = getComputedStyle(sample).color;
  sample.remove();
  return colour;
})()`;
	const readPlates = (gold) => {
		return [...document.querySelectorAll(".seat")]
			.filter((seat) => seat.checkVisibility())
			.map((seat) => {
				const plate = seat.querySelector(".plate");
				const box = plate.getBoundingClientRect();
				const style = getComputedStyle(plate);
				return {
					seat: seat.dataset.seat,
					acting: seat.getAttribute("aria-current") === "true",
					outlined:
						style.outlineColor === gold &&
						style.outlineStyle === "solid" &&
						parseFloat(style.outlineWidth) > 0,
					box: { x: box.x, y: box.y, width: box.width, height: box.height },
					portraitShadows: [...seat.querySelectorAll(".portrait")].map(
						(portrait) => getComputedStyle(portrait).boxShadow,
					),
					portraitOpacity: Number(
						getComputedStyle(seat.querySelector(".portraits")).opacity,
					),
				};
			});
	};
	const PLATES = (gold) => `(${readPlates})(${JSON.stringify(gold)})`;
	const PASS_THE_TURN = `(() => {
  const seats = [...document.querySelectorAll('.seat')].filter(seat => seat.checkVisibility());
  const acting = seats.findIndex(seat => seat.getAttribute('aria-current') === 'true');
  seats[acting].removeAttribute('aria-current');
  seats[(acting+1)%seats.length].setAttribute('aria-current','true');
})()`;
	const WINDOW_PORTRAIT_SHADOWS =
		"[...document.querySelectorAll('.question-portraits .portrait')].map(portrait => getComputedStyle(portrait).boxShadow)";
	return {
		gamesTurnPlate: GAMES_TURN_PLATE,
		lastCardTable: LAST_CARD_TABLE,
		roundingTurnPlate: ROUNDING_TURN_PLATE,
		waitingPortraitOpacityAtLeast: WAITING_PORTRAIT_OPACITY_AT_LEAST,
		gold: GOLD,
		plates: PLATES,
		passTheTurn: PASS_THE_TURN,
		windowPortraitShadows: WINDOW_PORTRAIT_SHADOWS,
	};
};

export const registerTurnPlateCases = ({
	widths: caseWidths,
	liveBindings,
}) => {
	// Usage:
	// One mark says whose turn it is: the gold outline of the plate of the seat that acts. It costs the plate no space, and the plates of the seats that wait carry no outline and are not dimmed so far that they read as
	// disabled.
	const {
		gamesTurnPlate: GAMES_TURN_PLATE,
		lastCardTable: LAST_CARD_TABLE,
		roundingTurnPlate: ROUNDING_TURN_PLATE,
		waitingPortraitOpacityAtLeast: WAITING_PORTRAIT_OPACITY_AT_LEAST,
		gold: GOLD,
		plates: PLATES,
		passTheTurn: PASS_THE_TURN,
		windowPortraitShadows: WINDOW_PORTRAIT_SHADOWS,
	} = prepareGamesTurnPlate();

	// run in the page: each visible seat's plate, with whether it is outlined in the colour inside its box, and its portrait's ring and dimming

	test.describe("The plate of the seat in turn", () => {
		openTablePreview((preview) => {
			liveBindings.page = preview;
		});
		const readOpenPlates = async (query, width) => {
			await openTable({ page: liveBindings.page, query, width });
			const plates = await liveBindings.page.js(
				PLATES(await liveBindings.page.js(GOLD)),
			);
			assert.ok(plates.length >= 2, "plates to compare");
			return plates;
		};
		const createOnePlateOutlinedGoldSeatActsCase =
			({ query, width }) =>
			async () => {
				const plates = await readOpenPlates(query, width);
				assert.deepEqual(
					plates.filter((plate) => plate.outlined).map((plate) => plate.seat),
					plates.filter((plate) => plate.acting).map((plate) => plate.seat),
				);
				assert.equal(
					plates.filter((plate) => plate.outlined).length,
					1,
					"the plates outlined: " +
						JSON.stringify(plates.map((plate) => [plate.seat, plate.outlined])),
				);
			};
		const createLeavesNoRingRoundAnyPortraitCase =
			({ query, width }) =>
			async () => {
				const plates = await readOpenPlates(query, width);
				for (const plate of plates)
					assert.deepEqual(
						plate.portraitShadows.filter((shadow) => shadow !== "none"),
						[],
						`seat ${plate.seat} has a ring`,
					);
				for (const plate of plates.filter((row) => !row.acting)) {
					assert.equal(plate.outlined, false, "a waiting plate is outlined");
					assert.ok(
						plate.portraitOpacity >= WAITING_PORTRAIT_OPACITY_AT_LEAST,
						`a waiting portrait is dimmed to ${plate.portraitOpacity}`,
					);
				}
				assert.deepEqual(
					(await liveBindings.page.js(WINDOW_PORTRAIT_SHADOWS)).filter(
						(shadow) => shadow !== "none",
					),
					[],
					"the question window's portrait has a ring",
				);
			};
		for (const [name, query] of GAMES_TURN_PLATE)
			for (const width of caseWidths) {
				test(
					"is the one plate outlined in gold, and it is the seat that acts, in " +
						name +
						" at " +
						width,
					createOnePlateOutlinedGoldSeatActsCase({ query, width }),
				);
				test(
					"leaves no ring round any portrait, and the waiting seats' portraits stay legible, in " +
						name +
						" at " +
						width,
					createLeavesNoRingRoundAnyPortraitCase({ query, width }),
				);
			}
		const createKeepsPlateSBoxWhereWasCase =
			({ width }) =>
			async () => {
				await openTable({
					page: liveBindings.page,
					query: LAST_CARD_TABLE,
					width,
				});
				const gold = await liveBindings.page.js(GOLD);
				const before = await liveBindings.page.js(PLATES(gold));
				await liveBindings.page.js(PASS_THE_TURN);
				const after = await liveBindings.page.js(PLATES(gold));
				assert.ok(before.length >= 2, "plates to compare");
				assert.notDeepEqual(
					after.map((plate) => plate.outlined),
					before.map((plate) => plate.outlined),
					"the outline did not move with the turn",
				);
				for (const [index, plate] of before.entries())
					for (const side of ["x", "y", "width", "height"]) {
						assert.ok(
							Math.abs(plate.box[side] - after[index].box[side]) <=
								ROUNDING_TURN_PLATE,
							"seat " +
								plate.seat +
								" " +
								side +
								" moved from " +
								plate.box[side] +
								" to " +
								after[index].box[side] +
								" at " +
								width,
						);
					}
			};
		for (const width of caseWidths) {
			test(
				"keeps every plate's box where it was when the turn passes to the next seat at " +
					width,
				createKeepsPlateSBoxWhereWasCase({ width }),
			);
		}
	});
};
