import assert from "node:assert/strict";
import {
	screenClasses,
	tableLayoutSettings as tableLayout,
} from "../../../../src/cloudforest/build/content/page-settings.mjs";
import { test } from "../../shared/support/register-case.mjs";
import {
	openTable,
	SEAT_NUMBERS,
	setSeatInTurn,
	tableWithSeats,
} from "../support/table-page.mjs";

const checkQuery = async ({ game, seats, liveBindings, width, tolerance }) => {
	const query =
		game.name === "Ladder" && seats === 3
			? `${game.query}&seats=3`
			: tableWithSeats(game.query, seats);
	await openTable({ page: liveBindings.page, query, width });
	const measured = await liveBindings.page.js(`(() => {
        const boxes=['.heap .stack','.heap .pile-stack','.heap .lantern'].map(selector=>document.querySelector(selector).getBoundingClientRect());
        const plates=[...document.querySelectorAll('.seat:not([hidden]) .plate')].map(element=>element.getBoundingClientRect());
        const [deck,,lantern]=boxes;
        const ymax=Math.max(...boxes.map(box=>box.bottom));
        const pool=document.querySelector('.glow').getBoundingClientRect();
        const middle=plate=>plate.top+plate.height/2;
        return { first:boxes[1].left-boxes[0].right, second:boxes[2].left-boxes[1].right,
          poolLevel:pool.top+pool.height/2, deckLevel:middle(deck), lanternTop:lantern.top, deckTop:deck.top,
          beforeHands:ymax<Math.min(...plates.map(plate=>plate.top)), stockClear:pool.left>deck.right };
      })()`);
	assert.ok(
		Math.abs(measured.first - measured.second) <= tolerance,
		`${query} ${JSON.stringify(measured)}`,
	);
	const minimum =
		width < screenClasses.tablet.below
			? tableLayout.centre.stackedGap
			: Math.round(tableLayout.leastCardWidth * tableLayout.centre.gapShare);
	assert.ok(
		measured.first >= minimum - tolerance && measured.stockClear,
		`${query} ${JSON.stringify(measured)}`,
	);
	if (width === 1440) {
		assert.ok(
			Math.abs(measured.poolLevel - measured.deckLevel) <= tolerance,
			`${query} ${JSON.stringify(measured)}`,
		);
		assert.ok(
			measured.lanternTop < measured.deckTop,
			`${query} ${JSON.stringify(measured)}`,
		);
	} else
		assert.ok(measured.beforeHands, `${query} ${JSON.stringify(measured)}`);
};

const checkGameNameLadderBarsLiveBindings = async ({
	game,
	liveBindings,
	seats,
	tolerance,
	width,
}) => {
	if (game.name === "Ladder") {
		const bars =
			await liveBindings.page.js(`[...document.querySelectorAll('.seat:not([hidden]) .rung-bar')].map(bar=>{
          const plate=bar.closest('.plate'), hand=bar.closest('.seat').querySelector('.hand');
          const line=bar.getBoundingClientRect(), box=plate.getBoundingClientRect();
          const cards=hand.getBoundingClientRect();
          return {width:line.width,plate:box.width,gap:line.top-box.bottom,
            clears:!hand.checkVisibility() || line.bottom<=cards.top || line.right<=cards.left || line.top>=cards.bottom };
        })`);
		assert.equal(bars.length, seats);
		for (const bar of bars) {
			assert.ok(
				Math.abs(bar.width - bar.plate) <= tolerance && bar.clears,
				JSON.stringify(bar),
			);
			if (width === 1440)
				assert.ok(
					Math.abs(bar.gap - tableLayout.plateBar.rungOffset) <= tolerance,
					JSON.stringify(bar),
				);
		}
	}
};

export const registerLightSpacingCases = ({
	games: caseGames,
	waitForSpotlight,
	liveBindings,
}) => {
	const createKeepsEqualAirCentrePxCase =
		({ width }) =>
		async () => {
			const tolerance = 2;
			for (const game of caseGames)
				for (const seats of [2, 3, 4]) {
					await checkQuery({ game, seats, liveBindings, width, tolerance });
					await checkGameNameLadderBarsLiveBindings({
						game,
						liveBindings,
						seats,
						tolerance,
						width,
					});
				}
		};
	for (const width of [360, 840, 1440])
		test(
			`keeps equal air in the centre at ${width}px`,
			createKeepsEqualAirCentrePxCase({ width }),
		);

	const createKeepsLanternPoolFixedHandSpotlightCase =
		({ seats }) =>
		async () => {
			await openTable({
				page: liveBindings.page,
				query: tableWithSeats(
					"?screen=table&game=last-card&state=your-turn",
					seats,
				),
				width: 1440,
				height: 900,
			});
			const lantern = () =>
				liveBindings.page.js(
					"document.querySelector('.glow').getBoundingClientRect().toJSON()",
				);
			const before = await lantern();
			assert.ok(before.width && before.height);
			for (const seat of SEAT_NUMBERS[seats]) {
				await setSeatInTurn(liveBindings.page, seat);
				await waitForSpotlight(liveBindings.page, { follow: true });
				const glow = await lantern();
				assert.deepEqual(glow, before);
			}
		};
	for (const seats of [2, 3, 4])
		test(
			"keeps the lantern pool fixed as the hand spotlight follows the turn among " +
				seats +
				" seats",
			createKeepsLanternPoolFixedHandSpotlightCase({ seats }),
		);
};
