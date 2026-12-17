// The bark bounds are shared by the seats, hand rows and board.

export const MIDDLE = "middle";
export const RIGHT_SIDE = "right";
export const HALF_TURN = 180;
export const convertDegreesToRadians = (degrees) =>
	(degrees * Math.PI) / HALF_TURN;
export const buildSeatCountKey = (count) => "forSeats" + count;
export const buildRectangle = (x, y, width, height) => ({
	x,
	y,
	width,
	height,
});
export const rightEdge = (rectangle) => rectangle.x + rectangle.width;
export const bottomEdge = (rectangle) => rectangle.y + rectangle.height;
export const measureBoxDistance = (firstBox, secondBox) =>
	Math.hypot(
		Math.max(
			0,
			secondBox.x - rightEdge(firstBox),
			firstBox.x - rightEdge(secondBox),
		),
		Math.max(
			0,
			secondBox.y - bottomEdge(firstBox),
			firstBox.y - bottomEdge(secondBox),
		),
	);
export const measureCrossSection = (radius, offset, otherRadius) =>
	radius * Math.sqrt(Math.max(0, 1 - (offset / otherRadius) ** 2));

export function buildPlateBlock(seat) {
	return { ...seat.plate, height: seat.plate.height + seat.bar };
}

export function listSceneObjects(scene) {
	const objects = Object.entries({
		...scene.head,
		...scene.creatures,
		speech: scene.speech,
	});
	if (scene.centre)
		objects.push([MIDDLE, scene.centre.box], ["arrow", scene.centre.arrow]);
	if (scene.board) objects.push(["board", scene.board]);
	for (const seat of scene.seats) {
		objects.push(["plate " + seat.index, buildPlateBlock(seat)]);
		if (seat.count)
			objects.push(["hand " + seat.index, seat.row.painted ?? seat.row]);
	}
	return objects;
}

export function normalizedBarkPoint(bark, x, y) {
	return [(x - bark.x) / bark.radiusX, (y - bark.y) / bark.radiusY];
}

export function barkDistanceSquared(bark, x, y) {
	const [horizontal, vertical] = normalizedBarkPoint(bark, x, y);
	return horizontal ** 2 + vertical ** 2;
}
