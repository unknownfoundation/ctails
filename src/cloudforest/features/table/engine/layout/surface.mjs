// Only the surface knows how the stump's outline determines its edges.
import {
	HALF_TURN,
	convertDegreesToRadians,
	calculateEllipseHalfChord,
} from "./table-geometry.mjs";

export function buildTableSurface(config, box) {
	const bark = {
		x: box.width * config.surface.centreX,
		y: box.height * config.surface.centreY,
		radiusX: box.width * config.surface.radiusX,
		radiusY: box.height * config.surface.radiusY,
	};
	const ring = {
		...bark,
		radiusX: bark.radiusX - config.seats.ring.inset,
		radiusY: bark.radiusY - config.seats.ring.inset,
	};
	return { bark, ring };
}

export function calculateSurfaceHalfWidth(surface, distanceDown) {
	return calculateEllipseHalfChord(
		surface.radiusX,
		distanceDown,
		surface.radiusY,
	);
}

export function calculateSurfaceHalfHeight(surface, distanceAcross) {
	return calculateEllipseHalfChord(
		surface.radiusY,
		distanceAcross,
		surface.radiusX,
	);
}

export function calculateSurfacePoint(bark, { x, y }) {
	return [(x - bark.x) / bark.radiusX, (y - bark.y) / bark.radiusY];
}

export function calculateSurfaceDistanceSquared(bark, point) {
	const [horizontal, vertical] = calculateSurfacePoint(bark, point);
	return horizontal ** 2 + vertical ** 2;
}

export function calculateSurfaceAnchor(ring, share, place) {
	const angle = convertDegreesToRadians(place.angle),
		turn = convertDegreesToRadians(place.rotate ?? 0);
	const x = Math.sin(angle) + ((place.dx ?? 0) * share) / ring.radiusX;
	const y = -Math.cos(angle) + ((place.dy ?? 0) * share) / ring.radiusY;
	const radius = Math.hypot(x, y);
	return {
		x:
			ring.x +
			(ring.radiusX * (x * Math.cos(turn) - y * Math.sin(turn))) / radius,
		y:
			ring.y +
			(ring.radiusY * (x * Math.sin(turn) + y * Math.cos(turn))) / radius,
	};
}

export function calculateSurfaceAngle(ring, anchor) {
	return (
		((Math.atan2(
			(anchor.x - ring.x) / ring.radiusX,
			(ring.y - anchor.y) / ring.radiusY,
		) *
			HALF_TURN) /
			Math.PI +
			2 * HALF_TURN) %
		(2 * HALF_TURN)
	);
}

export function calculateCardinalSurfaceAnchor(ring, at, hasSidePlate) {
	return hasSidePlate
		? { x: ring.x + (at === "left" ? -1 : 1) * ring.radiusX, y: ring.y }
		: { x: ring.x, y: ring.y + (at === "top" ? -1 : 1) * ring.radiusY };
}
