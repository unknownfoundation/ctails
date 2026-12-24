// The sun: its disc, the small cloud that crosses it on a miss, and one ray every --ray-turn.
// The rays fold behind the disc and open and turn on a right answer.

import siteTokens from "../../../styles/tokens.mjs";

const tokens = siteTokens.items[0].tokens;

const centre = parseFloat(
	tokens.find(({ name }) => name === "--sun-centre").$value,
);

const rayEvery = parseFloat(
	tokens.find(({ name }) => name === "--ray-turn").$value,
);

const DEGREES_HALF_TURN = 180;

const rayCount = (DEGREES_HALF_TURN * 2) / rayEvery;

const RAY_HALF_WIDTH = 8;

const RAY_TIP = 150;

const RAY_FOOT = 84;

const DECIMALS = 1;

const calculateRadians = (degrees) => (degrees * Math.PI) / DEGREES_HALF_TURN;

const formatPoint = (radius, angle) =>
	`${(centre + radius * Math.cos(angle)).toFixed(DECIMALS)} ${(centre + radius * Math.sin(angle)).toFixed(DECIMALS)}`;

const renderRays = () =>
	Array.from({ length: rayCount }, (_ray, index) => {
		const rayAngle = calculateRadians(index * rayEvery),
			halfWidth = calculateRadians(RAY_HALF_WIDTH);
		return `M${formatPoint(RAY_TIP, rayAngle)}L${formatPoint(RAY_FOOT, rayAngle + halfWidth)}L${formatPoint(RAY_FOOT, rayAngle - halfWidth)}Z`;
	}).join("");

const rays = renderRays();

const renderSun = (renderDrawing) => {
	return renderDrawing("sun", { rays });
};

export { renderSun };
