import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT } from "../../../../src/shared/build/source-files.mjs";
import { parseScript } from "../../syntax/read-program.mjs";

const readSource = (file) => readFileSync(join(ROOT, file), "utf8");

export const replaceSourceModuleText = (file, original, replacement) => {
	const text = readSource(file);
	assert.equal(text.split(original).length, 2, file);
	return text.replace(original, replacement);
};

const listImports = (source, file) =>
	parseScript(source, file).body.flatMap(({ source: specifier }) =>
		specifier?.value.startsWith(".") ? [specifier] : [],
	);

export const buildSourceModuleReader = ({
	replacements = {},
	recordRoot,
} = {}) => {
	const visited = new Map();
	const readModuleAddress = (file, stack = new Set()) => {
		const location = pathToFileURL(join(ROOT, file)).href;
		if (stack.has(file)) return location;
		if (visited.has(file)) return visited.get(file);
		const patched = Object.hasOwn(replacements, file);
		let source = patched ? replacements[file] : readSource(file);
		const parts = listImports(source, file);
		const ancestors = new Set([...stack, file]);
		let changed = patched;
		for (const reference of parts.reverse()) {
			const resolved = resolve(ROOT, dirname(file), reference.value);
			const dependency = readModuleAddress(relative(ROOT, resolved), ancestors);
			changed ||= dependency.startsWith("data:");
			source =
				source.slice(0, reference.start) +
				JSON.stringify(dependency) +
				source.slice(reference.end);
		}
		const url = changed
			? `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`
			: location;
		visited.set(file, url);
		return url;
	};
	return (root, file) => {
		recordRoot?.(root, file);
		return import(
			Object.keys(replacements).length
				? readModuleAddress(file)
				: pathToFileURL(join(ROOT, file)).href
		);
	};
};
