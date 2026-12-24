// Text marked as a source address must match the link it names.
import { buildSourceAddressLabel } from "../../../src/shared/sources/build-source-address-label.mjs";

const ADDRESS_PATH_MARK = "data-address-path";

const readSourceLabel = (node) => {
	const href = node.attributes.href ?? "";

	if (node.attributes[ADDRESS_PATH_MARK] === "full")
		return buildSourceAddressLabel(href) === null ? null : href;

	const list = node.parent?.parent;
	const rest =
		list?.name === "ol"
			? list.children.flatMap((item) =>
					(item.children ?? [])
						.filter(
							(child) =>
								child.name === "a" &&
								Object.hasOwn(child.attributes, ADDRESS_PATH_MARK),
						)
						.map((child) => child.attributes.href),
				)
			: [];

	return buildSourceAddressLabel(href, rest);
};

const findAddressPathProblem = (node, seen) => {
	const href = node.attributes.href;

	if (href === undefined || href === "")
		return `carries ${ADDRESS_PATH_MARK} on an element with no href`;

	const label = readSourceLabel(node);

	if (label === null)
		return `carries ${ADDRESS_PATH_MARK} on an element whose href "${href}" is no web address`;

	return seen === label
		? null
		: `shows "${seen}" for the ${node.attributes[ADDRESS_PATH_MARK] === "full" ? "full" : "abbreviated"} address of its href, which is "${label}"`;
};

export { ADDRESS_PATH_MARK, findAddressPathProblem };
