// The loader's checksums depend on the exact bytes of each packed part and its registration.

import { FAMILY_GLOBAL_NAME } from "../consts/family-global.mjs";
import { constants, gzipSync } from "node:zlib";

export const formatPackedJson = (value) =>
	gzipSync(JSON.stringify(value), {
		level: constants.Z_BEST_COMPRESSION,
	}).toString("base64");

export const formatPartRegistration = (name, content) =>
	`window.${FAMILY_GLOBAL_NAME}.parts.register(` +
	JSON.stringify(name) +
	"," +
	JSON.stringify(content) +
	");\n";
