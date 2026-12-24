// A service list expands only in the current area. Its area link also preserves the home alias.
import { VIEW_AREA } from "../../../consts/views.mjs";

export const buildSideNavigation = (
	page,
	areas,
	{ buildAreaPagePath, buildCardPagePath, resolveAreaCycle },
) => {
	return areas.map((area) => {
		const isCurrentArea = area.id === page.area.id;
		const destination =
			isCurrentArea && page.kind === VIEW_AREA
				? page.at
				: buildAreaPagePath(area.id);
		const services = isCurrentArea
			? area.groups.flatMap((group) =>
					group.services.map((card) => ({
						card,
						destination: buildCardPagePath(area.id, card.id),
					})),
				)
			: [];
		return {
			area,
			isCurrentArea,
			destination,
			services,
			cycle: resolveAreaCycle(area.id),
		};
	});
};
