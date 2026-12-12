// Each committed delivery supplies the files that its build produces.
import {
	appendFileSync,
	mkdirSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
import { dirname } from "node:path";

const { revisionName, files, fails } = JSON.parse(
	readFileSync("delivery.json", "utf8"),
);
if (fails) throw new Error("The fixture cannot build");
for (const [path, contents] of Object.entries(files)) {
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, contents);
}
if (process.env.BUILD_GOLDEN_RECEIPTS) {
	appendFileSync(process.env.BUILD_GOLDEN_RECEIPTS, revisionName + "\n");
}
