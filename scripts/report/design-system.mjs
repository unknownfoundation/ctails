// Compare the generated design system with the stored one and print its counts; nothing is written.
// Usage: (no arguments)
import "../shared/require-node-version.mjs";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../../src/shared/build/source-files.mjs";
import { runDesignSystemBuild } from "../build/design-system.mjs";
import { checkDesignSystem } from "../check/design-system.mjs";

const readStoredFile = (path) => {
	const file = join(ROOT, path);
	return existsSync(file) ? readFileSync(file, "utf8") : undefined;
};

// The build entry's publish step is the one place that receives the generated files, so the report compares there and refuses by throwing.
export const verifyStoredDesignSystem = (
	files,
	readStored = readStoredFile,
) => {
	const stored = Object.fromEntries(
		Object.keys(files).map((path) => [path, readStored(path)]),
	);
	const findings = checkDesignSystem({ files, findings: [] }, stored);
	if (findings.length) throw new Error(findings.join("\n"));
};

if (import.meta.main)
	process.exitCode = await runDesignSystemBuild({
		publish: verifyStoredDesignSystem,
	});
