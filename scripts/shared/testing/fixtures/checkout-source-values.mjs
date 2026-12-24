// The checked-in inputs can be read like source archive files without querying Git.
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { join } from "node:path";
import {
	GIT_MARKER,
	ROOT,
	SOURCE_IGNORE_FILE,
} from "../../../../src/shared/build/source-files.mjs";

export const readCheckoutAsSourceValues = ({ mock }) => {
	const paths = new Set([
		join(ROOT, GIT_MARKER),
		join(ROOT, SOURCE_IGNORE_FILE),
	]);
	const exists = fs.existsSync;
	const presence = mock.method(fs, "existsSync", (path) =>
		paths.has(path) ? false : exists(path),
	);
	syncBuiltinESMExports();
	return () => {
		presence.mock.restore();
		syncBuiltinESMExports();
	};
};
