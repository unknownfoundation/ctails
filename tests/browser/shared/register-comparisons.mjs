import assert from "node:assert/strict";
import { join } from "node:path";
import { REPORT_FOLDERS } from "../../../scripts/shared/config/report-folders.mjs";
import {
	ROOT,
	knownAs,
	registry,
	roots,
	sweepOf,
	sweepSample,
} from "../../../scripts/shared/testing/roots.mjs";
import { frameStates } from "./frames/states.mjs";
import { compareFrames } from "./frames/same.mjs";
import { comparePresses } from "./presses/run.mjs";
import { compareMotion } from "./motion/run.mjs";
import { test, usingBrowser } from "./register-case.mjs";
import { readSceneList } from "./scene-list.mjs";

const deviceTag = (width) => (width === "360" ? "@phone" : "@desktop");
const prepareComparison = (site, width, suite) => {
	const reference = process.env.REFERENCE_REVIEW ?? process.env.REFERENCE;
	const candidate = process.env.CANDIDATE_REVIEW;
	assert.ok(
		reference,
		"Set REFERENCE_REVIEW to the prepared reference for registered states and scenes",
	);
	return [
		site,
		"--against=" + reference,
		...(candidate ? ["--root=" + candidate] : []),
		"--views=" + width,
		"--out=" + join(ROOT, REPORT_FOLDERS.frames, "browser", site, suite, width),
	];
};

export const registerFrameComparisons = (site) => {
	const sample =
		site === "cloudsoup" && process.env.CTALES_ALL_FRAME_STATES !== "1"
			? join(ROOT, "tests/browser/cloudsoup/frames/sample.json")
			: "";
	for (const state of frameStates(registry(site), sample)) {
		for (const width of ["360", "768", "1024", "1280", "1440"]) {
			test(
				`frame ${knownAs(state)} at ${width} ${deviceTag(width)}`,
				usingBrowser(async () => {
					const args = prepareComparison(site, width, "frames");
					const { a, b, known, done } = roots(site, args);
					try {
						const names = Buffer.from(JSON.stringify(known)).toString("base64");
						const exit = await compareFrames(
							[
								"9250",
								a.path(""),
								b.path(""),
								"-",
								`--site=${site}`,
								`--a-knows=${names}`,
								...args.filter(
									(arg) =>
										arg.startsWith("--views=") || arg.startsWith("--out="),
								),
							],
							[state],
						);
						assert.equal(
							exit,
							0,
							`comparison exited ${exit} for ${knownAs(state)}`,
						);
					} finally {
						done();
					}
				}),
			);
		}
	}
};

const pressCases = (site) => {
	const pages = registry(site);
	return [
		...readSceneList(site, "presses"),
		...sweepOf(pages, sweepSample(site)).map((page) => ({
			page,
			wait: pages.pages[page].wait,
		})),
	];
};

const motionCases = (site) => [
	...registry(site)
		.states.filter((state) => state.plays)
		.map((state) => ({
			...state,
			name: state.page + (state.state || " (plain)"),
		})),
	...readSceneList(site, "motion"),
];

export const registerPressComparisons = (site) => {
	for (const entry of pressCases(site)) {
		for (const width of ["360", "1440"]) {
			const title = entry.name
				? `${entry.name} on ${knownAs(entry)}`
				: `control sweep ${entry.page}`;
			test(
				`presses ${title} at ${width} ${deviceTag(width)}`,
				usingBrowser(async () => {
					const args = prepareComparison(site, width, "presses");
					const exit = await comparePresses([...args, "--sound"], [entry]);
					assert.equal(exit, 0, `press comparison exited ${exit} for ${title}`);
				}),
			);
		}
	}
};

export const registerMotionComparisons = (site) => {
	for (const entry of motionCases(site)) {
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
