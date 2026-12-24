// Refuse feature hooks, controls, labels and assets that erase records of answered cards.
// Usage: [<site>] [--root=<folder>]
import { CODE_ROLES } from "../shared/repository/code-roles.mjs";
import { writeOutputReport } from "../shared/repository/output-lines.mjs";
import { isTokenFile } from "../shared/repository/source-entries.mjs";
import { BUNDLE_SETTINGS } from "../shared/config/bundles.mjs";
import { REPOSITORY_LAYOUT } from "../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../shared/config/check-context.mjs";
import { buildSourceFileReader } from "../../src/shared/build/source-files.mjs";
import { join } from "node:path";

const JAVASCRIPT_EXTENSION = /\.m?js$/;

const CLEAR_ANSWERED =
	/\b(?:reset|clear)[\s_.-]*(?:(?:the|all)[\s_-]+)?(?:answered(?:[\s_.-]*(?:cards|questions))?|(?:card|question|answer)[\s_.-]*history|questions|deck)\b|\bdata-opens\s*=\s*\\?['"]?clear\b|\bcommitRestarts\b/i;

const TEXT = /\.(?:m?js|json|css|html|svg)$/;

export const runAnsweredCardHistory = (
	context,
	sources = buildSourceFileReader(context.root),
) => {
	const {
		checkFiles,
		selectedProducts,
		root,
		readFileText,
		resolveRelativePath,
		buildCheckReport,
		listCheckFiles,
	} = context;
	const sharedFiles = [REPOSITORY_LAYOUT.familyFolder].flatMap((folder) =>
		listCheckFiles(join(root, folder), (name) => TEXT.test(name)),
	);
	const productSourceFolders = selectedProducts.flatMap((product) => {
		const folder = join(root, REPOSITORY_LAYOUT.sourceFolder, product);
		const entries = checkFiles
			.entries(folder)
			.map(({ name }) => join(folder, name))
			.filter(
				(path) => JAVASCRIPT_EXTENSION.test(path) && sources.exists(path),
			);
		const roles = [...CODE_ROLES, "locales", "assets"].flatMap((role) =>
			listCheckFiles(
				join(folder, role),
				(name, path) =>
					TEXT.test(name) &&
					!(
						role === "styles" &&
						isTokenFile(path, BUNDLE_SETTINGS.tokenSuffixes)
					),
			),
		);

		return [...entries, ...roles];
	});
	const files = [...sharedFiles, ...productSourceFolders];
	const findings = [];

	for (const file of files) {
		const lines = readFileText(file).split("\n");
		const index = lines.findIndex((line) => CLEAR_ANSWERED.test(line));
		if (index >= 0 || CLEAR_ANSWERED.test(file))
			findings.push(
				`${resolveRelativePath(file)}:${Math.max(index + 1, 1)}: answered-card history control`,
			);
	}

	return buildCheckReport("answered-card-history", findings, [
		[files.length, "source files", "no source files in scope"],
	]);
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	process.exitCode = writeOutputReport(runAnsweredCardHistory(context));
}
