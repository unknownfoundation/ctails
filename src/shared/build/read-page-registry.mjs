// Resolve page declarations and their companion parameter records at the same source boundary.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isRecord } from "./is-record.mjs";
import { readSourceRecord } from "./source-record.mjs";

const registryName = /^[a-z][a-z-]*\.mjs$/;

export const readPageRegistry = (file, read = readFileSync) => {
	const registry = readSourceRecord(read(file, "utf8"));
	const name = registry?.parameterRegistry;
	if (name === undefined) return registry;
	if (
		!isRecord(registry.pages) ||
		typeof name !== "string" ||
		!registryName.test(name)
	)
		throw new Error("invalid parameter registry reference");
	const path = file instanceof URL ? fileURLToPath(file) : file;
	const parameters = readSourceRecord(read(join(dirname(path), name), "utf8"));
	if (!Array.isArray(parameters))
		throw new Error("parameter registry must contain a list of records");
	const pages = Object.fromEntries(
		Object.entries(registry.pages).map(([page, declaration]) => {
			if (!isRecord(declaration) || Object.hasOwn(declaration, "params"))
				throw new Error(
					`invalid page declaration or duplicate inline parameters for ${page}`,
				);
			return [page, { ...declaration }];
		}),
	);
	const registered = new Set();
	for (const parameter of parameters) {
		if (
			!isRecord(parameter) ||
			typeof parameter.name !== "string" ||
			!parameter.name ||
			registered.has(parameter.name) ||
			!Array.isArray(parameter.pages) ||
			!parameter.pages.length
		)
			throw new Error("invalid or duplicate parameter record");
		registered.add(parameter.name);
		for (const page of parameter.pages) {
			if (typeof page !== "string" || !Object.hasOwn(pages, page))
				throw new Error(
					`parameter ${parameter.name} refers to an unregistered page ${page}`,
				);
			pages[page].params ??= {};
			pages[page].params[parameter.name] = parameter;
		}
	}
	return { ...registry, pages };
};
