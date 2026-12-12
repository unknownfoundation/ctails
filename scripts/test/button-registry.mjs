// Write one row per rendered text button at every registered public review address and size.
// The output folder must be Git-ignored scratch; a failed measurement counts even when its retry succeeds.
//   node scripts/test/button-registry.mjs <output folder> [--root=<site workspace>] [--origin=<review base URL>] [--plant=BT.03]
import { mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isIgnoredScratch } from "../build/places.mjs";
import { flag, ROOT } from "../../tests/lib/roots.mjs";
import { measureTextButtons } from "./button-registry/measure.mjs";
import {
	browserCall,
	openReview,
	reviewViews,
	withReviewBrowser,
	DEFAULT_ORIGIN,
} from "./button-registry/review-views.mjs";

async function collectButtonRegistry(tab, views, { origin, plant }) {
	const rows = [],
		failures = [],
		observed = [];
	for (const { site, page, state, width, height, wait } of views) {
		const view = { site, page, state, width, height };
		let failure;
		for (let attempt = 0; attempt < 2; attempt++)
			try {
				await openReview(tab, { ...view, wait }, origin);
				if (
					plant === "BT.03" &&
					site === "cloudballoon" &&
					state === "?state=end"
				) {
					await tab.js(
						"document.querySelector('.retry > span').style.paddingInlineStart = '4px'",
					);
				}
				const buttons = await tab.js(browserCall(measureTextButtons));
				if (!Array.isArray(buttons))
					throw new Error("button measurement did not return rows");
				observed.push({ ...view, buttons: buttons.length });
				rows.push(...buttons.map((button) => ({ ...view, ...button })));
				break;
			} catch (error) {
				failure ??= { ...view, reason: error.message };
				if (attempt === 1) failure.reason += "; retry: " + error.message;
			}
		if (failure) failures.push(failure);
	}
	return { rows, views: observed, failures };
}

async function run(args) {
	const positional = args.filter((arg) => !arg.startsWith("--"));
	if (
		positional.length !== 1 ||
		args.some(
			(arg) =>
				arg.startsWith("--") &&
				!/^(?:--root=.+|--origin=.+|--plant=BT\.03)$/.test(arg),
		)
	) {
		throw new Error(
			"usage: node scripts/test/button-registry.mjs <output folder> [--root=<site workspace>] [--origin=<review base URL>] [--plant=BT.03]",
		);
	}
	const directory = resolve(positional[0]);
	const root = resolve(flag(args, "root", ROOT));
	if (!isIgnoredScratch(root, directory))
		throw new Error("output must be Git-ignored scratch: " + directory);
	const origin = flag(args, "origin", DEFAULT_ORIGIN);
	const plant = flag(args, "plant", "");
	const views = reviewViews(root);
	const registry = await withReviewBrowser((tab) =>
		collectButtonRegistry(tab, views, { origin, plant }),
	);
	mkdirSync(directory, { recursive: true });
	writeFileSync(
		join(directory, "button-registry.json"),
		JSON.stringify(registry, null, 2) + "\n",
	);
	for (const view of registry.failures) console.error(view.reason);
	console.log(
		`button-registry: ${registry.views.length} of ${views.length} views measured, ${registry.rows.length} buttons read, ${registry.failures.length} failed views`,
	);
	if (registry.failures.length) process.exitCode = 1;
}

if (
	process.argv[1] &&
	fileURLToPath(import.meta.url) === realpathSync(process.argv[1])
) {
	try {
		await run(process.argv.slice(2));
	} catch (error) {
		console.error("button-registry: " + error.message);
		process.exitCode = 2;
	}
}
