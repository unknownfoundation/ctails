import assert from "node:assert/strict";
import { it } from "node:test";
import { prepareSideNavigation } from "../../../../../../src/cloudsoup/features/reference/engine/side-navigation.mjs";

it("keeps the home alias for the current area and expands only that area's service links", () => {
	const service = { id: "service" };
	const storage = { id: "storage", groups: [{ services: [service] }] };
	const other = { id: "other", groups: [{ services: [{ id: "elsewhere" }] }] };
	const result = prepareSideNavigation(
		{ area: storage, kind: "area", at: "home" },
		[storage, other],
		{
			buildAreaPagePath: (area) => "areas/" + area,
			buildCardPagePath: (area, card) => [area, card].join("/"),
			resolveAreaCycle: (area) => (area === "storage" ? 1 : 2),
		},
	);
	assert.deepEqual(result, [
		{
			area: storage,
			isCurrentArea: true,
			destination: "home",
			services: [{ card: service, destination: "storage/service" }],
			cycle: 1,
		},
		{
			area: other,
			isCurrentArea: false,
			destination: "areas/other",
			services: [],
			cycle: 2,
		},
	]);
});
