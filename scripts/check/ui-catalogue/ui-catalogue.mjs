// Hold the family inventory and the byte-identical generated reference.
// Usage: [--root=<folder>]
import "../../shared/node/require-node-version.mjs";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../../../src/shared/build/source-files.mjs";
import {
	buildUiCatalogue,
	CATALOGUE_PATH,
} from "../../shared/ui-catalogue/build-ui-catalogue.mjs";
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
const ROOT_OPTION = "--root=";

export const checkUiCatalogue = (result, committed) => {
	const findings = [...result.findings];
	if (!findings.length && committed !== result.html)
		findings.push(
			CATALOGUE_PATH +
				": stale or missing catalogue; run npm run build:ui-catalogue",
		);
	return findings;
};

if (import.meta.main) {
	try {
		const root =
			process.argv
				.find((argument) => argument.startsWith(ROOT_OPTION))
				?.slice(ROOT_OPTION.length) ?? ROOT;
		const result = await buildUiCatalogue(root);
		const file = join(root, CATALOGUE_PATH);
		const findings = checkUiCatalogue(
			result,
			existsSync(file) ? readFileSync(file, "utf8") : undefined,
		);
		for (const finding of findings) writeOutputLine("ui-catalogue: " + finding);
		writeOutputLine(
			`ui-catalogue: ${result.count} family styles read, ${findings.length} finding${findings.length === 1 ? "" : "s"}`,
		);
		process.exitCode = findings.length ? 1 : 0;
	} catch (error) {
		writeProblemLine("ui-catalogue: " + error.message);
		process.exitCode = 2;
	}
}
