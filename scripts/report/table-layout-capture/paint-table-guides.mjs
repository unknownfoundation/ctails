// Match declared table states and paint the capture guides to the same table bounds.
import { requirePositiveInteger } from "../../shared/browser-preview/load-preview-page.mjs";

const VIEWPORT_DIMENSIONS = /^(\d+)x(\d+)$/;

export const readJobs = (values, registeredStates) => {
	if (!(values.state?.length && values.size?.length))
		throw new Error("Supply --state and --size");

	const jobs = [];

	for (const query of values.state) {
		const params = new URLSearchParams(query);
		if (
			!(
				params.has("state") &&
				registeredStates.some((row) => row.state === query)
			)
		)
			throw new Error("Unknown table state " + query);
		for (const size of values.size) {
			const match = VIEWPORT_DIMENSIONS.exec(size);
			if (!match) throw new Error("Invalid size " + size);
			const width = requirePositiveInteger(match[1], "width"),
				height = requirePositiveInteger(match[2], "height");
			const name = query.slice(1).replaceAll(/[=&]/g, "-") + "-" + size;
			if (jobs.some((job) => job.name === name))
				throw new Error("Repeated capture " + name);
			jobs.push({ name, query, width, height });
		}
	}

	return jobs;
};

export const paintGuides = ({ bark, stumpInset: inset }, document) => {
	const table = document.getElementById("table");
	const box = table.getBoundingClientRect();
	const namespace = "http://www.w3.org/2000/svg";
	const svg = document.createElementNS(namespace, "svg");

	svg.setAttribute("width", box.width);
	svg.setAttribute("height", box.height);
	Object.assign(svg.style, {
		position: "absolute",
		left: "0",
		top: "0",
		pointerEvents: "none",
		zIndex: "50",
	});

	const buildSvgShape = (name, attributes) => {
		const element = document.createElementNS(namespace, name);

		for (const [attribute, value] of Object.entries(attributes))
			element.setAttribute(attribute, value);
		svg.append(element);
	};

	buildSvgShape("ellipse", {
		cx: box.width * bark.centreX,
		cy: box.height * bark.centreY,
		rx: box.width * bark.radiusX - inset,
		ry: box.height * bark.radiusY - inset,
		fill: "none",
		stroke: "#ff3b3b",
		"stroke-width": 2,
		"stroke-dasharray": "8 6",
	});
	buildSvgShape("line", {
		x1: box.width * bark.centreX,
		y1: 0,
		x2: box.width * bark.centreX,
		y2: box.height,
		stroke: "#ff3b3b",
		"stroke-width": 1,
	});
	buildSvgShape("line", {
		x1: 0,
		y1: box.height * bark.centreY,
		x2: box.width,
		y2: box.height * bark.centreY,
		stroke: "#ff3b3b",
		"stroke-width": 1,
	});

	const paintOutline = (element, colour) => {
		if (!element || element.hidden) return;

		const rectangle = element.getBoundingClientRect();

		if (!rectangle.width) return;
		buildSvgShape("rect", {
			x: rectangle.left - box.left,
			y: rectangle.top - box.top,
			width: rectangle.width,
			height: rectangle.height,
			fill: "none",
			stroke: colour,
			"stroke-width": 2,
		});
	};

	for (const seat of document.querySelectorAll(".seat:not([hidden])")) {
		paintOutline(seat.querySelector(".plate"), "#00e5ff");
		paintOutline(seat.querySelector(".plate-bar:not([hidden])"), "#00e5ff");
		const cards = [...seat.querySelectorAll(".hand li .card, .hand .card")]
			.map((card) => card.getBoundingClientRect())
			.filter((rectangle) => rectangle.width);
		if (cards.length) {
			const left = Math.min(...cards.map((rectangle) => rectangle.left)),
				top = Math.min(...cards.map((rectangle) => rectangle.top));
			const right = Math.max(...cards.map((rectangle) => rectangle.right)),
				bottom = Math.max(...cards.map((rectangle) => rectangle.bottom));
			buildSvgShape("rect", {
				x: left - box.left,
				y: top - box.top,
				width: right - left,
				height: bottom - top,
				fill: "none",
				stroke: "#ffe600",
				"stroke-width": 2,
			});
		}
	}
	paintOutline(document.querySelector(".flash-board"), "#b26bff");
	table.append(svg);
};
