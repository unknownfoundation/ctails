// The reference and uncovered search rows use the same named replacement markup.
export const renderNamedReplacement = (
	replacement,
	{ renderDrawing, renderLabelledWord, renderField },
) =>
	` <span class="replacement">${renderDrawing("arrow-to-replacement")}<span>${renderLabelledWord("row.moveTo", { attrs: ' class="visually-hidden"' })} ${renderField(replacement)}</span></span>`;
