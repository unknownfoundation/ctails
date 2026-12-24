import assert from "node:assert/strict";
import { it } from "node:test";
import { checkDesignSystem } from "../../../../check/design-system.mjs";

const files = {
	"docs/design-system/index.html": "<html>Visual rules</html>",
	"docs/design-system/family.html": "<html>Family elements</html>",
	"docs/design-system/sites.html": "<html>Site elements</html>",
	"docs/design-system/reference.html": "<html>Reference</html>",
	"docs/design-system/design-system.js": "const packedModel = null;",
};

it("accepts every matching generated file", () => {
	assert.deepEqual(checkDesignSystem({ files, findings: [] }, files), []);
});

it("reports each stale or missing generated file", () => {
	for (const [path, content] of Object.entries(files)) {
		const expected = [
			`${path}: stale or missing design system; run npm run build:design-system`,
		];
		assert.deepEqual(
			checkDesignSystem(
				{ files, findings: [] },
				{ ...files, [path]: `${content}\n` },
			),
			expected,
		);
		const committed = { ...files };
		delete committed[path];
		assert.deepEqual(
			checkDesignSystem({ files, findings: [] }, committed),
			expected,
		);
	}
});

it("keeps the inventory finding", () => {
	assert.deepEqual(checkDesignSystem({ findings: ["missing row"] }, files), [
		"missing row",
	]);
});
