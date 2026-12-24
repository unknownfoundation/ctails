// The frame and media settings distinguish the captures compared by the profile tests.
import { frame } from "./review-fixture.mjs";
import { join } from "node:path";

const SAMPLE_ADDRESS = "cloudballoon/index.html";
const CATALOGUE =
	'<article><h3><a href="?step=3&amp;game=ladder">Setup</a></h3></article><td><a href="../cloudballoon/index.html?state=review">Quiz</a></td><a href="credits.html">Foot</a>';
const REVIEW_CATALOGUE = CATALOGUE.replace(
	'href="?step',
	'href="index.html?step',
);

export const PROFILE_SAMPLE = {
	address: SAMPLE_ADDRESS,
	profile: {
		id: 7,
		address: SAMPLE_ADDRESS,
		mode: "ordinary",
		width: 768,
		height: 900,
		wait: 900,
		pointer: "touch",
		zone: "UTC",
		forced: false,
		reduced: true,
		scrollbar: "hidden",
	},
	phoneWidth: 360,
	tabletWidth: 768,
	desktopWidth: 1440,
	widthBoundary: { below: 1279, at: 1280 },
	heightBoundary: { at: 800, above: 801 },
	mediaBoundaries: [
		["width", 767, 768],
		["width", 1279, 1280],
		["height", 479, 480],
		["width", 640, 641],
		["width", 767, 768],
		["height", 12, 13],
	],
	reviewWait: 1234,
	sites: ["cloudballoon", "cloudforest", "cloudsoup", "cloudsunset"],
	reviewCatalogue: REVIEW_CATALOGUE,
	missingFrameId: 8,
	invalidInputExit: 3,
};

export const IMAGE_SAMPLE = { png: frame([0]) };

export const BROWSER_SAMPLE = {
	debugTarget: { mode: 0o700, port: 9366 },
	animationTimes: { running: 300, driftDuration: 2400, crop: 1200 },
	driftCount: 6,
	firstSeededDraw: 0.35861058719456196,
	clip: { x: 0, y: 1, width: 360, height: 1, scale: 1 },
	runningPhase: 300,
	missingAnimation: {
		error: { code: -32000, message: "Could not find animation with given id" },
	},
	mediaBeforeNavigation: -2,
	view: { width: 768, height: 900, wait: 0, touch: true },
};

export const writeProfileComparisonSample = (
	work,
	writeFixtureFile,
	stylesheet,
) => {
	for (const site of PROFILE_SAMPLE.sites) {
		const app = join(work, "src", site);
		const page = `${site}/index.html`;
		const state =
			site === "cloudforest" ? "?step=3&game=ladder" : "?state=review";
		writeFixtureFile(
			join(app, "page-registry.json"),
			JSON.stringify({
				pages: {
					[page]: {
						params: { [site === "cloudforest" ? "step" : "state"]: "" },
					},
				},
				states: [{ page, state, wait: PROFILE_SAMPLE.reviewWait }],
			}),
		);
		writeFixtureFile(
			join(work, "src/apps", site, "dist", page),
			"<h1>Review</h1>",
		);
		writeFixtureFile(join(work, "dist", page), "<h1>Ordinary</h1>");
		writeFixtureFile(
			join(work, "src/apps", site, "dist", site, "main.css"),
			stylesheet,
		);
	}
	writeFixtureFile(
		join(work, "src/apps/cloudforest/dist/cloudforest/review-cases.html"),
		REVIEW_CATALOGUE,
	);
};
