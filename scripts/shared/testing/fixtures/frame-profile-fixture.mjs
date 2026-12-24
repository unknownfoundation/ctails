// Frame census, fake captures and media helpers that the profile comparison tests share.
import { buildTestScratch } from "../test-scratch.mjs";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { writeProfileComparisonSample } from "./profile-comparison-sample.mjs";

export const work = buildTestScratch("profile-sample-");

export const SAMPLE_MEDIA =
	"@media (width >= 80rem) {} @media (max-height: 50rem) {} @media (forced-colors: active) {} @media (prefers-reduced-motion: reduce) {}";

export const put = (path, text) => {
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, text);
};

writeProfileComparisonSample(work, put, SAMPLE_MEDIA);
