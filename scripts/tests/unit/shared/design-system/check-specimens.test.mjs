import assert from "node:assert/strict";
import { it } from "node:test";
import { checkSpecimens } from "../../../../shared/design-system/check-specimens.mjs";
import { row, styles } from "./fixtures/design-system-values.mjs";
it("reports an unrepresented family stylesheet and a new independent selector", () => {
	assert.deepEqual(checkSpecimens(styles, [[row]]), []);
	assert.deepEqual(
		checkSpecimens(
			{ ...styles, "controls/chip.css": ".chip { display: flex; }" },
			[[row]],
		),
		["controls/chip.css: family stylesheet has no design system row"],
	);
	assert.deepEqual(
		checkSpecimens(
			{
				"controls/button.css": `${styles["controls/button.css"]}.chip { display: flex; }`,
			},
			[[row]],
		),
		["controls/button.css: no design system specimen for .chip"],
	);
});
