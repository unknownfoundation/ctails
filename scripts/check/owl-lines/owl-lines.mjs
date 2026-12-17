// Finds commas immediately after portrait slots in Forest owl lines.
// Products: feature owlLines
// Usage: [<site>] [--root=<folder>]
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { PRODUCT_FEATURES } from "../../shared/config/product-features.mjs";
import { buildProductFeatureReader } from "../../shared/repository/build-product-feature-reader.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { join } from "node:path";
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../src/shared/build/source-record.mjs";

const PORTRAIT_COMMA =
	/\{(?:name|answerer|actor|seat)\}(?:\{flashScore\})?\s*,/;

const readLines = (value, key = "") => {
	if (typeof value === "string") return [[key, value]];

	return Object.entries(value).flatMap(([part, line]) =>
		readLines(line, key ? key + "." + part : part),
	);
};

export const checkOwlLines = (records, selectedProducts) => {
	const findings = [];
	let linesRead = 0;
	for (const { path, product, source, error: readError } of records) {
		if (!selectedProducts.includes(product)) continue;
		try {
			if (readError) throw readError;
			const lines = readLines(readSourceRecord(source));
			linesRead += lines.length;
			for (const [key, line] of lines)
				if (PORTRAIT_COMMA.test(line))
					findings.push(path + ":" + key + ": comma after portrait");
		} catch (error) {
			findings.push(path + ": " + error.message);
		}
	}
	return { findings, linesRead };
};

const runOwlLines = (args) => {
	const checkContext = buildCheckContext(args, CHECK_CONTEXT);
	const {
		root,
		selectedProducts,
		readFileText,
		resolveRelativePath,
		buildCheckReport,
		hasPath,
	} = checkContext;
	const { hasFeature } = buildProductFeatureReader(
		root,
		PRODUCT_FEATURES,
		checkContext,
	);
	const { layout, sourceFiles } = PRODUCT_FEATURES;
	function* readLocales() {
		for (const product of selectedProducts.filter((id) =>
			hasFeature(id, "owlLines"),
		)) {
			const file = resolveSourceRecordPath(
				join(root, layout.sourceFolder, product, sourceFiles.owlLines),
				hasPath,
			);
			const record = { path: resolveRelativePath(file), product };
			try {
				record.source = readFileText(file);
			} catch (error) {
				record.error = error;
			}
			yield record;
		}
	}
	const { findings, linesRead } = checkOwlLines(
		readLocales(),
		selectedProducts,
	);
	return writeOutputReport(
		buildCheckReport("owl-lines", findings, [
			[linesRead, "owl lines", "the owl locale must supply lines"],
		]),
	);
};

if (import.meta.main) process.exitCode = runOwlLines(process.argv.slice(2));
