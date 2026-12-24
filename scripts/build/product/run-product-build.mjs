// A failed stage stops the product before it can publish incomplete output.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { readSiteBuild } from "../../../src/shared/build/places.mjs";

const runStageProcess = (args) =>
	spawnSync(process.execPath, args, { stdio: "inherit" });

export const runProductBuild = (
	root,
	product,
	{ readBuild = readSiteBuild, runStage = runStageProcess, ...stages },
) => {
	const { scripts: browserScripts } = readBuild(
		product,
		root,
		stages.distributionFolder,
	);
	const steps = [
		[join(root, stages.pages), product],
		[join(root, stages.styles), product],
		...(browserScripts ? [[join(root, stages.browser), product]] : []),
		[join(root, stages.delivery), product],
	];

	for (const args of steps) {
		const run = runStage(args);
		if (run.status !== 0)
			throw new Error(`${product}: build stage failed: ${args[0]}`, {
				cause: run.error ?? { status: run.status, signal: run.signal },
			});
	}
};
