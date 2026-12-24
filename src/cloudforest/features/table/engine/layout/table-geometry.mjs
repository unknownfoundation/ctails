// Rectangles measure the clearance between table objects.

export const MIDDLE = "middle";

export const BOARD = "board";

export const ARROW = "arrow";

export const OWL = "owl";

export const SPEECH = "speech";

export const HALF_TURN = 180;

export const calculateRadians = (degrees) => (degrees * Math.PI) / HALF_TURN;

export const calculateRightEdge = (rectangle) => rectangle.x + rectangle.width;

export const calculateBottomEdge = (rectangle) =>
	rectangle.y + rectangle.height;

export const calculateBoxDistance = (firstBox, secondBox) =>
	Math.hypot(
		Math.max(
			0,
			secondBox.x - calculateRightEdge(firstBox),
			firstBox.x - calculateRightEdge(secondBox),
		),
		Math.max(
			0,
			secondBox.y - calculateBottomEdge(firstBox),
			firstBox.y - calculateBottomEdge(secondBox),
		),
	);

export const calculateEllipseHalfChord = (radius, offset, otherRadius) =>
	radius * Math.sqrt(Math.max(0, 1 - (offset / otherRadius) ** 2));
