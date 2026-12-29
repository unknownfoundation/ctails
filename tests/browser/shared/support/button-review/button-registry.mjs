// Write one row per rendered text button at every registered public review address and size.
// The output folder must be Git-ignored scratch; a failed measurement counts even when its retry succeeds.
// Usage: <output folder> [--root=<site workspace>] [--origin=<review base URL>] [--plant=button-minimum-padding]
import { REPOSITORY_SCRATCH } from "../../../../../scripts/shared/config/repository-scratch.mjs";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { isIgnoredScratch } from "../../../../../scripts/shared/repository/repository-scratch.mjs";
import { flag, ROOT } from "../../../../../scripts/shared/testing/roots.mjs";
import { measureTextButtons } from "../button-padding-measure.mjs";
import {
	browserCall,
	openReview,
	reviewViews,
	withReviewBrowser,
	DEFAULT_ORIGIN,
} from "./review-views.mjs";
import { format } from "node:util";

const ROOT_ORIGIN_PLANT_PATTERN =
	/^(?:--root=.+|--origin=.+|--plant=button-minimum-padding)$/;

const collectButtonRegistry = async (tab, views, { origin, plant }) => {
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
					plant === "button-minimum-padding" &&
					site === "cloudballoon" &&
					state === "?screen=report"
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
				if (attempt === 1) failure.reason += `; retry: ${error.message}`;
			}
		if (failure) failures.push(failure);
	}
	return { rows, views: observed, failures };
};

export const runButtonRegistry = async (
	args,
	{
		write = (...values) => {
			process.stdout.write(`${format(...values)}\n`);
		},
	} = {},
) => {
	const positional = args.filter((arg) => !arg.startsWith("--"));
	if (
		positional.length !== 1 ||
		args.some(
			(arg) => arg.startsWith("--") && !ROOT_ORIGIN_PLANT_PATTERN.test(arg),
		)
	) {
		throw new Error(
			"expected <output folder> [--root=<site workspace>] [--origin=<review base URL>] [--plant=button-minimum-padding]",
		);
	}
	const directory = resolve(positional[0]);
	const root = resolve(flag(args, "root", ROOT));
	if (!isIgnoredScratch(root, directory, REPOSITORY_SCRATCH))
		throw new Error(`output must be Git-ignored scratch: ${directory}`);
	const origin = flag(args, "origin", DEFAULT_ORIGIN);
	const plant = flag(args, "plant", "");
	const views = reviewViews(root);
	const registry = await withReviewBrowser((tab) =>
		collectButtonRegistry(tab, views, { origin, plant }),
	);
	mkdirSync(directory, { recursive: true });
	writeFileSync(
		join(directory, "button-registry.json"),
		`${JSON.stringify(registry, null, 2)}\n`,
	);
	for (const view of registry.failures)
		process.stderr.write(`${view.reason}\n`);
	write(
		`button-registry: ${registry.views.length} of ${views.length} views measured, ${registry.rows.length} buttons read, ${registry.failures.length} failed views`,
	);
	return registry.failures.length ? 1 : 0;
};
