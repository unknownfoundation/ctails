// Generate the offline family UI reference.
// Usage:
import "../../shared/node/require-node-version.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { ROOT } from "../../../src/shared/build/source-files.mjs";
import {
	buildUiCatalogue,
	CATALOGUE_PATH,
} from "../../shared/ui-catalogue/build-ui-catalogue.mjs";
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";

const publishCatalogue = (html) => {
	const path = join(ROOT, CATALOGUE_PATH);
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, html);
};

export const runCatalogueBuild = async ({
	build = () => buildUiCatalogue(ROOT),
	publish = publishCatalogue,
	writeLine = writeOutputLine,
	writeProblem = writeProblemLine,
} = {}) => {
	try {
		const result = await build();
		if (result.findings.length) {
			for (const finding of result.findings) writeProblem(finding);
			return 1;
		} else {
			publish(result.html);
			writeLine(
				"ui-catalogue: " +
					JSON.stringify(result.counts) +
					", " +
					Buffer.byteLength(result.html) +
					" bytes, " +
					result.differences.length +
					" differences",
			);
			for (const difference of result.differences)
				writeLine(JSON.stringify(difference));
			return 0;
		}
	} catch (error) {
		writeProblem("ui-catalogue: " + error.message);
		return 1;
	}
};

if (import.meta.main) process.exitCode = await runCatalogueBuild();
