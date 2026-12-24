import {
	knownAs,
	registry,
} from "../../../../../scripts/shared/testing/roots.mjs";

export const registeredAddresses = (product, root, historical = false) =>
	readRegisteredAddresses(product, registry(product, root, historical));

export const readRegisteredAddresses = (product, { pages, states }) => {
	if (!(Object.keys(pages).length && states.length))
		throw new Error(`${product}: empty page registry`);
	const addresses = new Map(
		Object.keys(pages).map((page) => [page, { page, state: "" }]),
	);
	const declarations = new Map();
	for (const [index, state] of states.entries()) {
		const address = knownAs(state);
		if (declarations.has(address)) {
			throw new Error(
				`${product}: ${address} declared in states[${declarations.get(address)}] and states[${index}]`,
			);
		}
		declarations.set(address, index);
		addresses.set(address, state);
	}
	return [...addresses.values()];
};
