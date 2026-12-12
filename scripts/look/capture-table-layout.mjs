// Capture a registered Forest table twice at each requested size, with its layout guides on the second frame.
import { openSourceFiles } from "../repository/source-files.mjs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import {
	loadPage,
	positive,
	reviewOutputPath,
	withPage,
	writeOutput,
} from "./page.mjs";

const read = (file) =>
	JSON.parse(openSourceFiles().read("src/cloudforest/" + file, "utf8"));

export function captureJobs(values) {
	if (!values.state?.length || !values.size?.length)
		throw new Error("Supply --state and --size");
	const registered = read("pages.json").states.filter(
		(row) => row.page === "cloudforest/index.html",
	);
	const jobs = [];
	for (const query of values.state) {
		const params = new URLSearchParams(query);
		if (!params.has("state") || !registered.some((row) => row.state === query))
			throw new Error("Unknown table state " + query);
		for (const size of values.size) {
			const match = /^(\d+)x(\d+)$/.exec(size);
			if (!match) throw new Error("Invalid size " + size);
			const width = positive(match[1], "width"),
				height = positive(match[2], "height");
			const name = query.slice(1).replaceAll(/[=&]/g, "-") + "-" + size;
			if (jobs.some((job) => job.name === name))
				throw new Error("Repeated capture " + name);
			jobs.push({ name, query, width, height });
		}
	}
	return jobs;
}

export function drawGuides({ bark, stumpInset: inset }, document) {
	const table = document.getElementById("table");
	const box = table.getBoundingClientRect();
	const ns = "http://www.w3.org/2000/svg";
	const svg = document.createElementNS(ns, "svg");
	svg.setAttribute("width", box.width);
	svg.setAttribute("height", box.height);
	Object.assign(svg.style, {
		position: "absolute",
		left: "0",
		top: "0",
		pointerEvents: "none",
		zIndex: "50",
	});
	const shape = (name, attrs) => {
		const el = document.createElementNS(ns, name);
		for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
		svg.append(el);
	};
	shape("ellipse", {
		cx: box.width * bark.centreX,
		cy: box.height * bark.centreY,
		rx: box.width * bark.radiusX - inset,
		ry: box.height * bark.radiusY - inset,
		fill: "none",
		stroke: "#ff3b3b",
		"stroke-width": 2,
		"stroke-dasharray": "8 6",
	});
	shape("line", {
		x1: box.width * bark.centreX,
		y1: 0,
		x2: box.width * bark.centreX,
		y2: box.height,
		stroke: "#ff3b3b",
		"stroke-width": 1,
	});
	shape("line", {
		x1: 0,
		y1: box.height * bark.centreY,
		x2: box.width,
		y2: box.height * bark.centreY,
		stroke: "#ff3b3b",
		"stroke-width": 1,
	});
	const rect = (el, colour) => {
		if (!el || el.hidden) return;
		const r = el.getBoundingClientRect();
		if (!r.width) return;
		shape("rect", {
			x: r.left - box.left,
			y: r.top - box.top,
			width: r.width,
			height: r.height,
			fill: "none",
			stroke: colour,
			"stroke-width": 2,
		});
	};
	for (const seat of document.querySelectorAll(".seat:not([hidden])")) {
		rect(seat.querySelector(".plate"), "#00e5ff");
		rect(seat.querySelector(".plate-bar:not([hidden])"), "#00e5ff");
		const cards = [...seat.querySelectorAll(".hand li .card, .hand .card")]
			.map((c) => c.getBoundingClientRect())
			.filter((r) => r.width);
		if (cards.length) {
			const left = Math.min(...cards.map((r) => r.left)),
				top = Math.min(...cards.map((r) => r.top));
			const right = Math.max(...cards.map((r) => r.right)),
				bottom = Math.max(...cards.map((r) => r.bottom));
			shape("rect", {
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
	rect(document.querySelector(".flash-board"), "#b26bff");
	table.append(svg);
}

async function capture(args) {
	const { values } = parseArgs({
		args,
		options: {
			out: { type: "string" },
			base: { type: "string" },
			port: { type: "string" },
			state: { type: "string", multiple: true },
			size: { type: "string", multiple: true },
		},
	});
	const jobs = captureJobs(values);
	const out = reviewOutputPath(values.out);
	const address = new URL("cloudforest/index.html", values.base);
	const { firstGame } = read("config/site.json");
	const {
		bark,
		ring: { inset: stumpInset },
	} = read("config/table-layout.json");
	const overlay =
		"(" +
		drawGuides +
		")(" +
		JSON.stringify({ bark, stumpInset }) +
		",document)";
	await withPage(values.port, async (page) => {
		for (const job of jobs) {
			address.search = job.query;
			await loadPage(page, address.href, job);
			await page.settle({ holdLoops: true });
			const game = address.searchParams.get("game") ?? firstGame;
			const showing = await page.js(
				"document.querySelector('#table')?.checkVisibility() && document.querySelector('#table').dataset.engine",
			);
			if (showing !== game)
				throw new Error(job.query + " did not open the " + game + " table");
			writeOutput(join(out, job.name + ".png"), await page.frame());
			await page.js(overlay);
			writeOutput(join(out, job.name + "-guides.png"), await page.frame());
			if (page.errors().length)
				throw new Error(job.query + ": " + page.errors().join(", "));
		}
	});
	console.log(
		"table layout: " +
			jobs.length +
			" tables, " +
			jobs.length * 2 +
			" frames written",
	);
}

if (
	process.argv[1] &&
	pathToFileURL(process.argv[1]).href === import.meta.url
) {
	try {
		await capture(process.argv.slice(2));
	} catch (error) {
		console.error(error.message);
		process.exitCode = 1;
	}
}
