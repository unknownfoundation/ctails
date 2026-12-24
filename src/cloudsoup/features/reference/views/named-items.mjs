// A named part and a settings choice share their heading, statement lines and public address.

export const buildNamedItems = ({
	renderField,
	buildDomId,
	renderLegacyId,
	renderPartLines,
}) => {
	const renderNamedItems = (
		parts,
		{ at: pagePath, after = () => "", heading },
	) => {
		return parts
			.map((item) => {
				const name = renderField(item.name, {
					tag: heading,
					attrs: ` class="pair-name"${renderLegacyId(item)}`,
				});
				return `<li class="pair" id="${buildDomId(item.id)}">${name}<div class="item-lines">${renderPartLines(item.lines, { at: pagePath })}${after(item)}</div></li>`;
			})
			.join("");
	};

	return { renderNamedItems };
};
