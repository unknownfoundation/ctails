import {
	copyFileSync,
	existsSync,
	mkdirSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT } from "../../scripts/shared/testing/roots.mjs";
import { writeSourceFiles } from "../../scripts/shared/testing/fixtures/check-tree.mjs";

export const state = { page: "site/page.html", state: "?open", plays: "slide" };
export const scene = { ...state, name: "play", steps: [{ press: "button" }] };
export const plant = (dir, runner) => {
	const copy = (path) => {
		mkdirSync(dirname(join(dir, path)), { recursive: true });
		copyFileSync(join(ROOT, path), join(dir, path));
	};
	copy("tests/e2e/" + runner + "/run.mjs");
	if (runner === "frames") {
		copy("tests/browser/shared/frames/same.mjs");
		copy("tests/browser/cloudsunset/frames/settle.mjs");
		copy("tests/browser/shared/frames/states.mjs");
	} else copy("tests/browser/shared/" + runner + "/run.mjs");
	copy("scripts/shared/testing/roots.mjs");
	copy("scripts/shared/testing/build-reference.mjs");
	copy("scripts/shared/repository/product-discovery.mjs");
	writeSourceFiles(dir);
	copy("tests/browser/shared/selection.mjs");
	copy("tests/browser/shared/addresses/plan.mjs");
	if (!existsSync(join(dir, "tests/e2e/lib/browser.mjs"))) {
		for (const path of [
			"scripts/shared/testing/pixels.mjs",
			"scripts/report/review-page/review-index.mjs",
			"scripts/report/review-page/settings.mjs",
		]) {
			mkdirSync(dirname(join(dir, path)), { recursive: true });
			symlinkSync(join(ROOT, path), join(dir, path));
		}
		copy("tests/browser/shared/browser-session.mjs");
		copy("tests/browser/shared/comparison-options.mjs");
		copy("tests/browser/shared/scene-list.mjs");
		copy("tests/browser/shared/score.mjs");
		copy("tests/browser/shared/animation-ids.mjs");
		copy("tests/browser/shared/viewports.mjs");
		mkdirSync(join(dir, "tests/e2e/lib"), { recursive: true });
		symlinkSync(
			fileURLToPath(new URL("./review-browser.mjs", import.meta.url)),
			join(dir, "tests/e2e/lib/browser.mjs"),
		);
	}
	for (const root of ["design", "dist"]) {
		const page = join(dir, root, state.page);
		mkdirSync(dirname(page), { recursive: true });
		writeFileSync(page, "<p>Planted page</p>");
	}
	mkdirSync(join(dir, "src/site"), { recursive: true });
	writeFileSync(
		join(dir, "src/site/page-registry.json"),
		JSON.stringify({ states: [state], pages: { [state.page]: {} } }),
	);
	if (runner === "presses") {
		copy("tests/browser/shared/presses/press-captures.mjs");
		mkdirSync(join(dir, "tests/browser/site/presses"), { recursive: true });
		writeFileSync(
			join(dir, "tests/browser/site/presses/scenes.json"),
			JSON.stringify([scene]),
		);
	}
};
