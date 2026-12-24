import {
	copyFileSync,
	existsSync,
	mkdirSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT } from "../../../../../scripts/shared/testing/roots.mjs";
import { writeSourceFiles } from "../../../../../scripts/shared/testing/fixtures/check-tree.mjs";

export const PLANTED_SITE = "site";

export const state = {
	page: `${PLANTED_SITE}/page.html`,
	state: "?open",
	plays: "slide",
};

export const scene = { ...state, name: "play", steps: [{ press: "button" }] };

// Copy a review runner (the entry point of the frame or the motion comparison) and what it reads into a planted site.
export const plant = (dir, runnerFile) => {
	const copy = (path) => {
		mkdirSync(dirname(join(dir, path)), { recursive: true });
		copyFileSync(join(ROOT, path), join(dir, path));
	};
	copy(runnerFile);
	copy("tests/browser/shared/support/frames/sunset-arrival-settle.mjs");
	copy("tests/browser/shared/support/frames/read-frame-layout.mjs");
	if (basename(dirname(runnerFile)) === "frames") {
		copy("tests/browser/shared/support/frames/compare-frames.mjs");
		copy("tests/browser/shared/support/frames/balloon-arrival-settle.mjs");
		copy("src/cloudballoon/features/quiz/config/quiz-rules.mjs");
		copy("tests/browser/shared/support/frames/frame-build-mode.mjs");
		copy("scripts/shared/delivery/read-distribution-inventory.mjs");
		copy("tests/browser/shared/support/addresses/registered.mjs");
		copy("tests/browser/shared/support/frames/forest-notice-settle.mjs");
		copy("tests/browser/shared/support/frames/states.mjs");
	}
	copy("scripts/shared/testing/roots.mjs");
	copy("scripts/shared/build-comparison/build-reference.mjs");
	copy("scripts/shared/repository/product-discovery.mjs");
	writeSourceFiles(dir);
	copy("tests/browser/shared/support/selection.mjs");
	copy("tests/browser/shared/support/addresses/plan.mjs");
	if (
		!existsSync(join(dir, "tests/browser/shared/support/browser-session.mjs"))
	) {
		for (const path of [
			"scripts/shared/testing/pixels.mjs",
			"scripts/report/review-page/review-index.mjs",
			"scripts/report/review-page/settings.mjs",
		]) {
			mkdirSync(dirname(join(dir, path)), { recursive: true });
			symlinkSync(join(ROOT, path), join(dir, path));
		}
		copy("tests/browser/shared/support/comparison-options.mjs");
		copy("tests/browser/shared/support/scene-list.mjs");
		copy("tests/browser/shared/support/score.mjs");
		copy("tests/browser/shared/support/browser-animations.mjs");
		copy("tests/browser/shared/support/viewports.mjs");
		symlinkSync(
			fileURLToPath(new URL("./review-browser.mjs", import.meta.url)),
			join(dir, "tests/browser/shared/support/browser-session.mjs"),
		);
	}
	for (const root of ["design", "dist"]) {
		const page = join(dir, root, state.page);
		mkdirSync(dirname(page), { recursive: true });
		writeFileSync(page, "<p>Planted page</p>");
	}
	mkdirSync(join(dir, "src", PLANTED_SITE), { recursive: true });
	writeFileSync(
		join(dir, "src", PLANTED_SITE, "page-registry.json"),
		JSON.stringify({ states: [state], pages: { [state.page]: {} } }),
	);
};
