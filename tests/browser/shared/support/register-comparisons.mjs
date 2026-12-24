// Comparisons against a prepared reference build: the frame of a key state and the scenes of the motion kind.
import assert from "node:assert/strict";
import { join } from "node:path";
import { REPORT_FOLDERS } from "../../../../scripts/shared/config/report-folders.mjs";
import {
	ROOT,
	knownAs,
	registry,
	roots,
} from "../../../../scripts/shared/testing/roots.mjs";
import { compareFrames } from "./frames/compare-frames.mjs";
import { compareMotion } from "./motion/run.mjs";
import { test, usingBrowser } from "./register-case.mjs";
import { readSceneList } from "./scene-list.mjs";

const deviceTag = (width) => (width === "360" ? "@phone" : "@desktop");

const FRAME_PORT = "9250";

export const hasPreparedReference = () =>
	Boolean(process.env.REFERENCE_REVIEW ?? process.env.REFERENCE);

// One failing case names the missing builds once, instead of one failure for every state.
export const requirePreparedReference = (register, scope) => {
	register(`prepared review builds supply the ${scope} frames`, () => {
		assert.fail(
			"Set REFERENCE_REVIEW to the prepared reference for registered states and scenes",
		);
	});
};

const prepareComparison = (site, width, suite) => {
	const reference = process.env.REFERENCE_REVIEW ?? process.env.REFERENCE;
	const candidate = process.env.CANDIDATE_REVIEW;
	assert.ok(
		reference,
		"Set REFERENCE_REVIEW to the prepared reference for registered states and scenes",
	);
	return [
		site,
		`--against=${reference}`,
		...(candidate ? [`--root=${candidate}`] : []),
		`--views=${width}`,
		`--out=${join(ROOT, REPORT_FOLDERS.frames, "browser", site, suite, width)}`,
	];
};

export const compareKeyStateFrame = async (site, state, width) => {
	const args = prepareComparison(site, width, "frames");
	const { a, b, known, done } = roots(site, args);
	try {
		const names = Buffer.from(JSON.stringify(known)).toString("base64");
		const exit = await compareFrames(
			[
				FRAME_PORT,
				a.path(""),
				b.path(""),
				"-",
				`--site=${site}`,
				`--a-knows=${names}`,
				...args.filter(
					(arg) => arg.startsWith("--views=") || arg.startsWith("--out="),
				),
			],
			[state],
		);
		assert.equal(exit, 0, `comparison exited ${exit} for ${knownAs(state)}`);
	} finally {
		done();
	}
};

// The motion scenes of a site (tests/browser/<site>/motion/scenes.json), each held at its start and end moments at both widths.
export const registerMotionComparisons = (site) => {
	const arrivals = registry(site, ROOT)
		.states.filter((state) => state.plays)
		.map((state) => ({
			...state,
			name: state.page + (state.state || " (plain)"),
		}));
	for (const entry of [...arrivals, ...readSceneList(site, "motion")]) {
		for (const width of ["360", "1440"]) {
			test(
				`motion ${entry.name} at ${width} ${deviceTag(width)}`,
				usingBrowser(async () => {
					const exit = await compareMotion(
						prepareComparison(site, width, "motion"),
						[entry],
					);
					assert.equal(
						exit,
						0,
						`motion comparison exited ${exit} for ${entry.name}`,
					);
				}),
			);
		}
	}
};
