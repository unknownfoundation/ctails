// The sun: its disc, the small cloud that crosses it on a miss, and its rays, twelve flat wedges folded behind the
// disc that open once and turn a twelfth on a right answer.

// the drawing's geometry, in the sun's own 200 units: the rays round its centre, each a wedge from its tip out at
// RAY_TIP to its foot at RAY_FOOT, RAY_HALF_WIDTH to each side of its line, one every RAY_EVERY
const CENTRE = 100;
const RAYS = 12;
const RAY_HALF_WIDTH = 8;
const RAY_TIP = 150;
const RAY_FOOT = 84;
const DEGREES_HALF_TURN = 180;
const RAY_EVERY = (DEGREES_HALF_TURN * 2) / RAYS;
const DECIMALS = 1;

const calculateRadians = (degrees) => (degrees * Math.PI) / DEGREES_HALF_TURN;
const formatPoint = (radius, angle) =>
	`${(CENTRE + radius * Math.cos(angle)).toFixed(DECIMALS)} ${(CENTRE + radius * Math.sin(angle)).toFixed(DECIMALS)}`;
const renderRays = () =>
	Array.from({ length: RAYS }, (_ray, index) => {
		const rayAngle = calculateRadians(index * RAY_EVERY),
			halfWidth = calculateRadians(RAY_HALF_WIDTH);
		return `M${formatPoint(RAY_TIP, rayAngle)}L${formatPoint(RAY_FOOT, rayAngle + halfWidth)}L${formatPoint(RAY_FOOT, rayAngle - halfWidth)}Z`;
	}).join("");

let rays;
function renderSun(drawing) {
	rays ??= renderRays();
	return drawing("sun", { rays });
}

export { renderSun };
