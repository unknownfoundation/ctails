import {
	ACTION_LIGHTS_CLASS,
	SHADE_ACTIONS_CLASS,
	SHADE_HAND_CLASS,
	SHADE_LANTERN_CLASS,
	TURN_LIGHT,
} from "../consts/table-markup.mjs";
import { paintLayoutLengths } from "./table-layout.mjs";

const paintLightShape = (ellipse, { x, y, width, height }) => {
	for (const [name, value] of Object.entries({
		cx: x,
		cy: y,
		rx: width / 2,
		ry: height / 2,
	}))
		ellipse.setAttribute(name, value);
};

const paintGlow = (glow, { x, y, width, height }) => {
	paintLayoutLengths(glow, {
		"turn-light-x": x,
		"turn-light-y": y,
		"turn-light-width": width,
		"turn-light-height": height,
	});
};

export const paintLanternMask = ({ table, findElement }, bounds) => {
	paintLightShape(findElement(`.${SHADE_LANTERN_CLASS}`, table), bounds);
};

export const paintTurnLightState = ({ table, findElement }, dim) => {
	const glow = findElement(TURN_LIGHT, table);
	glow.toggleAttribute("data-dim", dim);
	return glow;
};

export const paintTurnLight = ({ table, findElement }, glow, bounds) => {
	paintLightShape(findElement(`.${SHADE_HAND_CLASS}`, table), bounds);
	paintGlow(glow, bounds);
};

// Each action light appears immediately at its supplied position.
export const paintActionLights = (
	{ table, findElement, pageDocument },
	pools,
) => {
	const layer = findElement(`.${ACTION_LIGHTS_CLASS}`, table);
	const holes = findElement(`.${SHADE_ACTIONS_CLASS}`, table);
	const kept = new Set(pools.map((row) => row.key));
	for (const old of [...layer.children])
		if (!kept.has(old.dataset.key)) old.remove();
	for (const old of [...holes.children])
		if (!kept.has(old.dataset.key)) old.remove();
	for (const row of pools) {
		let glow = [...layer.children].find((node) => node.dataset.key === row.key);
		let hole = [...holes.children].find((node) => node.dataset.key === row.key);
		if (!glow) {
			glow = pageDocument.createElement("div");
			glow.className = "action-light";
			glow.dataset.key = row.key;
			layer.append(glow);
		}
		if (!hole) {
			hole = pageDocument.createElementNS(
				"http://www.w3.org/2000/svg",
				"ellipse",
			);
			hole.setAttribute("class", "shade-action");
			hole.setAttribute("fill", "black");
			hole.dataset.key = row.key;
			holes.append(hole);
		}
		paintLightShape(hole, row);
		paintGlow(glow, row);
	}
};
