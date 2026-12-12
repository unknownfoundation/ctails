// Run the rendering, bundling and resource stages for one product.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { openSourceFiles } from "../repository/source-files.mjs";

export function buildProduct(root, site) {
	const sources = openSourceFiles(root);
	const app = join("src", site);
	const scripts = join(root, "scripts/build");
	const hasScripts =
		"scripts" in JSON.parse(sources.read(join(app, "build.json"), "utf8"));
	const steps = [
		[sources.locate(join(app, "build.mjs"))],
		[join(scripts, "css.mjs"), site],
		...(hasScripts ? [[join(scripts, "js.mjs"), site]] : []),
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
