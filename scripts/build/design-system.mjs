// Generate the offline design system.
// Usage:
import "../shared/require-node-version.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { ROOT } from "../../src/shared/build/source-files.mjs";
import { buildDesignSystem } from "../shared/design-system/build-design-system.mjs";
import {
	writeOutputLine,
	writeProblemLine,
} from "../shared/repository/output-lines.mjs";

const publishDesignSystem = (files) => {
	for (const [file, contents] of Object.entries(files)) {
		const path = join(ROOT, file);
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, contents);
	}
};

export const runDesignSystemBuild = async ({
	build = () => buildDesignSystem(ROOT),
	publish = publishDesignSystem,
	writeLine = writeOutputLine,
	writeProblem = writeProblemLine,
} = {}) => {
	try {
		const result = await build();
		if (result.findings.length) {
			for (const finding of result.findings) writeProblem(finding);
			return 1;
		} else {
			publish(result.files);
			const bytes = Object.values(result.files).reduce(
				(total, content) => total + Buffer.byteLength(content),
				0,
			);
			const differenceCount = result.differences.length;
			writeLine(
				"design-system: " +
					JSON.stringify(result.counts) +
					", " +
					bytes +
					" bytes, " +
					differenceCount +
					(differenceCount === 1 ? " difference" : " differences"),
			);
			for (const difference of result.differences)
				writeLine(JSON.stringify(difference));
			return 0;
		}
	} catch (error) {
		writeProblem(`design-system: ${error.message}`);
		return 1;
	}
};

if (import.meta.main) process.exitCode = await runDesignSystemBuild();
