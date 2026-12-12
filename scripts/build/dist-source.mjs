// Translate the output addresses of copied resources to their owners in the source tree.
import { join } from "node:path";
import { readSiteRegistry } from "./places.mjs";

export const CODE_LICENCE = "shared/LICENSE";
export const CONTENT_LICENCE = "shared/LICENSE-CONTENT";
export const FONT_LICENCE = "shared/fonts/ofl.txt";

export function resolveDistSource(root, site, availableProducts = []) {
	const { SITES, FAMILY_FOLDER, SOURCE_FOLDER } = readSiteRegistry(root);
	const publicProducts = Object.keys(SITES);
	const familyRoot = join(root, FAMILY_FOLDER);
	const dist = join(root, "dist");
	const paths = [
		[CONTENT_LICENCE, join(root, "LICENSE-CONTENT")],
		[CODE_LICENCE, join(root, "LICENSE")],
		["shared/animals/", join(familyRoot, "assets", "animals", "portraits")],
		["shared/logos/", join(familyRoot, "assets", "logos")],
		["shared/icons/", join(familyRoot, "assets", "icons")],
		["shared/fonts/", join(familyRoot, "assets", "fonts")],
		["shared/", familyRoot],
		[`${site}/`, join(root, SOURCE_FOLDER, site)],
		...publicProducts
			.filter((s) => s !== site && availableProducts.includes(s))
			.map((s) => [`${s}/`, join(dist, s)]),
	];
	return (at) => {
		for (const [prefix, dir] of paths)
			if (prefix.endsWith("/") ? at.startsWith(prefix) : at === prefix) {
				return prefix.endsWith("/") ? join(dir, at.slice(prefix.length)) : dir;
			}
		return null;
	};
}
