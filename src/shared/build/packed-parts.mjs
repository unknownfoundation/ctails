// The loader's checksums depend on the exact bytes of each packed part and its registration.

import { FAMILY_GLOBAL_NAME } from "../consts/family-global.mjs";
import { constants, gzipSync } from "node:zlib";

const GZIP_OS_BYTE_OFFSET = 9;
const GZIP_UNKNOWN_OS = 255;

export const formatPackedJson = (
	value,
	{ level = constants.Z_BEST_COMPRESSION } = {},
) => {
	const bytes = gzipSync(JSON.stringify(value), { level });
	// RFC 1952 reserves OS code 255 for unknown, keeping the header portable.
	bytes[GZIP_OS_BYTE_OFFSET] = GZIP_UNKNOWN_OS;
	return bytes.toString("base64");
};

export const formatPartRegistration = (name, content) =>
	`window.${FAMILY_GLOBAL_NAME}.parts.register(` +
	JSON.stringify(name) +
	"," +
	JSON.stringify(content) +
	");\n";
