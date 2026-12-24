import assert from "node:assert/strict";
import { tableLayoutSettings as config } from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { calculateLeastHandStep as leastHandStep } from "../../../../../../../src/cloudforest/features/table/engine/layout/hand-rows.mjs";

const checkFitting = ({ seat, width, count, label }) => {
	const fitting = (seat.lane[1] - seat.lane[0] - width) / (count - 1);
	assert.equal(
		seat.row.isScrolling,
		fitting < width * config.leastStepShare - 1e-9,
		`${label}: a ${seat.at} hand of ${count}`,
	);
	// a scrolling hand lies at the least step, so a drawn card neither resizes nor spreads the others
	if (seat.row.isScrolling)
		assert.ok(
			Math.abs(seat.row.step - width * config.leastStepShare) < 1,
			`${label}: a scrolling ${seat.at} hand of ${count} at step ${seat.row.step}`,
		);
};

const checkLayout = ({ turnLayout, game, box, stepState }) => {
	const layout = turnLayout({
		game,
		seatCount: 4,
		box,
		options: { count: stepState.count },
	});
	for (const seat of layout.seats.filter((targetSeat) => targetSeat.isTurn)) {
		const { step, cardWidth, isScrolling } = seat.row;
		const available = seat.lane[1] - seat.lane[0];
		const resting = cardWidth * config.waitingStepShare;
		const least = leastHandStep(config, cardWidth);
		const fitting = (available - cardWidth) / (stepState.count - 1);
		assert.ok(
			[layout.waitingWidth, layout.waitingWidth * config.turnCardShare].some(
				(width) => Math.abs(width - cardWidth) < 1e-9,
			),
			`${game}: a hand in turn takes another size`,
		);
		assert.equal(
			isScrolling,
			fitting < least,
			`${game}: scrolls before its cards reach the least step`,
		);
		assert.ok(
			Math.abs(step - (isScrolling ? resting : Math.min(resting, fitting))) <
				1e-9,
			`${game}: the step`,
		);
		if (!isScrolling)
			assert.ok(
				seat.row.x >= seat.lane[0] - 0.001 &&
					seat.row.x + seat.row.width <= seat.lane[1] + 0.001,
				`${game}: the row leaves its lane`,
			);
		stepState.rows++;
	}
};

const prepareLayout = ({
	turnLayout,
	game,
	seatCount,
	box,
	turn,
	count,
	barkOf,
	overlaps,
	label,
	isOnBark,
	rowCards,
}) => {
	const layout = turnLayout({
		game,
		seatCount,
		box,
		options: { turn, count },
	});
	const bark = barkOf(box);
	const seat = layout.seats[turn];
	const row = {
		x: seat.row.x,
		y: seat.row.y,
		width: seat.row.width,
		height: seat.row.height,
	};
	assert.equal(
		overlaps(row, layout.centre.box),
		false,
		`${label}: the row enters the middle`,
	);
	// Collect lays its seats as Last card does, so both keep their side rows inside the table, at the screen's edges
	if (
		["last-card", "collect"].includes(game) &&
		["left", "right"].includes(seat.at)
	) {
		assert.ok(
			row.x >= 0 && row.x + row.width <= box.width,
			`${label}: side row stays inside the table`,
		);
	} else {
		assert.ok(isOnBark(bark, row), `${label}: the row leaves the bark`);
		if (!seat.row.isScrolling)
			for (const card of rowCards({
				seat,
				cardWidth: seat.row.cardWidth,
				cardHeight: seat.row.height,
				count,
			})) {
				assert.ok(
					isOnBark(bark, card, seat.rotate),
					`${label}: a card leaves the bark`,
				);
			}
	}
	return { layout, seat, row };
};

const checkOtherLayoutSeatsOtherSeat = ({
	layout,
	seat,
	overlaps,
	row,
	label,
	stepState,
}) => {
	for (const other of layout.seats)
		if (other !== seat) {
			assert.equal(
				overlaps(row, other.row),
				false,
				`${label}: the row meets another row`,
			);
			assert.equal(
				overlaps(row, other.plate),
				false,
				`${label}: the row meets a plate`,
			);
			assert.equal(
				overlaps(other.row, layout.centre.box),
				false,
				`${label}: another row enters the middle`,
			);
		}
	stepState.rows++;
};

export {
	checkFitting,
	checkLayout,
	checkOtherLayoutSeatsOtherSeat,
	prepareLayout,
};
