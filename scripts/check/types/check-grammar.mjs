// Recognize source syntax failures even where ordinary type diagnostics are deferred.
import { readFileSync } from "node:fs";
import { findPackageJSON } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "acorn";
import { readRootRecord, resolveRelativePath } from "./read-root-inputs.mjs";

/** @param {string} root @param {string} file @returns {import("acorn").Options["sourceType"] | null} */
const resolveSourceType = (root, file) => {
	if (file.endsWith(".mjs")) return "module";
	if (file.endsWith(".cjs")) return "commonjs";

	const manifest = findPackageJSON(pathToFileURL(file));
	const path = manifest && resolveRelativePath(root, manifest);

	if (!path) throw new Error("Cannot determine the package scope of " + file);

	const { type } = readRootRecord(root, path);

	if (type === "module") return "module";
	if (type === "commonjs") return "commonjs";

	return null;
};

/** @param {string} file */
const readFileText = (file) => readFileSync(file, "utf8");

/** @param {string} root @param {string} name @param {{sources: string[], readText?: (path: string) => string}} input */
export const checkGrammar = (
	root,
	name,
	{ sources, readText = readFileText },
) => {
	/** @type {Set<string>} */
	const invalidFiles = new Set();
	/** @type {Map<string, string>} */
	const texts = new Map();
	const problems = [];

	for (const source of sources) {
		const file = join(root, source);
		let text;
		try {
			text = readText(file);
		} catch (error) {
			problems.push(
				name +
					": could not read " +
					source +
					": " +
					error +
					". Syntax and diagnostic positions unassessed for this input.",
			);
			invalidFiles.add(source);
			continue;
		}
		texts.set(source, text);
		try {
			if (source.endsWith(".json")) JSON.parse(text);
			else parseJavaScript(root, file, text);
		} catch (error) {
			if (!(error instanceof SyntaxError)) throw error;
			problems.push(
				name + ": invalid source syntax in " + source + ": " + error.message,
			);
			invalidFiles.add(source);
		}
	}

	return { invalid: invalidFiles, texts, problems };
};

/** @param {string} root @param {string} file @param {string} text */
const parseJavaScript = (root, file, text) => {
	const sourceType = resolveSourceType(root, file);

	try {
		parse(text, {
			ecmaVersion: "latest",
			sourceType: sourceType ?? "commonjs",
		});
	} catch (error) {
		if (sourceType || !(error instanceof SyntaxError)) throw error;
		// A JavaScript file with no package type can contain module syntax.
		try {
			parse(text, { ecmaVersion: "latest", sourceType: "module" });
		} catch (moduleError) {
			if (!(moduleError instanceof SyntaxError)) throw moduleError;
			throw error;
		}
	}
};
