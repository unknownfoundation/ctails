// Run the rendering, bundling and resource stages for one product in isolated processes.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { readSiteBuild } from "./places.mjs";

export function buildProduct(root, site) {
	const { scripts: browserScripts } = readSiteBuild(site, root);
	const scripts = join(root, "scripts/build");
	const steps = [
		[join(scripts, "product.mjs"), site],
		[join(scripts, "css.mjs"), site],
		...(browserScripts ? [[join(scripts, "js.mjs"), site]] : []),
		[join(scripts, "dist.mjs"), site],
	];
	for (const args of steps) {
		const run = spawnSync(process.execPath, args, { stdio: "inherit" });
		if (run.status !== 0)
			throw new Error(`${site}: build stage failed: ${args[0]}`, {
				cause: run.error,
			});
	}
}

if (import.meta.main) {
	const [site, ...args] = process.argv.slice(2);
	const settings = readSiteBuild(site);
	process.exitCode = await settings.renderPages(settings, args);
}
