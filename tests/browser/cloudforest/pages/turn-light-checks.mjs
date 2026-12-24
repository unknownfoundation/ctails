import assert from "node:assert/strict";

const checkEqual = ({ open, owners, rows }) => {
	if (owners.length !== 1) return;
	assert.equal(
		open.animal,
		owners[0],
		"the open hand is not the seat whose window is open: " +
			JSON.stringify(rows),
	);
	for (const row of rows.filter((each) => each.outlined))
		assert.equal(
			row.animal,
			owners[0],
			"the outline is on another seat while a window is open",
		);
};

const checkHeldLightAssertEqualPreviousLightSeat = ({
	open,
	light,
	stepState,
}) => {
	if (!stepState.heldLight) {
		assert.equal(
			stepState.previousLight?.seat,
			open.seat,
			"the throwing seat owned the pre-throw spotlight",
		);
		stepState.heldLight = stepState.previousLight.box;
		stepState.heldQuestions++;
	}
	for (const side of ["x", "y", "width", "height"])
		assert.ok(
			Math.abs(light[side] - stepState.heldLight[side]) <= ROUNDING,
			"the held spotlight moved at " +
				side +
				" while seat " +
				open.seat +
				" answered",
		);
};

const checkHeldLightUndefined = ({ open, light, stepState }) => {
	stepState.heldLight = undefined;
	stepState.previousLight = { seat: open.seat, box: light };
	if (open.offset !== null)
		assert.ok(
			open.offset <= TILT_LEAN,
			"the pool is " +
				open.offset +
				" px from the middle of seat " +
				open.seat +
				"'s cards",
		);
};

// a tilted card's box leans off its middle by the sine of its tilt (at most 1.5 degrees, the laid tilt) times half a card's height
const TILT_LEAN = 6;

const ROUNDING = 1;

export {
	checkEqual,
	checkHeldLightAssertEqualPreviousLightSeat,
	checkHeldLightUndefined,
	ROUNDING,
	TILT_LEAN,
};
