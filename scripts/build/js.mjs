// Bundle a product module entry into one classic script for file and HTTP visits.
//   node scripts/build/js.mjs <site>
import { openSourceFiles } from "../repository/source-files.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { browserModulePaths } from "./browser-bundle.mjs";
import { productPageBundle } from "./page-script.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const site = process.argv[2];
const buildPath = site && join(ROOT, "src", site, "build.json");
const list =
	buildPath &&
	openSourceFiles().exists(buildPath) &&
	JSON.parse(openSourceFiles().read(buildPath, "utf8")).scripts;
if (!list) {
	console.error(
		'usage: node scripts/build/js.mjs <site> (src/<site>/build.json, its "scripts")',
	);
	process.exit(2);
}
if (!list.entry) {
	console.error("js: missing module entry");
	process.exit(1);
}
try {
	const inputs = browserModulePaths(ROOT, list.entry);
	const { text } = productPageBundle(ROOT, site, list, process.env);
	const out = join(ROOT, "dist", list.out);
	mkdirSync(dirname(out), { recursive: true });
	writeFileSync(out, text);
	console.log(
		"js " +
			site +
			": " +
			inputs.length +
			" modules → dist/" +
			list.out +
			", 0 faults",
	);
	process.exit(0);
} catch (error) {
	console.error("js: " + error.message);
	process.exit(1);
}
