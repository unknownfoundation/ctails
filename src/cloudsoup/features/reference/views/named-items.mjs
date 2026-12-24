// A named part and a settings choice share their heading, statement lines and public address.
import { renderField, buildDomId } from "../../../pages/field-markup.mjs";
import { renderLegacyId, renderPartLines } from "./statement-lines.mjs";

export function renderNamedItems(
	parts,
	{ at: pagePath, after = () => "", heading = "h4" },
) {
	return parts
		.map((item) => {
			const name = renderField(item.name, {
				tag: heading,
				attrs: ` class="pair-nm"${renderLegacyId(item)}`,
			});
			return `<li class="pair" id="${buildDomId(item.id)}">${name}<div class="item-lines">${renderPartLines(item.lines, { at: pagePath })}${after(item)}</div></li>`;
		})
		.join("");
}
