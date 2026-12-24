const checkEarlierSeparateDestinationEarlierCountSource = ({
	earlier,
	separateDestination,
	source,
	text,
	projected,
	findings,
	selector,
	parent,
	seen,
	namedLink,
}) => {
	if (
		earlier &&
		!separateDestination &&
		earlier.count >= (source.get(text) ?? 0) &&
		!(projected && earlier.projected)
	) {
		findings.push(
			finding("G7", selector, {
				text,
				repeatedBy: earlier.selector,
				region: parent,
			}),
		);
	}
	seen.set(text, {
		selector: earlier?.selector ?? selector,
		count: (earlier?.count ?? 0) + 1,
		projected: projected && (earlier?.projected ?? true),
		links: [...(earlier?.links ?? []), namedLink],
	});
};

const checkValues = ({ listValues, listRef, siblings, parent }) => {
	const values = listValues.get(listRef) ?? [];
	siblings.set(parent, {
		seen: new Map(),
		source: countListValues(values),
		recordIds: new Set(
			values.flatMap((value) => (value?.id ? [value.id] : [])),
		),
		seenRecords: new Set(),
	});
};

const WHITESPACE_PATTERN = /\s+/;

const normalize = (text) => text.replace(/\s+/g, " ").trim();

const finding = (rule, selector, detail) => ({ rule, selector, detail });

const countListValues = (values) => {
	const counts = new Map();
	for (const value of values) {
		if (typeof value !== "string" && typeof value !== "number") continue;
		const text = normalize(String(value));
		counts.set(text, (counts.get(text) ?? 0) + 1);
	}
	return counts;
};

export {
	checkEarlierSeparateDestinationEarlierCountSource,
	checkValues,
	finding,
	normalize,
	WHITESPACE_PATTERN,
};
