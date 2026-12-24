// The template and each slot have already been escaped. Substitute once so data containing a slot stays literal.
export const renderFilledMarkup = (template, slots) => {
	return template.replace(/\{(\w+)\}/g, (_match, key) => {
		if (!Object.hasOwn(slots, key))
			throw new Error(`Missing markup slot ${key}`);
		return slots[key];
	});
};

export const renderLabelAttributes = (key, fill, formatHtmlText) => {
	return (
		' data-label="' +
		formatHtmlText(key) +
		'"' +
		(fill ? ` data-label-fill="${formatHtmlText(JSON.stringify(fill))}"` : "")
	);
};
