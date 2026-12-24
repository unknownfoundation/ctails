import { formatHtmlText } from "../../../../shared/markup/escape.mjs";

export const renderAreaHeading = (area, { id, cycle, hasInk }) => {
	const name = formatHtmlText(area.name.text);
	const ink = hasInk ? ` data-ink="${name}"` : "";
	return `<header class="head overview-head"><div class="masthead"><div class="plate" data-cycle="${cycle}"><h2 id="${id}--name"${ink} tabindex="-1" data-field="${formatHtmlText(area.name.ref)}">${name}</h2></div></div></header>`;
};
