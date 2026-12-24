import assert from "node:assert/strict";
import { it } from "node:test";
import { tableLayoutSettings as config } from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { calculateStackedFlashBoard } from "../../../../../../../src/cloudforest/features/table/engine/layout/flash-board.mjs";
import { calculateLaidTiltShare } from "../../../../../../../src/cloudforest/features/table/engine/layout/laid-tilt.mjs";
import { resolveLayoutSettings } from "../../../../../../../src/cloudforest/features/table/engine/layout/layout-settings.mjs";
import {
	calculateTableLayout,
	LAYOUT_PIXEL_ROUNDING as desktopLayoutLayoutPixelRounding,
} from "../../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";

const assertTiltedBoardFits = (
	{ board, cardWidth, cardHeight },
	boardPlaces,
) => {
	const rows = Math.ceil(boardPlaces / board.columns);
	const angle = (config.cardTilt.turn * Math.PI) / 180;
	const corners = [-1, 1].flatMap((side) =>
		[-1, 1].map((end) => ({
			x:
				(side * cardWidth * Math.cos(angle) -
					end * cardHeight * Math.sin(angle)) /
				2,
			y:
				(side * cardWidth * Math.sin(angle) +
					end * cardHeight * Math.cos(angle)) /
				2,
		})),
	);
	const width =
		(board.columns - 1) * (cardWidth + board.gap) +
		2 * Math.max(...corners.map((corner) => corner.x));
	const height =
		(rows - 1) * (cardHeight + board.gap) +
		2 * Math.max(...corners.map((corner) => corner.y));
	assert.deepEqual(
		[width <= board.width, height <= board.height],
		[true, true],
		`Tilted content ${width} × ${height} in ${board.width} × ${board.height}`,
	);
	assert.ok(
		board.width < (board.columns + 1) * cardWidth + board.columns * board.gap,
		"the tilted footprint keeps the fitted column count",
	);
	// Slots retain the tilt derived from their physical identifier, including
	// the second board at four seats and the partial final row at three.
	for (const index of boardPlaces === 30 ? [0] : [0, 1]) {
		const boardCorners = Array.from({ length: boardPlaces }, (_, slot) => {
			const row = Math.floor(slot / board.columns);
			const column = slot % board.columns;
			const rowPlaces = Math.min(
				board.columns,
				boardPlaces - row * board.columns,
			);
			const x =
				board.width / 2 +
				(column - (rowPlaces - 1) / 2) * (cardWidth + board.gap);
			const y =
				board.height / 2 + (row - (rows - 1) / 2) * (cardHeight + board.gap);
			const turn = angle * calculateLaidTiltShare(`flash-${index}-${slot}`);
			return [-1, 1].flatMap((side) =>
				[-1, 1].map((end) => ({
					x:
						x +
						(side * cardWidth * Math.cos(turn) -
							end * cardHeight * Math.sin(turn)) /
							2,
					y:
						y +
						(side * cardWidth * Math.sin(turn) +
							end * cardHeight * Math.cos(turn)) /
							2,
				})),
			);
		}).flat();
		const left = Math.min(...boardCorners.map((corner) => corner.x));
		const right = Math.max(...boardCorners.map((corner) => corner.x));
		const top = Math.min(...boardCorners.map((corner) => corner.y));
		const bottom = Math.max(...boardCorners.map((corner) => corner.y));
		assert.ok(
			left >= 0 && right <= board.width && top >= 0 && bottom <= board.height,
		);
		assert.ok(
			Math.abs((left + right) / 2 - board.width / 2) <=
				desktopLayoutLayoutPixelRounding,
		);
		assert.ok(
			Math.abs((top + bottom) / 2 - board.height / 2) <=
				desktopLayoutLayoutPixelRounding,
		);
	}
};

export const registerFlashBoardTiltCases = () => {
	for (const box of [
		{ width: 768, height: 971 },
		{ width: 1440, height: 847 },
	])
		for (const seatCount of [3, 4]) {
			it(`fits every tilted Flash face at ${box.width} with ${seatCount} seats`, () => {
				const boardPlaces = seatCount === 3 ? 30 : 20;
				for (const width of [box.width, box.width - 15]) {
					const scene = calculateTableLayout(config, {
						game: "flash",
						box: { ...box, width },
						screenClass: box.width === 768 ? "tablet" : "desktop",
						seatCount,
						boardPlaces,
						counts: [],
						turn: -1,
					});
					assertTiltedBoardFits(scene, boardPlaces);
					assert.equal(scene.board.x + scene.board.width / 2, scene.ring.x);
				}
			});
		}

	for (const seatCount of [3, 4]) {
		it(`fits every tilted Flash face at 360 with ${seatCount} seats`, () => {
			const settings = resolveLayoutSettings(config, "phone", "flash");
			const boardPlaces = seatCount === 3 ? 30 : 20;
			// The centre of the 360 px table has the 16 px gutter on each side.
			for (const width of [328, 313]) {
				const scene = calculateStackedFlashBoard(settings, {
					width,
					boardPlaces,
				});
				assertTiltedBoardFits(scene, boardPlaces);
				assert.ok(scene.board.width <= width);
				assert.equal(scene.board.x + scene.board.width / 2, width / 2);
			}
		});
	}
};
