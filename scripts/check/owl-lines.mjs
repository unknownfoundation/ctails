// The Forest rules for owl wording are checked in the source locale before the build splits the portraits from the words.
// Products: cloudforest
// node scripts/check/owl-lines.mjs [cloudforest] [--root=<folder>]
import { join } from "node:path";
import { ROOT, read, rel, report } from "./lib.mjs";

const file = join(ROOT, "src/cloudforest/locales/owl.json");
const PORTRAIT_COMMA =
	/\{(?:name|answerer|actor|seat)\}(?:\{flashScore\})?\s*,/;

function linesOf(value, key = "") {
	if (typeof value === "string") return [[key, value]];
	return Object.entries(value).flatMap(([part, line]) =>
		linesOf(line, key ? key + "." + part : part),
	);
}

const findings = [];
let lines = [];
try {
	lines = linesOf(JSON.parse(read(file)));
	for (const [key, line] of lines) {
		if (PORTRAIT_COMMA.test(line))
			findings.push(rel(file) + ":" + key + ": comma after portrait");
	}
} catch (error) {
	findings.push(rel(file) + ": " + error.message);
}
report("owl-lines", findings, [
	[lines.length, "owl lines", "the owl locale must supply lines"],
]);
