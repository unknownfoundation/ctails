// What a build says it left out: the one block it prints at its end, and the report file the block names.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildIsolatedSite } from "./isolated-site-build.mjs";
import { LEFT_OUT_REPORT_FILE } from "../../../src/shared/build/left-out-report.mjs";
import {
	readProductRecordValue,
	renderSourceRecord,
	resolveProductRecordPath,
} from "../../../src/shared/build/source-record.mjs";

/**
 * @param {string} scratch the isolated input tree
 * @param {string} site
 * @returns {{files: Record<string, {id: string, error?: string, followed?: string[]}[]>, block: string[]}} the left-out receipt
 */
export const buildLeftOutReceipt = (scratch, site) => {
	const { stdout } = buildIsolatedSite(scratch, site);
	return {
		files: JSON.parse(
			readFileSync(join(scratch, LEFT_OUT_REPORT_FILE), "utf8"),
		)[site].files,
		block: stdout.split("\n").filter((line) => line.startsWith("build: ")),
	};
};

/**
 * Changes one record of a copied site in place.
 * @param {string} scratch the copied site
 * @param {string} product
 * @param {string} name the record's logical filename
 * @param {(value: any) => void} edit
 */
export const editDataRecord = ({ scratch, product, name, edit }) => {
	const file = join(
		scratch,
		resolveProductRecordPath(product, name, {
			exists: (path) => existsSync(join(scratch, path)),
		}),
	);
	const value = readProductRecordValue(readFileSync(file, "utf8"), file);
	edit(value);
	const record = file.includes("/locales/") ? { entries: value } : value;
	writeFileSync(
		file,
		file.endsWith(".mjs") ? renderSourceRecord(record) : JSON.stringify(value),
	);
};
