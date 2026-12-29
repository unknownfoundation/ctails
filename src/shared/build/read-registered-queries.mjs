// The build and the publication check take query names from the same page registry.
import { readFileSync } from "node:fs";
import { readPageRegistry } from "./read-page-registry.mjs";
import { isRecord } from "../is-record.mjs";

export const readRegisteredQueries = (file, read = readFileSync) => {
	try {
		const registry = readPageRegistry(file, read);
		if (!(isRecord(registry?.pages) && Array.isArray(registry.states))) {
			throw new Error("expected a pages object and states list");
		}
		const pageParameters = new Set();
		const scriptParameters = new Set();
		for (const [path, page] of Object.entries(registry.pages)) {
			if (
				!isRecord(page) ||
				(Object.hasOwn(page, "params") && !isRecord(page.params))
			) {
				throw new Error(`invalid params for ${path}`);
			}
			for (const [key, contract] of Object.entries(page.params ?? {})) {
				pageParameters.add(key);
				if (
					Array.isArray(contract?.readers) &&
					contract.readers.length &&
					contract.readers.every(
						(reader) =>
							reader.includes("/build/") ||
							reader.endsWith("/prepared-table.mjs"),
					)
				)
					continue;
				scriptParameters.add(key);
			}
		}
		const stateParameters = new Set();
		for (const entry of registry.states) {
			if (typeof entry?.state !== "string")
				throw new Error("each state must have an address");
			for (const key of new URL(
				entry.state,
				"https://site.invalid/",
			).searchParams.keys())
				stateParameters.add(key);
		}

		return {
			pages: Object.keys(registry.pages),
			pageParameters,
			scriptParameters,
			stateParameters,
		};
	} catch (error) {
		throw new Error(`${file}: ${error.message}`, { cause: error });
	}
};
