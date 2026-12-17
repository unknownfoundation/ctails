// The build and the publication check take query names from the same page registry.
import { readFileSync } from "node:fs";
import { readSourceRecord } from "./source-record.mjs";
import { isRecord } from "./is-record.mjs";

export const readRegisteredQueries = (file, read = readFileSync) => {
	try {
		const registry = readSourceRecord(read(file, "utf8"));
		if (!(isRecord(registry?.pages) && Array.isArray(registry.states))) {
			throw new Error("expected a pages object and states list");
		}
		const pageParams = new Set();
		for (const [path, page] of Object.entries(registry.pages)) {
			if (
				!isRecord(page) ||
				(Object.hasOwn(page, "params") && !isRecord(page.params))
			) {
				throw new Error(`invalid params for ${path}`);
			}
			for (const key of Object.keys(page.params ?? {})) pageParams.add(key);
		}
		const stateParams = new Set();
		for (const entry of registry.states) {
			if (typeof entry?.state !== "string")
				throw new Error("each state must have an address");
			for (const key of new URL(
				entry.state,
				"https://site.invalid/",
			).searchParams.keys())
				stateParams.add(key);
		}

		return { pages: Object.keys(registry.pages), pageParams, stateParams };
	} catch (error) {
		throw new Error(`${file}: ${error.message}`, { cause: error });
	}
};
