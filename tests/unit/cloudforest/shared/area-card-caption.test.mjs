// An area caption preserves the named field supporting the displayed text.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderAreaCardCaption } from "../../../../src/cloudforest/shared/area-card-caption.mjs";

const STORAGE_AMP_BACKUP_PATTERN = /Storage &amp; Backup/;

it("prints the escaped area title with the matching reference field", () => {
	const result = renderAreaCardCaption({
		area: "storage",
		name: "Storage & Backup",
		escape: (text) => text.replace("&", "&amp;"),
	});
	assert.ok(result.includes("cloudsoup/index.json#areas[id=storage].name"));
	assert.match(result, STORAGE_AMP_BACKUP_PATTERN);
});
