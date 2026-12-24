import assert from "node:assert/strict";

export const matchesElement = (node, selector) => {
	if (node.type !== "element") return false;
	const absent = /:not\((\[[a-z-]+\]|[a-z]+)\)$/.exec(selector);
	if (absent)
		return (
			matchesElement(node, selector.slice(0, absent.index)) &&
			!matchesElement(node, absent[1])
		);
	const first = selector.endsWith(":first-child");
	if (
		first &&
		node.parent.children.find((child) => child.type === "element") !== node
	)
		return false;
	const simple = selector.replace(/:first-child$/, "");
	const tag = /^[a-z][a-z0-9-]*/.exec(simple)?.[0];
	const qualifiers = /([#.])([a-z0-9_-]+)|\[([a-z-]+)(?:(\^?)="([^"]+)")?\]/gi;
	assert.equal(
		simple.replace(qualifiers, "").slice(tag?.length ?? 0),
		"",
		selector,
	);
	return (
		(!tag || node.name === tag) &&
		[...simple.matchAll(qualifiers)].every(
			([, kind, value, attr, prefix, expected]) => {
				if (kind === ".") return node.classList.contains(value);
				if (kind === "#") return node.id === value;
				return (
					node.hasAttribute(attr) &&
					(expected === undefined ||
						(prefix
							? node.getAttribute(attr).startsWith(expected)
							: node.getAttribute(attr) === expected))
				);
			},
		)
	);
};
