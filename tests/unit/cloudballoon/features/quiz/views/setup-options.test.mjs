import assert from "node:assert/strict";
import { it } from "node:test";
import { renderRadios } from "../../../../../../src/cloudballoon/features/quiz/views/setup-options.mjs";

const NAME_LEN_VALUE_CHECKED_PATTERN = /name="len" value="20" checked/;
const NAME_LEN_VALUE_DISABLED_PATTERN = /name="len" value="40" disabled/;

it("renders matching values and keeps unoffered lengths disabled", () => {
	const radios = renderRadios(
		"len",
		[
			{ value: 20, label: "20", checked: true, disabled: false },
			{ value: 40, label: "40", checked: false, disabled: true },
		],
		() => "",
	);
	assert.match(radios, NAME_LEN_VALUE_CHECKED_PATTERN);
	assert.match(radios, NAME_LEN_VALUE_DISABLED_PATTERN);
});
