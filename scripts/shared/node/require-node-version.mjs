// Rejects an unsupported Node major version before a command runs.
import { writeSync } from "node:fs";

const REQUIRED_NODE_MAJOR = "24";
export const readNodeVersionResult = (version) =>
	version.split(".")[0] === REQUIRED_NODE_MAJOR
		? { code: 0, message: "" }
		: {
				code: 1,
				message: `CTales requires Node.js ${REQUIRED_NODE_MAJOR} (found ${version}).\n`,
			};

const { code, message } = readNodeVersionResult(process.versions.node);
if (code) {
	writeSync(2, message);
	process.exit(code);
}
