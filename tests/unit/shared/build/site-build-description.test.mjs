import assert from "node:assert/strict";
import { it } from "node:test";
import {
	isSettingsRecord,
	siteBuildDescription,
} from "../../../../src/shared/build/site-build-description.mjs";

it("admits plain settings objects and null-prototype records", () => {
	assert.equal(isSettingsRecord({}), true);
	assert.equal(isSettingsRecord(Object.create(null)), true);
	for (const value of [
		null,
		[],
		1,
		new Date(0),
		Object.create({ inherited: true }),
	])
		assert.equal(isSettingsRecord(value), false);
});

it("requires the script and stylesheet entries only when the declared build needs them", () => {
	const { scripts, styles } = siteBuildDescription.settings.fields;
	const base = { registration: {}, config: {}, settings: {}, requirements: {} };
	assert.equal(Boolean(scripts.required(base)), false);
	assert.equal(Boolean(styles.required(base)), false);
	assert.equal(
		scripts.fields.entry.required({ ...base, registration: { scripts: {} } }),
		true,
	);
	assert.equal(
		styles.fields.entry.required({ ...base, registration: { styles: {} } }),
		true,
	);
	assert.equal(
		Boolean(
			scripts.required({
				...base,
				requirements: { requiresDeferredScript: true },
			}),
		),
		true,
	);
	assert.equal(
		Boolean(
			styles.required({
				...base,
				settings: { screenStyles: { home: "sheet.css" } },
			}),
		),
		true,
	);
});
