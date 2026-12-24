// What a build says it left out: the one block it prints at its end, and the report file the block names.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { LEFT_OUT_REPORT_FILE } from "../../../src/shared/build/select-held-records.mjs";

/**
 * @param {string} scratch the tree that was built
 * @param {string} site
 * @returns {Record<string, {id: string, error?: string, followed?: string[]}[]>} the records the site left out, by file
 */
export const readLeftOutFiles = (scratch, site) =>
	JSON.parse(readFileSync(join(scratch, LEFT_OUT_REPORT_FILE), "utf8"))[site]
		.files;

/**
 * @param {string} stdout what a build wrote to its output
 * @returns {string[]} the lines of the one block the build printed
 */
export const readLeftOutBlock = (stdout) =>
	stdout.split("\n").filter((line) => line.startsWith("build: "));

/**
 * Changes one data file of a copied site in place.
 * @param {string} scratch the copied site
 * @param {string} product
 * @param {string} name the file's path inside the product's data folder
 * @param {(value: any) => void} edit
 */
export const editDataRecord = ({ scratch, product, name, edit }) => {
	const file = join(scratch, "data", product, name);
	const value = JSON.parse(readFileSync(file, "utf8"));
	edit(value);
	writeFileSync(file, JSON.stringify(value));
};
