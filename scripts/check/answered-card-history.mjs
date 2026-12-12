// Refuse feature hooks, controls, labels and assets that erase records of answered cards.
//   node scripts/check/answered-card-history.mjs [<site>] [--root=<folder>]
import { openSourceFiles } from "../repository/source-files.mjs";
import { join } from "node:path";
import { APPS, ROOT, read, rel, report, walk } from "./lib.mjs";

const CLEAR_ANSWERED =
	/\b(?:reset|clear)[\s_.-]*(?:(?:the|all)[\s_-]+)?(?:answered(?:[\s_.-]*(?:cards|questions))?|(?:card|question|answer)[\s_.-]*history|questions|deck)\b|\bdata-opens\s*=\s*\\?['"]?clear\b|\bcommitRestarts\b/i;
const TEXT = /\.(?:m?js|json|css|html|svg)$/;
const sources = openSourceFiles(ROOT);
const sharedFiles = ["src/shared"].flatMap((folder) =>
	walk(join(ROOT, folder), (name) => TEXT.test(name)),
);
const products = APPS.flatMap((app) => {
	const folder = join(ROOT, "src", app);
	const entries = sources
		.list(folder)
		.filter((path) => /\.m?js$/.test(path))
		.map((path) => join(ROOT, path));
	const roles = [...sources.codeRoles, "locales", "assets"].flatMap((role) =>
		walk(
			join(folder, role),
			(name, path) =>
				TEXT.test(name) && !(role === "styles" && sources.isTokenFile(path)),
		),
	);
	return [...entries, ...roles];
});
const files = [...sharedFiles, ...products];
const findings = [];

for (const file of files) {
	const lines = read(file).split("\n");
	const index = lines.findIndex((line) => CLEAR_ANSWERED.test(line));
	if (index >= 0 || CLEAR_ANSWERED.test(file))
		findings.push(
			`${rel(file)}:${Math.max(index + 1, 1)}: answered-card history control`,
		);
}
report("answered-card-history", findings, [
	[files.length, "source files", "no source files in scope"],
]);
