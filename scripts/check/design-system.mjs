// Hold the family inventory and the byte-identical generated reference.
// Usage: [--root=<folder>]
import "../shared/require-node-version.mjs";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../../src/shared/build/source-files.mjs";
import { buildDesignSystem } from "../shared/design-system/build-design-system.mjs";
import {
	writeOutputLine,
	writeProblemLine,
} from "../shared/repository/output-lines.mjs";

const ROOT_OPTION = "--root=";

export const checkDesignSystem = (result, committed) => {
	const findings = [...result.findings];
	if (!findings.length)
		for (const [path, content] of Object.entries(result.files))
			if (committed[path] !== content)
				findings.push(
					path +
						": stale or missing design system; run npm run build:design-system",
				);
	return findings;
};

if (import.meta.main) {
	try {
		const root =
			process.argv
				.find((argument) => argument.startsWith(ROOT_OPTION))
				?.slice(ROOT_OPTION.length) ?? ROOT;
		const result = await buildDesignSystem(root);
		const committed = result.findings.length
			? {}
			: Object.fromEntries(
					Object.keys(result.files).map((path) => {
						const file = join(root, path);
						return [
							path,
							existsSync(file) ? readFileSync(file, "utf8") : undefined,
						];
					}),
				);
		const findings = checkDesignSystem(result, committed);
		for (const finding of findings)
			writeOutputLine(`design-system: ${finding}`);
		writeOutputLine(
			`design-system: ${result.count} family styles read, ${findings.length} finding${findings.length === 1 ? "" : "s"}`,
		);
		process.exitCode = findings.length ? 1 : 0;
	} catch (error) {
		writeProblemLine(`design-system: ${error.message}`);
		process.exitCode = 2;
	}
}
