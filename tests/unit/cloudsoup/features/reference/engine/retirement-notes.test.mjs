import assert from "node:assert/strict";
import { it } from "node:test";
import { prepareRetirementNotes } from "../../../../../../src/cloudsoup/features/reference/engine/retirement-notes.mjs";

it("uses a shared date once and names links by field where the card has two distinct destinations", () => {
	const day = { day: "2026-03-01", ref: "notice.announced" };
	const name = { text: "Service", ref: "notice.name" };
	const note = {
		name,
		announced: day,
		closedToNew: { ...day, ref: "notice.closed" },
		entry: "register#service",
	};
	assert.deepEqual(
		prepareRetirementNotes({
			name,
			notes: [note],
			partNotes: [{ entry: "register#part" }],
		}),
		[
			{
				note,
				name: null,
				dates: [["service.announced", day]],
				dateSeparator: null,
				source: { address: "register#service", name, isNamedByField: true },
			},
		],
	);
});
