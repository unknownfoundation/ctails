// The menu order sets the area colours. Each area starts the group cycle at green.
const GROUP_CYCLE = [2, 1, 3, 4];
const PLATES = GROUP_CYCLE.length;

export function allocatePlateCycles(areas) {
	const ORDER = areas.map((area) => area.id);

	const resolvePlateCycle = (i) => (i % PLATES) + 1;
	const groupCycleById = new Map(
		areas.flatMap((area) =>
			area.groups.map((group, i) => [group.id, GROUP_CYCLE[i % PLATES]]),
		),
	);

	function resolveAreaCycle(id) {
		const areaIndex = ORDER.indexOf(id);
		if (areaIndex < 0) throw new Error(`plates: the index holds no area ${id}`);
		return resolvePlateCycle(areaIndex);
	}
	return { resolveAreaCycle, groupCycleById };
}
