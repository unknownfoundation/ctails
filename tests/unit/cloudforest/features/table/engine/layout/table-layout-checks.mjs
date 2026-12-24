import { calculateTableLayout } from "../../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import { tableLayout as config } from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { calculateLeastHandStep as leastHandStep } from "../../../../../../../src/cloudforest/features/table/engine/layout/hand-rows.mjs";

const prepareRowSeat = ({ seat, layout, issues, objects, plateBlock }) => {
	const { row } = seat;
	// The owners approved the top and foot plates over the rim. Only the side
	// units have an inset edge, and their full bars and cards must fit there.
	if (seat.side) {
		const left = seat.at === "left";
		const outside = left ? seat.plate.x : seat.plate.x + seat.plate.width;
		const handEdge = left ? row.x : row.x + row.width;
		const { ring } = layout;
		const dy = Math.max(
			Math.abs(seat.plate.y - ring.y),
			Math.abs(seat.outerLine + layout.cardHeight - ring.y),
		);
		const rim = ring.radiusX * Math.sqrt(1 - (dy / ring.radiusY) ** 2);
		if (
			Math.abs(Math.abs(outside - ring.x) - rim) > 0.5 ||
			Math.abs(outside - handEdge) > 0.5
		)
			issues.push(`side edge ${seat.at}`);
	}
	objects.push(
		[`${seat.at} plate`, plateBlock(seat)],
		[`${seat.at} hand`, row.painted ?? row],
	);
	return { row };
};

const checkLeastExpected = ({
	row,
	expectedRow,
	layout,
	seat,
	count,
	issues,
}) => {
	const least = leastHandStep(config, row.cardWidth),
		expected = expectedRow(layout, seat, count);
	if (count > 1 && row.isScrolling !== expected.isScrolling)
		issues.push(`${seat.at} scroll`);
	if (count > 1 && !row.isScrolling && row.step + 1e-9 < least)
		issues.push("rank covered");
	if (Math.abs(row.cardWidth - expected.cardWidth) > 0.5)
		issues.push(`${seat.at} width`);
};

const prepareLayout = ({
	game,
	seatCount,
	box,
	turn,
	count,
	hands,
	stepState,
}) => {
	const layout = calculateTableLayout(config, {
		game,
		seatCount,
		box,
		turn,
		counts: Array(seatCount).fill(count),
		hands: hands.slice(0, seatCount).map((hand) => hand.slice(0, count)),
	});
	const issues = [...layout.problems];
	const current = JSON.stringify(layout.seats.map((s) => s.plate));
	stepState.plates ??= current;
	if (stepState.plates !== current) issues.push("plates moved");
	const objects = [
		["middle", layout.centre.box],
		["arrow", layout.centre.arrow],
		...Object.entries(layout.head),
		...Object.entries(layout.creatures),
		["speech", layout.speech],
	];
	return { layout, issues, objects };
};

const checkSeatLayoutSeatsRowSeat = ({
	layout,
	issues,
	objects,
	plateBlock,
	expectedRow,
	count,
}) => {
	for (const seat of layout.seats) {
		const { row } = prepareRowSeat({
			seat,
			layout,
			issues,
			objects,
			plateBlock,
		});
		// every hand, in turn or waiting, lies alike: it closes, then grows smaller, and only then scrolls
		checkLeastExpected({ row, expectedRow, layout, seat, count, issues });
	}
};

const recordLayoutGap = ({
	name,
	other,
	distance,
	label,
	turn,
	count,
	issues,
	stepState,
}) => {
	if (
		(name === "owl" && other === "speech") ||
		(name === "middle" && other === "arrow")
	)
		return;
	if (name === "arrow" && distance < stepState.arrowGap) {
		stepState.arrowGap = distance;
		stepState.arrowWhere = `${label} ${turn}/${count} ${other}`;
	}
	if (
		name === "middle" &&
		other.endsWith(" hand") &&
		distance < stepState.middleGap
	) {
		stepState.middleGap = distance;
		stepState.middleWhere = `${label} ${turn}/${count} ${other}`;
	}
	if (distance < stepState.smallest) {
		stepState.smallest = distance;
		stepState.where = `${label} ${turn}/${count} ${name} / ${other}`;
	}
	const required =
		name === "middle" && other.endsWith(" hand") ? config.airToMiddle : 16;
	if (distance + 0.000001 < required)
		issues.push(`${name} / ${other} ${distance}`);
};

const checkIIObjectsLengthI = ({
	objects,
	gap,
	label,
	turn,
	count,
	issues,
	stepState,
}) => {
	for (let i = 0; i < objects.length; i++)
		for (const [other, b] of objects.slice(i + 1)) {
			const [name, a] = objects[i],
				distance = gap(a, b);
			recordLayoutGap({
				name,
				other,
				distance,
				label,
				turn,
				count,
				issues,
				stepState,
			});
		}
	if (issues.length) {
		stepState.broken++;
		stepState.first ??= { label, turn, count, issues };
	}
	stepState.tables++;
};

export { prepareLayout, checkSeatLayoutSeatsRowSeat, checkIIObjectsLengthI };
