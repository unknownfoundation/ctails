// Compare the declared sample of prepared ordinary and review builds under paired browser profiles.
import { PAGE_RESOURCES } from "../../../../../scripts/shared/delivery/page-resources.mjs";
import { FAMILY_ASSET_PATHS } from "../../../../../scripts/shared/config/asset-paths.mjs";
import {
	existsSync,
	mkdirSync,
	readFileSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { parseArgs } from "node:util";
import { listProductsByName } from "../../../../../src/shared/build/places.mjs";
import { browser } from "../../../../../scripts/shared/browser-preview/chrome-devtools-session.mjs";
import { declareSample } from "./declared-sample.mjs";
import {
	compareFramePairs,
	compareReplays,
	frameReceipt,
	FRAME_EXITS,
} from "./frame-comparison.mjs";
import { readMediaCensus } from "./media-boundaries.mjs";
import { captureProfile, pairFramePaths } from "./profile-capture.mjs";
import { referenceBuildRoot } from "../../../../../scripts/shared/testing/build-reference.mjs";

const checkHasReceipts = ({ values, invalidPreparation }) => {
	const hasReceipts =
		values.receipt &&
		(values.first ||
			(values.candidate &&
				statSync(values.candidate, {
					throwIfNoEntry: false,
				})?.isDirectory()));
	if (!hasReceipts) throw invalidPreparation();
};

const prepareCaptured = ({ values, stepState }) => {
	const captured = [values.first, values.second].map((path) =>
		JSON.parse(readFileSync(path, "utf8")),
	);
	const result = compareReplays(stepState.frames, ...captured);
	result.compared = result.frames.filter(
		(row) => row.verdict !== "incomplete",
	).length;
	save(values.receipt, result);
	process.stdout.write(
		`${
			result.compared +
			"/" +
			stepState.frames.length +
			" replay frames compared, " +
			result.status
		}\n`,
	);
	return { result };
};

const prepareMissingPrepareFramePathsPathForRowsValues = ({
	pathFor,
	rows,
	values,
	admission,
	liveStepState,
}) => {
	const { missing } = prepareFrameFramesTrySideBase({
		pathFor,
		rows,
		values,
		admission,
		stepState: Object.defineProperties(
			{},
			{
				frames: {
					get: () => {
						return liveStepState.frames;
					},
					enumerable: true,
					configurable: true,
				},
			},
		),
	});
	return { missing };
};

const checkFrameGroupStepStateStartupFailureBreak = async ({
	group,
	stepState,
	pathFor,
	keepDifference,
	values,
	rows,
	liveStepState,
}) => {
	for (const frame of group) {
		if (stepState.startupFailure) break;
		const [row] = await compareFramePairs([frame], {
			pathFor,
			capture: (url, profile) =>
				captureProfile(liveStepState.tab, url, profile),
			keepDifference,
			fingerprint: values.fingerprint,
		});
		rows.push(row);
		if (row.verdict !== "equal")
			process.stdout.write(
				`${
					frame.id +
					" " +
					row.verdict +
					" " +
					(row.reason ?? `${row.changed.join(",")} ${row.pixels}`)
				}\n`,
			);
	}
};

const prepareFrameFramesTrySideBase = ({
	pathFor,
	rows,
	values,
	admission,
	stepState,
}) => {
	for (const frame of stepState.frames) {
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
	process.stdout.write(
		`${
			rows.length +
			" paths paired, " +
			missing +
			" missing; no browser captures"
		}\n`,
	);
	return { missing };
};

const prepareVisitShard = async ({
	shards,
	port,
	pathFor,
	keepDifference,
	values,
	rows,
	admission,
	stepState,
}) => {
	const visitShard = async (index) => {
		const selected = stepState.frames.filter((_, i) => i % shards === index);
		for (const scrollbar of ["hidden", "classic"]) {
			const group = selected.filter((frame) => frame.scrollbar === scrollbar);
			if (!group.length || stepState.startupFailure) continue;
			const browserSession = { tab: undefined };
			try {
				browserSession.tab = await browser(port + index, {
					settled: true,
					steady: true,
					fixedClock: true,
					softwareRaster: true,
					hideScrollbars: scrollbar === "hidden",
				});
			} catch (error) {
				stepState.startupFailure = error.message;
				process.stderr.write(`Browser startup failed: ${error.message}\n`);
				return;
			}
			try {
				await checkFrameGroupStepStateStartupFailureBreak({
					group,
					stepState,
					pathFor,
					keepDifference,
					values,
					rows,
					liveStepState: browserSession,
				});
			} finally {
				await browserSession.tab.close();
			}
		}
	};
	const workers = await Promise.allSettled(
		Array.from({ length: Math.min(shards, stepState.frames.length) }, (_, i) =>
			visitShard(i),
		),
	);
	const faults = workers
		.filter((settledResult) => settledResult.status === "rejected")
		.map((settledResult) => String(settledResult.reason));
	const result = frameReceipt(stepState.frames, rows);
	if (faults.length) {
		result.status = "incomplete";
		result.exit = 2;
	}
	const compared = rows.filter((row) => row.verdict !== "incomplete").length;
	save(values.receipt, {
		...admission,
		...result,
		compared,
		startupFailure: stepState.startupFailure,
		faults,
	});
	process.stdout.write(
		`${
			compared +
			"/" +
			stepState.frames.length +
			" frames compared, " +
			rows.filter((row) => row.verdict === "different").length +
			" different, " +
			(stepState.frames.length - compared) +
			" incomplete"
		}\n`,
	);
	return { result };
};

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
const save = (file, value) => {
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
};
const readCensus = (file) => {
	const rows = JSON.parse(readFileSync(file, "utf8"));
	if (
		!(
			Array.isArray(rows) &&
			listProductsByName().every((site) =>
				rows.some((row) => row.site === site),
			)
		)
	)
		throw Error("missing media census population");
	for (const row of rows) {
		if (
			!(
				listProductsByName().includes(row.site) &&
				row.file &&
				row.query &&
				(row.feature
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
		)
			throw Error("invalid media census row");
	}
	return rows;
};
const validateProfileOptions = (values) => {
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
			throw Error(`${key} must be an absolute path`);
	}
	if (Boolean(values.first) !== Boolean(values.second))
		throw Error("a replay requires both captured sets");
	const invalidPreparation = () =>
		Error(
			"supply a prepared base and, for comparison, candidate or captured sets and receipt",
		);
	const hasBase =
		values.base &&
		statSync(values.base, { throwIfNoEntry: false })?.isDirectory();
	if (!hasBase) throw invalidPreparation();
	if (!values.list) {
		checkHasReceipts({ values, invalidPreparation });
	}
	const port = Number(values.port ?? DEFAULT_PORT),
		shards = Number(values.shards ?? 1);
	if (
		!(Number.isSafeInteger(port) && Number.isSafeInteger(shards)) ||
		shards < 1 ||
		shards > MAX_SHARDS ||
		port < 1 ||
		port + shards > PORT_LIMIT
	)
		throw Error("invalid port or shard count");
	const baseReview = values["base-review"] ?? values.base;
	const candidateReview = values["candidate-review"];
	if (!(values.list || values.first || candidateReview))
		throw Error(
			"supply a separate candidate review build with --candidate-review",
		);
	return { port, shards, baseReview, candidateReview };
};

const run = async () => {
	const { values } = parseArgs({ options });
	const { port, shards, baseReview, candidateReview } =
		validateProfileOptions(values);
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
		for (const frame of frames)
			process.stdout.write(`${JSON.stringify(frame)}\n`);
		if (values.receipt)
			save(values.receipt, { population, count: frames.length, frames });
		process.stdout.write(`${frames.length} declared frames\n`);
		return 0;
	}
	if (values.first) {
		const { result } = prepareCaptured({
			values,
			stepState: Object.defineProperties(
				{},
				{
					frames: {
						get: () => {
							return frames;
						},
						enumerable: true,
						configurable: true,
					},
				},
			),
		});
		return result.exit;
	}
	const pathFor = pairFramePaths({
		base: values.base,
		candidate: values.candidate,
		baseReview,
		candidateReview,
	});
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
		const { missing } = prepareMissingPrepareFramePathsPathForRowsValues({
			pathFor,
			rows,
			values,
			admission,
			liveStepState: Object.defineProperties(
				{},
				{
					frames: {
						get: () => {
							return frames;
						},
						enumerable: true,
						configurable: true,
					},
				},
			),
		});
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
				reason: `build mode mismatch in ${side}`,
			});
			return receipt.exit;
		}
	}
	const keepDifference = (frame, sides) => {
		const folder = `${values.receipt}.frames`;
		mkdirSync(folder, { recursive: true });
		for (const [name, side] of Object.entries(sides)) {
			writeFileSync(join(folder, `${frame.id}-${name}.png`), side.png);
			save(join(folder, `${frame.id}-${name}.json`), side.document);
		}
	};
	const { result } = await prepareVisitShard({
		shards,
		port,
		pathFor,
		keepDifference,
		values,
		rows,
		admission,
		stepState: Object.defineProperties(
			{},
			{
				frames: {
					get: () => {
						return frames;
					},
					enumerable: true,
					configurable: true,
				},
				startupFailure: {
					get: () => {
						return startupFailure;
					},
					set: (value) => {
						startupFailure = value;
					},
					enumerable: true,
					configurable: true,
				},
			},
		),
	});
	return result.exit;
};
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
	process.stderr.write(`profile frames: ${error.message}\n`);
	process.exitCode = FRAME_EXITS["invalid-input"];
}
