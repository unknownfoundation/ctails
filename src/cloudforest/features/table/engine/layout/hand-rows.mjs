// The corners keep their printed marks visible when hands overlap.
import {
	FOOT_SEAT_PLACE,
	LEFT_SEAT_PLACE,
	RIGHT_SEAT_PLACE,
} from "../../../../consts/game-vocabulary.mjs";
import { calculateLaidTiltShare } from "./laid-tilt.mjs";
import { isPointOnSurface } from "./surface.mjs";
import {
	calculateBottomEdge,
	calculateRadians,
	calculateRightEdge,
} from "./table-geometry.mjs";

// A side hand grows inward. Its edge card stays straight while the other cards keep their own turn.
const calculateHandCardPose = (tilt, { id, outer }) => {
	const share = outer ? 0 : calculateLaidTiltShare(id);
	return {
		rotate: tilt.turn * share,
		dx: share * tilt.shiftAcross,
		dy: share * tilt.shift,
	};
};

// Compare the painted mark with the next card's leading edge at the mark's height.
// The service icon also keeps clear of the full horizontal reach of the next face.
const calculateMarkIntrusion = ({ row, mark, held, covering }) => {
	const angle = calculateRadians(held.rotate),
		cos = Math.cos(angle),
		sin = Math.sin(angle);
	const nextAngle = calculateRadians(covering.rotate),
		slope = Math.tan(nextAngle);
	const halfWidth = row.cardWidth / 2,
		halfHeight = row.height / 2;
	const left =
		row.step + covering.dx + halfWidth * (1 - 1 / Math.cos(nextAngle));
	let intrusion = -Infinity;
	for (const x of [mark.x - halfWidth, calculateRightEdge(mark) - halfWidth]) {
		for (const y of [
			mark.y - halfHeight,
			calculateBottomEdge(mark) - halfHeight,
		]) {
			const markX = halfWidth + held.dx + x * cos - y * sin;
			const markY = held.dy + x * sin + y * cos;
			const edge = mark.isCaption
				? row.step +
					covering.dx +
					halfWidth * (1 - Math.cos(nextAngle)) -
					halfHeight * Math.abs(Math.sin(nextAngle))
				: left - (markY - covering.dy) * slope;
			intrusion = Math.max(intrusion, markX - edge);
		}
	}
	return intrusion;
};

const applyCoveringCardEase = (row, poses, marks) => {
	let extraStep = 0;
	for (let index = 1; index < poses.length; index++) {
		const covering = poses[index],
			held = poses[index - 1],
			tabs = marks[index - 1];
		const calculateIntrusion = (pose) =>
			Math.max(
				...tabs.map((mark) =>
					calculateMarkIntrusion({ row, mark, held, covering: pose }),
				),
			);
		if (calculateIntrusion(covering) <= 0) continue;
		const calculatePoseAt = (share) => ({
			rotate: covering.rotate * share,
			dx: covering.dx * share,
			dy: covering.dy * share,
		});
		const flat = calculateIntrusion(calculatePoseAt(0));
		if (flat > 0) {
			extraStep = Math.max(
				extraStep,
				Math.min(flat, calculateIntrusion(covering)),
			);
			continue;
		}
		let clear = 0,
			covered = 1;
		while (covered - clear > Math.sqrt(Number.EPSILON)) {
			const share = (clear + covered) / 2;
			if (calculateIntrusion(calculatePoseAt(share)) <= 0) clear = share;
			else covered = share;
		}
		poses[index] = calculatePoseAt(clear);
	}
	return extraStep;
};

const calculatePaintedHand = (row, poses) => {
	let left = Infinity,
		top = Infinity,
		end = -Infinity,
		foot = -Infinity;
	for (const [index, pose] of poses.entries()) {
		const theta = calculateRadians(pose.rotate);
		const across =
			(Math.abs(Math.cos(theta)) * row.cardWidth +
				Math.abs(Math.sin(theta)) * row.height) /
			2;
		const down =
			(Math.abs(Math.sin(theta)) * row.cardWidth +
				Math.abs(Math.cos(theta)) * row.height) /
			2;
		const x = row.x + index * row.step + row.cardWidth / 2 + pose.dx;
		const y = row.y + row.height / 2 + pose.dy;
		left = Math.min(left, x - across);
		end = Math.max(end, x + across);
		top = Math.min(top, y - down);
		foot = Math.max(foot, y + down);
	}
	return {
		x: left,
		y: top,
		width: end - left,
		height: foot - top,
	};
};

// The nominal strip grows with the face. The row can need more space for its measured marks.
export const calculateLeastHandStep = (config, cardWidth) => {
	return cardWidth * config.leastStepShare;
};

