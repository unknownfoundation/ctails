// Checks read policy from the root they judge.
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { join, relative } from "node:path";
import { ROOT } from "../../../src/shared/build/source-files.mjs";
import { AREA_ROLES } from "../areas/settings.mjs";

const require = createRequire(import.meta.url);
export const CHECK_POLICIES = Object.freeze({
	folder: "scripts/check",
	scopeSuffix: "-scope.mjs",
	scopes: Object.freeze({
		areas: "areas/settings.mjs",
		laws: "laws/settings.mjs",
		notices: "notices/page-notice-scope.mjs",
	}),
	closedWords: "closed-words/settings.mjs",
	sourceLinkExceptions: "source-links/source-link-exceptions.mjs",
	textSeparators: "texts/settings.mjs",
	typeDirectories: Object.freeze([
		"scripts",
		"src",
		"tests/runners",
		"tests/browser/shared/addresses/visibility",
		"tests/e2e/frames",
		"tests/browser/shared/frames",
		"tests/e2e/look",
		"tests/browser/shared/look",
	]),
	typeRoots: "types/type-roots.mjs",
});

export const readAreaPolicy = (roles) => ({
	areaRoles: roles,
	default: Object.values(roles),
});

// Alternate check roots supply their own policy files through the same module boundary.
export const readCheckPolicy = (
	file,
	{ load = require, hasPath = existsSync } = {},
) => {
	const name = relative(join(ROOT, CHECK_POLICIES.folder), file);
	const local = !name.startsWith("../");

	if (file.endsWith("/" + CHECK_POLICIES.scopes.areas)) {
		const roles = local || !hasPath(file) ? AREA_ROLES : load(file).AREA_ROLES;

		return readAreaPolicy(roles);
	}
	if (!local) return load(file);

	switch (name) {
		case CHECK_POLICIES.closedWords:
			return { default: require("../closed-words/settings.mjs").default };
		case CHECK_POLICIES.scopes.laws:
			return { default: require("../laws/settings.mjs").default };
		case CHECK_POLICIES.scopes.notices:
			return { default: require("../notices/page-notice-scope.mjs").default };
		case CHECK_POLICIES.sourceLinkExceptions:
			return {
				default: require("../source-links/source-link-exceptions.mjs").default,
			};
		case CHECK_POLICIES.typeRoots:
			return { default: require("../types/type-roots.mjs").default };
		default:
			return require(file);
	}
};

export const readCheckScope = (root, check, readers = {}) => {
	const scope =
		CHECK_POLICIES.scopes[check] ??
		check + "/" + check + CHECK_POLICIES.scopeSuffix;
	const file = join(root, CHECK_POLICIES.folder, scope);

	const { hasPath = existsSync } = readers;
	return hasPath(file) || scope === CHECK_POLICIES.scopes.areas
		? readCheckPolicy(file, readers).default
		: undefined;
};
