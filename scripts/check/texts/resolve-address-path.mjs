// Text marked as a source address must match the link it names.
import { resolveSourcePageAddress } from "../../../src/shared/sources/source-addresses.mjs";

const ADDRESS_PATH_MARK = "data-address-path";

const findAddressPathProblem = (node, seen) => {
	const href = node.attributes.href;

	if (href === undefined || href === "")
		return `carries ${ADDRESS_PATH_MARK} on an element with no href`;

	if (
		!(
			URL.canParse(href) && ["http:", "https:"].includes(new URL(href).protocol)
		)
	)
		return `carries ${ADDRESS_PATH_MARK} on an element whose href "${href}" is no web address`;

	const label = resolveSourcePageAddress(href);
	return seen === label
		? null
		: `shows "${seen}" for the full address of its href, which is "${label}"`;
};

export { ADDRESS_PATH_MARK, findAddressPathProblem };