// A hand lies at the resting step, closes towards the least step past its lane, and then scrolls at the least step, so a
// card drawn into a full hand neither resizes nor spreads the others.
const calculateFittedRow = ({ config, seat, count, cardWidth, markStep }) => {
	const [start, end] = seat.lane,
		available = Math.max(0, end - start);
	const gaps = Math.max(0, count - 1);
	const height = cardWidth * config.cardHeightShare;
	// Collect sizes its waiting icons from the nominal strip, so fitting the measured icons cannot resize them.
	const exposedWidth = calculateLeastHandStep(config, cardWidth);
	const leastStep = Math.max(exposedWidth, markStep);
	const restingStep = Math.max(cardWidth * config.waitingStepShare, leastStep);
	const fittingStep = gaps ? (available - cardWidth) / gaps : 0;
	const isScrolling = gaps > 0 && fittingStep < leastStep;
	let step;
	if (!gaps) {
		step = 0;
	} else {
		if (isScrolling) {
			step = leastStep;
		} else {
			step = Math.min(fittingStep, restingStep);
		}
	}
	let width;
	if (isScrolling) {
		width = available;
	} else {
		if (count) {
			width = cardWidth + gaps * step;
		} else {
			width = 0;
		}
	}
	let x;
	if (seat.side === LEFT_SEAT_PLACE) {
		x = start;
	} else {
		if (seat.side === RIGHT_SEAT_PLACE) {
			x = end - width;
		} else {
			x = seat.anchor.x - width / 2;
		}
	}
	const y =
		seat.at === FOOT_SEAT_PLACE ? seat.outerLine - height : seat.outerLine;
	return { x, y, width, height, cardWidth, step, exposedWidth, isScrolling };
};

export const calculateTurnCardWidth = (config, waitingWidth) => {
	return waitingWidth * config.turnCardShare;
};

// The hand in turn grows around the same edge or centre as a waiting hand.
export const calculateHandRow = ({
	config,
	scene,
	seat,
	count,
	isTurn,
	markStep = 0,
}) => {
	return calculateFittedRow({
		config,
		seat,
		count,
		cardWidth: isTurn
			? calculateTurnCardWidth(config, scene.waitingWidth)
			: scene.waitingWidth,
		markStep,
	});
};

const buildPaintedHandRow = (
	config,
	{ scene, seat, count, isTurn, tabs, hands },
	initialRow,
) => {
	let row = { ...initialRow };
	const outer = seat.side === RIGHT_SEAT_PLACE ? count - 1 : 0;
	const published = hands[seat.index].map((id, index) =>
		calculateHandCardPose(config.cardTilt, { id, outer: index === outer }),
	);
	row.poses = published;
	if (tabs) {
		row.poses = published.slice();
		const extra = applyCoveringCardEase(row, row.poses, tabs);
		if (extra > 0) {
			row = calculateHandRow({
				config,
				scene: scene,
				seat,
				count,
				isTurn,
				markStep: row.step + extra,
			});
			row.poses = published;
			applyCoveringCardEase(row, row.poses, tabs);
		}
	}
	if (count && !row.isScrolling)
		row.painted = calculatePaintedHand(row, row.poses);
	return row;
};

export const isHandOnBark = (bark, seat) => {
	const { row, count } = seat;
	if (!count) return true;
	const isInsideBark = (x, y) =>
		isPointOnSurface(bark, { x, y }, Number.EPSILON);
	if (row.isScrolling || !row.poses)
		return [row.x, calculateRightEdge(row)].every((x) =>
			[row.y, calculateBottomEdge(row)].every((y) => isInsideBark(x, y)),
		);
	return row.poses.every((pose, index) => {
		const angle = calculateRadians(pose.rotate),
			cos = Math.cos(angle),
			sin = Math.sin(angle);
		const x = row.x + index * row.step + row.cardWidth / 2 + pose.dx,
			y = row.y + row.height / 2 + pose.dy;
		return [-1, 1].every((sx) =>
			[-1, 1].every((sy) =>
				isInsideBark(
					x + (sx * row.cardWidth * cos - sy * row.height * sin) / 2,
					y + (sx * row.cardWidth * sin + sy * row.height * cos) / 2,
				),
			),
		);
	});
};

export const calculateHandRows = ({
	config,
	scene,
	handState: { turn, counts, hands, marks },
	shouldReserveTilt = false,
}) => {
	const seats = scene.seats.map((seat) => {
		const isTurn = turn === seat.index,
			count = counts[seat.index] ?? 0;
		if (!seat.lane) return { ...seat, isTurn };
		const tabs = marks?.[seat.index];
		let row = calculateHandRow({
			config,
			scene: scene,
			seat,
			count,
			isTurn,
			markStep:
				tabs &&
				Math.max(0, ...tabs.slice(0, -1).flat().map(calculateRightEdge)),
		});
		if (shouldReserveTilt && count > 1 && !row.isScrolling) {
			const { across, down } = scene.tilt;
			const endReach = Math.max(0, across - row.step);
			const left = seat.side === RIGHT_SEAT_PLACE ? across : endReach,
				right = seat.side === RIGHT_SEAT_PLACE ? endReach : across;
			row.painted = {
				x: row.x - left,
				y: row.y - down,
				width: row.width + left + right,
				height: row.height + 2 * down,
			};
		}
		if (hands)
			row = buildPaintedHandRow(
				config,
				{ scene, seat, count, isTurn, tabs, hands },
				row,
			);
		return { ...seat, count, isTurn, row };
	});
	return { ...scene, seats };
};
