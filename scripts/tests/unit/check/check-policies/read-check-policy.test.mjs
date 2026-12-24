import assert from "node:assert/strict";
import { it } from "node:test";
import { join } from "node:path";
import { ROOT } from "../../../../../src/shared/build/source-files.mjs";
import { AREA_ROLES } from "../../../../check/areas/settings.mjs";
import closedWords from "../../../../check/closed-words/settings.mjs";
import laws from "../../../../check/laws/settings.mjs";
import notices from "../../../../check/notices/page-notice-scope.mjs";
import sourceLinkExceptions from "../../../../check/source-links/source-link-exceptions.mjs";
import typeRoots from "../../../../check/types/type-roots.mjs";
import {
	readCheckPolicy,
	readCheckScope,
} from "../../../../check/check-policies/read-check-policy.mjs";

it("reads the alternate root's declared policy and treats a missing ordinary scope as absent", () => {
	const root = "/alternate-root";
	const expected = `${root}/scripts/check/laws/settings.mjs`;
	const policy = { default: ["cloudsoup"] };
	const readers = {
		hasPath: (path) => path === expected,
		load: (path) => {
			assert.equal(path, expected);
			return policy;
		},
	};

	assert.equal(readCheckPolicy(expected, readers), policy);
	assert.deepEqual(readCheckScope(root, "laws", readers), ["cloudsoup"]);
	assert.equal(readCheckScope(root, "notices", readers), undefined);
});

it("projects the alternate area roles through the area's scope boundary", () => {
	const root = "/alternate-root";
	const roles = { family: "cloudsoup", reference: "alternate" };
	const path = `${root}/scripts/check/areas/settings.mjs`;
	const readers = {
		hasPath: (file) => file === path,
		load: () => ({
			// biome-ignore lint/style/useNamingConvention: Match the exported area policy field name.
			AREA_ROLES: roles,
		}),
	};

	assert.deepEqual(readCheckScope(root, "areas", readers), [
		"cloudsoup",
		"alternate",
	]);
	assert.equal(readCheckPolicy(path, readers).areaRoles, roles);
});

it("uses the held area policy when the selected root has no replacement", () => {
	const root = "/alternate-root";
	const read = { hasPath: () => false, load: assert.fail };
	assert.deepEqual(
		readCheckScope(root, "areas", read),
		Object.values(AREA_ROLES),
	);
	assert.equal(
		readCheckPolicy(`${root}/scripts/check/areas/settings.mjs`, read).areaRoles,
		AREA_ROLES,
	);
});

it("selects the installed policy module named by each local check", () => {
	for (const [file, policy] of [
		["closed-words/settings.mjs", closedWords],
		["laws/settings.mjs", laws],
		["notices/page-notice-scope.mjs", notices],
		["source-links/source-link-exceptions.mjs", sourceLinkExceptions],
		["types/type-roots.mjs", typeRoots],
	]) {
		assert.equal(
			readCheckPolicy(join(ROOT, "scripts/check", file), {
				load: () =>
					assert.fail("used the alternate-root loader for an installed policy"),
			}).default,
			policy,
			file,
		);
	}
});
