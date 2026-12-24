// Group equal findings on a shared element across addresses, so a fault met on every page is read once.
import { formatVisibilityFinding } from "./rules.mjs";

// What makes two findings one kind: where (product, width, element), which rule, and which measurement was taken.
const kindKey = ({
	context: { product, width },
	finding: { rule, selector, detail },
}) => {
	return JSON.stringify([
		product,
		width,
		rule,
		selector,
		Object.keys(detail),
		detail.phase,
		detail.clipper,
		detail.outbound,
	]);
};

export const groupFindingKinds = (entries) => {
	const kinds = new Map();
	for (const entry of entries) {
		const key = kindKey(entry);
		const kind = kinds.get(key) ?? {
			...entry,
			addressList: new Set(),
			findings: 0,
		};
		kind.addressList.add(entry.context.address);
		kind.findings++;
		kinds.set(key, kind);
	}
	return [...kinds.values()].map(({ addressList, ...kind }) => ({
		...kind,
		addresses: addressList.size,
	}));
};

export const formatFindingKind = ({ context, finding, addresses }) => {
	const line = formatVisibilityFinding(context, finding);
	return addresses > 1 ? `${line} (on ${addresses} addresses)` : line;
};
