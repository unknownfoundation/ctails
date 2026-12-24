// The box and screen class set the scale and the fixed boxes around the table.
import { buildTableSurface } from "./surface.mjs";

export const buildTableFrame = (config, input) => {
	const { box } = input;
	const share = Math.min(1, box.width / config.designWidth);
	const name = input.screenClass;
	const plate = Object.fromEntries(
		Object.entries(config.plate).map(([key, value]) => [
			key,
			config.realSizeKeys.includes(key) ? value : value * share,
		]),
	);
	const { bark, ring } = buildTableSurface(config, box);
	const { title, tools } = config.head;
	const head = {
		title: {
			x: title.left,
			y: title.top,
			width: title.width,
			height: title.height,
		},
		tools: {
			x: box.width - tools.width - tools.right,
			y: tools.top,
			width: tools.width,
			height: tools.height,
		},
	};
	const { size, ...homes } = config.critters;
	const critters = Object.fromEntries(
		Object.entries(homes).map(([homeName, at]) => [
			homeName,
			{
				x: at.left ?? box.width - at.right - size,
				y: at.top ?? box.height - at.bottom - size,
				width: size,
				height: size,
			},
		]),
	);
	const owl = critters.owl,
		line = config.critters.owl.speech;
	const speech = {
		x: owl.x - line.gap - line.width,
		y: owl.y + line.top,
		width: line.width,
		height: line.height,
	};
	return {
		box,
		bark,
		ring,
		plate,
		head,
		critters,
		speech,
		share,
		screenClass: name,
		viewClass: box.height / share < config.lowTableBelow ? "low" : "tall",
	};
};
