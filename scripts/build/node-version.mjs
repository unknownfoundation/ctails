// Standalone product builds also run from source bundles without a package manifest.
import { writeSync } from "node:fs";

const REQUIRED_NODE_MAJOR = "24";
const version = process.versions.node;

if (version.split(".")[0] !== REQUIRED_NODE_MAJOR) {
	writeSync(
		2,
		`CTales requires Node.js ${REQUIRED_NODE_MAJOR} (found ${version}).\n`,
	);
	process.exit(1);
}
