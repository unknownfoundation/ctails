import { TURN_LIGHT } from "../consts/table-markup.mjs";
import { inPixels } from "./table-layout.mjs";

function shapeLight(ellipse, { x, y, width, height }) {
	for (const [name, value] of Object.entries({
		cx: x,
		cy: y,
		rx: width / 2,
		ry: height / 2,
	}))
		ellipse.setAttribute(name, value);
}

function paintGlow(glow, { x, y, width, height }) {
	glow.style.setProperty("--lx", inPixels(x));
	glow.style.setProperty("--ly", inPixels(y));
	glow.style.setProperty("--turn-light-w", inPixels(width));
	glow.style.setProperty("--turn-light-h", inPixels(height));
}

export function paintLanternMask({ table, $ }, bounds) {
	shapeLight($(".shade-lantern", table), bounds);
}

export function paintTurnLightState({ table, $ }, dim) {
	const glow = $(TURN_LIGHT, table);
	glow.toggleAttribute("data-dim", dim);
	return glow;
}

export function paintTurnLight({ table, $ }, glow, bounds) {
	shapeLight($(".shade-hand", table), bounds);
	paintGlow(glow, bounds);
}

// Each action light appears immediately at its supplied position.
export function paintActionLights({ table, $, pageDocument }, pools) {
	const layer = $(".action-lights", table);
	const holes = $(".shade-actions", table);
	if (!layer || !holes) return;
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
		shapeLight(hole, row);
		paintGlow(glow, row);
	}
}
