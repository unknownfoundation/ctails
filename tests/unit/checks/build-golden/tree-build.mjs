// Working copies deliver their source files as well as the committed delivery fixture.
import {
	appendFileSync,
	readdirSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

if (process.env.BUILD_GOLDEN_RECEIPTS) {
	appendFileSync(
		join(dirname(process.env.BUILD_GOLDEN_RECEIPTS), "build-locations.txt"),
		process.cwd() + "\n",
	);
}
await import("./build.mjs");
for (const name of readdirSync("sources")) {
	writeFileSync(join("dist", name), readFileSync(join("sources", name)));
}
