import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../../../src/shared/build/source-record.mjs";
import { join } from "node:path";
import { buildSourceFileReader } from "../../../../../src/shared/build/source-files.mjs";

export const forestStateLabels = (root) => {
	return Object.fromEntries(
		["score", "clock"].map((name) => [
			name,
			readSourceRecord(
				buildSourceFileReader(root).read(
					resolveSourceRecordPath(
						join("src/cloudforest/locales", `${name}.mjs`),
						buildSourceFileReader(root).exists,
					),
					"utf8",
				),
			),
		]),
	);
};
