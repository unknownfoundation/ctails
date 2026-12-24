import { join } from "node:path";

export const isTokenFile = (path, suffixes) => {
	return suffixes.some((suffix) => path.endsWith(suffix));
};

export function* listFileEntries(folder, entries) {
	for (const entry of entries(folder)) {
		const path = join(folder, entry.name);
		if (entry.isDirectory()) yield* listFileEntries(path, entries);
		else yield { entry, path };
	}
}
