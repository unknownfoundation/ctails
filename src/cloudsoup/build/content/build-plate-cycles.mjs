// The menu order sets the area colours. Each area starts the group cycle at green.
const GROUP_CYCLE = Object.freeze([2, 1, 3, 4]);
const plates = GROUP_CYCLE.length;

export function buildPlateCycles(areas) {
	const order = areas.map((area) => area.id);

	const resolvePlateCycle = (i) => (i % plates) + 1;
	const groupCycleById = new Map(
		areas.flatMap((area) =>
			area.groups.map((group, i) => [group.id, GROUP_CYCLE[i % plates]]),
		),
	);

	function resolveAreaCycle(id) {
		const areaIndex = order.indexOf(id);
		if (areaIndex < 0) throw new Error(`plates: the index holds no area ${id}`);
		return resolvePlateCycle(areaIndex);
	}
	return { resolveAreaCycle, groupCycleById };
}
