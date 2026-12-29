// The frame and media settings distinguish the captures compared by the profile tests.
import { frame } from "./review-fixture.mjs";
import { join } from "node:path";

const SAMPLE_ADDRESS = "cloudballoon/index.html";

const CATALOGUE =
	'<article><h3><a href="?screen=setup&amp;step=game&amp;game=ladder">Setup</a></h3></article><td><a href="../cloudballoon/index.html?screen=report">Quiz</a></td><a href="credits.html">Foot</a>';

const REVIEW_CATALOGUE = CATALOGUE.replace(
	'href="?screen',
	'href="index.html?screen',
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

export const writeProfileComparisonSample = (
	work,
	writeFixtureFile,
	stylesheet,
) => {
	for (const site of PROFILE_SAMPLE.sites) {
		const app = join(work, "src", site);
		const page = `${site}/index.html`;
		const state =
			site === "cloudforest"
				? "?screen=setup&step=game&game=ladder"
				: "?screen=report";
		writeFixtureFile(
			join(app, "page-registry.json"),
			JSON.stringify({
				pages: {
					[page]: {
						params: {
							screen: "",
							...(site === "cloudforest" ? { step: "", game: "" } : {}),
						},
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
