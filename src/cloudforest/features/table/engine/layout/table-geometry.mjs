// Rectangles measure the clearance between table objects.

export const MIDDLE = "middle";

export const RIGHT_SIDE = "right";

export const HALF_TURN = 180;

export const convertDegreesToRadians = (degrees) =>
	(degrees * Math.PI) / HALF_TURN;

export const buildSeatCountKey = (count) => "forSeats" + count;

/** @param {Record<string, string[]>} seatPlaces */
export const findFullestSeatCount = (seatPlaces) =>
	Math.max(...Object.values(seatPlaces).map((places) => places.length));

export const buildRectangle = (x, y, width, height) => ({
	x,
	y,
	width,
	height,
});

export const rightEdge = (rectangle) => rectangle.x + rectangle.width;

export const bottomEdge = (rectangle) => rectangle.y + rectangle.height;

export const calculateBoxDistance = (firstBox, secondBox) =>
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

export const calculateEllipseHalfChord = (radius, offset, otherRadius) =>
	radius * Math.sqrt(Math.max(0, 1 - (offset / otherRadius) ** 2));
