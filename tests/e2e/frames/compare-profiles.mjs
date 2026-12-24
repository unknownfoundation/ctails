// Compare the declared sample of prepared ordinary and review builds under paired browser profiles.
import { PAGE_RESOURCES } from "../../../scripts/shared/delivery/page-resources.mjs";
import { FAMILY_ASSET_PATHS } from "../../../scripts/shared/config/asset-paths.mjs";
import {
	existsSync,
	mkdirSync,
	readFileSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { parseArgs } from "node:util";
import { listProductsByName } from "../../../src/shared/build/places.mjs";
import { browser } from "../lib/browser.mjs";
import { declareSample } from "../../browser/shared/frames/declared-sample.mjs";
import {
	compareFramePairs,
	compareReplays,
	frameReceipt,
	FRAME_EXITS,
} from "../../browser/shared/frames/frame-comparison.mjs";
import { readMediaCensus } from "../../browser/shared/frames/media-boundaries.mjs";
import {
	captureProfile,
	pairFramePaths,
} from "../../browser/shared/frames/profile-capture.mjs";
import { referenceBuildRoot } from "../../../scripts/shared/testing/build-reference.mjs";

const DEFAULT_PORT = 9350;
const MAX_SHARDS = 8;
const PORT_LIMIT = 65536;

const options = Object.fromEntries(
	[
		"base",
		"base-review",
		"candidate",
		"candidate-review",
		"receipt",
		"census",
		"save-census",
		"ids",
		"port",
		"shards",
		"first",
		"second",
	].map((key) => [key, { type: "string" }]),
);
for (const flag of ["list", "check-paths", "fingerprint"])
	options[flag] = { type: "boolean" };
function save(file, value) {
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, JSON.stringify(value, null, 2) + "\n");
}
function readCensus(file) {
	const rows = JSON.parse(readFileSync(file, "utf8"));
	if (
		!Array.isArray(rows) ||
		!listProductsByName().every((site) => rows.some((row) => row.site === site))
	)
		throw Error("missing media census population");
	for (const row of rows) {
		if (
			!listProductsByName().includes(row.site) ||
			!row.file ||
			!row.query ||
			!(row.feature
				? [
						"forced-colors",
						"prefers-reduced-motion",
						"prefers-color-scheme",
					].includes(row.feature)
				: ["width", "height"].includes(row.axis) &&
					Number.isSafeInteger(row.below) &&
					row.below > 0 &&
					row.above === row.below + 1)
		)
			throw Error("invalid media census row");
	}
	return rows;
}
async function run() {
	const { values } = parseArgs({ options });
	for (const key of [
		"base",
		"base-review",
		"candidate",
		"candidate-review",
		"census",
		"save-census",
		"receipt",
		"first",
		"second",
	]) {
		if (values[key] !== undefined && !isAbsolute(values[key]))
			throw Error(key + " must be an absolute path");
	}
	if (Boolean(values.first) !== Boolean(values.second))
		throw Error("a replay requires both captured sets");
	if (
		!values.base ||
		!statSync(values.base, { throwIfNoEntry: false })?.isDirectory() ||
		(!values.list &&
			(!values.receipt ||
				(!values.first &&
					(!values.candidate ||
						!statSync(values.candidate, {
							throwIfNoEntry: false,
						})?.isDirectory()))))
	)
		throw Error(
			"supply a prepared base and, for comparison, candidate or captured sets and receipt",
		);
	const port = Number(values.port ?? DEFAULT_PORT),
		shards = Number(values.shards ?? 1);
	if (
		!Number.isSafeInteger(port) ||
		!Number.isSafeInteger(shards) ||
		shards < 1 ||
		shards > MAX_SHARDS ||
		port < 1 ||
		port + shards > PORT_LIMIT
	)
		throw Error("invalid port or shard count");
	const baseReview = values["base-review"] ?? values.base;
	const candidateReview = values["candidate-review"];
	if (!values.list && !values.first && !candidateReview)
		throw Error(
			"supply a separate candidate review build with --candidate-review",
		);
	const census = values.census
		? readCensus(values.census)
		: readMediaCensus(baseReview, listProductsByName(), {
				resources: PAGE_RESOURCES,
				assets: FAMILY_ASSET_PATHS,
			});
	if (values["save-census"]) save(values["save-census"], census);
	let frames = declareSample(baseReview, census);
	const population = frames.length;
	if (values.ids !== undefined) {
		const ids = new Set(values.ids.split(",").map(Number));
		frames = frames.filter((frame) => ids.has(frame.id));
		if (!frames.length || frames.length !== ids.size)
			throw Error("unknown frame IDs");
	}
	if (values.list) {
		for (const frame of frames) console.log(JSON.stringify(frame));
		if (values.receipt)
			save(values.receipt, { population, count: frames.length, frames });
		console.log(frames.length + " declared frames");
		return 0;
	}
	if (values.first) {
		const captured = [values.first, values.second].map((path) =>
			JSON.parse(readFileSync(path, "utf8")),
		);
		const result = compareReplays(frames, ...captured);
		result.compared = result.frames.filter(
			(row) => row.verdict !== "incomplete",
		).length;
		save(values.receipt, result);
		console.log(
			result.compared +
				"/" +
				frames.length +
				" replay frames compared, " +
				result.status,
		);
		return result.exit;
	}
	const pathFor = pairFramePaths(
		values.base,
		values.candidate,
		baseReview,
		candidateReview,
	);
	const rows = [];
	let startupFailure;
	const admission = {
		base: values.base,
		baseReview,
		candidate: values.candidate,
		candidateReview,
		population,
		shards,
		port,
	};
	if (values["check-paths"]) {
		for (const frame of frames) {
			try {
				for (const side of ["base", "candidate"]) pathFor(side, frame);
				rows.push({ ...frame, verdict: "paths-present" });
			} catch (error) {
				rows.push({ ...frame, verdict: "incomplete", reason: error.message });
			}
		}
		const missing = rows.filter((row) => row.verdict === "incomplete").length;
		save(values.receipt, {
			...admission,
			status: "paths-only",
			count: rows.length,
			missing,
			frames: rows,
		});
		console.log(
			rows.length +
				" paths paired, " +
				missing +
				" missing; no browser captures",
		);
		return missing ? 2 : 0;
	}
	for (const [side, review] of [
		[values.base, referenceBuildRoot(baseReview, "cloudforest")],
		[values.candidate, join(candidateReview, "dist")],
	]) {
		const ordinaryReview = join(side, "dist/cloudforest/review-cases.html");
		if (
			existsSync(ordinaryReview) ||
			!existsSync(join(review, "cloudforest/review-cases.html"))
		) {
			const receipt = frameReceipt(frames, []);
			save(values.receipt, {
				...admission,
				...receipt,
				reason: "build mode mismatch in " + side,
			});
			return receipt.exit;
		}
	}
	const keepDifference = (frame, sides) => {
		const folder = values.receipt + ".frames";
		mkdirSync(folder, { recursive: true });
		for (const [name, side] of Object.entries(sides)) {
			writeFileSync(join(folder, frame.id + "-" + name + ".png"), side.png);
			save(join(folder, frame.id + "-" + name + ".json"), side.document);
		}
	};
	async function visitShard(index) {
		const selected = frames.filter((_, i) => i % shards === index);
		for (const scrollbar of ["hidden", "classic"]) {
			const group = selected.filter((frame) => frame.scrollbar === scrollbar);
			if (!group.length || startupFailure) continue;
			let tab;
			try {
				tab = await browser(port + index, {
					settled: true,
					steady: true,
					fixedClock: true,
					softwareRaster: true,
					hideScrollbars: scrollbar === "hidden",
				});
			} catch (error) {
				startupFailure = error.message;
				console.error("Browser startup failed: " + error.message);
				return;
			}
			try {
				for (const frame of group) {
					if (startupFailure) break;
					const [row] = await compareFramePairs([frame], {
						pathFor,
						capture: (url, profile) => captureProfile(tab, url, profile),
						keepDifference,
						fingerprint: values.fingerprint,
					});
					rows.push(row);
					if (row.verdict !== "equal")
						console.log(
							frame.id +
								" " +
								row.verdict +
								" " +
								(row.reason ?? row.changed.join(",") + " " + row.pixels),
						);
				}
			} finally {
				await tab.close();
			}
		}
	}
	const workers = await Promise.allSettled(
		Array.from({ length: Math.min(shards, frames.length) }, (_, i) =>
			visitShard(i),
		),
	);
	const faults = workers
		.filter((result) => result.status === "rejected")
		.map((result) => String(result.reason));
	const result = frameReceipt(frames, rows);
	if (faults.length) {
		result.status = "incomplete";
		result.exit = 2;
	}
	const compared = rows.filter((row) => row.verdict !== "incomplete").length;
	save(values.receipt, {
		...admission,
		...result,
		compared,
		startupFailure,
		faults,
	});
	console.log(
		compared +
			"/" +
			frames.length +
			" frames compared, " +
			rows.filter((row) => row.verdict === "different").length +
			" different, " +
			(frames.length - compared) +
			" incomplete",
	);
	return result.exit;
}
try {
	process.exitCode = await run();
} catch (error) {
	const receipt = process.argv
		.slice(2)
		.find((arg) => arg.startsWith("--receipt="))
		?.slice("--receipt=".length);
	if (receipt && isAbsolute(receipt))
		save(receipt, {
			status: "invalid-input",
			exit: FRAME_EXITS["invalid-input"],
			count: 0,
			frames: [],
			reason: error.message,
		});
	console.error("profile frames: " + error.message);
	process.exitCode = FRAME_EXITS["invalid-input"];
}
