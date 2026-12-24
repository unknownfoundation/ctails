import assert from "node:assert/strict";

const NOT_PATTERN = /:not\((\[[a-z-]+\]|[a-z]+)\)$/;

const FIRST_CHILD_PATTERN = /:first-child$/;

const Z0_PATTERN = /^[a-z][a-z0-9-]*/;

export const matchesElement = (node, selector) => {
	if (node.type !== "element") return false;
	const absent = NOT_PATTERN.exec(selector);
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
	const simple = selector.replace(FIRST_CHILD_PATTERN, "");
	const tag = Z0_PATTERN.exec(simple)?.[0];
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
