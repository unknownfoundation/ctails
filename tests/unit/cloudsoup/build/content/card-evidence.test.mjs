import assert from "node:assert/strict";
import { it } from "node:test";
import { listCardEvidenceAddresses } from "../../../../../src/cloudsoup/build/content/card-evidence.mjs";

it("keeps definition, use, panel, figure and cost evidence in reading order", () => {
	const line = (name) => ({ quotes: [{ href: name }] });
	const card = {
		definitions: [line("definition")],
		pictures: [],
		numbers: [line("figure")],
	};
	const uses = [{ lines: [line("use")] }];
	const panels = [{ records: [{ lines: [line("panel")] }] }];
	const cost = { records: [{ lines: [line("cost")] }] };
	assert.deepEqual(
		listCardEvidenceAddresses({ card, uses, otherPanels: panels, cost }),
		["definition", "use", "panel", "figure", "cost"],
	);
});
