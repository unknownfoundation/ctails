import assert from "node:assert/strict";
import { PAGE_RESOURCES } from "../../../../scripts/shared/delivery/page-resources.mjs";
import { reviewIndex } from "../../../../scripts/report/review-page/review-index.mjs";
import { FAMILY_ASSET_PATHS } from "../../../../scripts/shared/config/asset-paths.mjs";
import { REPORT_FOLDERS } from "../../../../scripts/shared/config/report-folders.mjs";
import { ROOT } from "../../../../scripts/shared/testing/roots.mjs";
import { listProductsByName } from "../../../../src/shared/build/places.mjs";
import { join } from "node:path";
import { test, usingBrowser } from "./register-case.mjs";
import { PHONE_TAG_BELOW } from "./viewports.mjs";
import { browser } from "./browser-session.mjs";
import { declareSample } from "./frames/declared-sample.mjs";
import { compareFramePairs } from "./frames/frame-comparison.mjs";
import { readMediaCensus } from "./frames/media-boundaries.mjs";
import { captureProfile, pairFramePaths } from "./frames/profile-capture.mjs";

let plans;

const PROFILE_PORT = 9350;

export const registerProfileComparisons = (site) => {
	const reference = process.env.REFERENCE;
	const candidate = process.env.CANDIDATE;
	const referenceReview = process.env.REFERENCE_REVIEW;
	const candidateReview = process.env.CANDIDATE_REVIEW;
	if (!(reference && candidate && referenceReview && candidateReview)) {
		test("prepared review builds supply the frame profile catalogue", () => {
			assert.fail(
				"Set REFERENCE, CANDIDATE, REFERENCE_REVIEW and CANDIDATE_REVIEW to the prepared builds",
			);
		});
		return;
	}
	const sampleRoot = referenceReview;
	const pathFor = pairFramePaths({
		base: reference,
		candidate,
		baseReview: referenceReview,
		candidateReview,
	});
	plans ??= declareSample(
		sampleRoot,
		readMediaCensus(sampleRoot, listProductsByName(), {
			resources: PAGE_RESOURCES,
			assets: FAMILY_ASSET_PATHS,
		}),
	);
	for (const profile of plans.filter(({ address }) =>
		address.startsWith(`${site}/`),
	)) {
		const device = profile.width < PHONE_TAG_BELOW ? "@phone" : "@desktop";
		test(
			`profile ${profile.id} ${profile.address} ${profile.width}x${profile.height} ${device}`,
			usingBrowser(async ({ attach }) => {
				const tab = await browser(PROFILE_PORT, {
					settled: true,
					steady: true,
					fixedClock: true,
					timezoneId: profile.zone,
					softwareRaster: true,
					hideScrollbars: profile.scrollbar === "hidden",
				});
				try {
					const index = reviewIndex(
						join(ROOT, REPORT_FOLDERS.frames, "browser", site, "profiles"),
						"profiles",
					);
					const [row] = await compareFramePairs([profile], {
						pathFor,
						capture: (url, frame) => captureProfile(tab, url, frame),
						fingerprint: true,
						keepDifference: (frame, sides) =>
							index.keep(
								{
									site,
									state: frame.address,
									width: frame.width,
									step: `profile ${frame.id}`,
								},
								sides.base.png,
								sides.candidate.png,
							),
					});
					await attach("profile observation", {
						body: JSON.stringify(row),
						contentType: "application/json",
					});
					assert.equal(
						row.verdict,
						"equal",
						row.reason ?? JSON.stringify(row.changed),
					);
				} finally {
					await tab.close();
				}
			}),
		);
	}
};
