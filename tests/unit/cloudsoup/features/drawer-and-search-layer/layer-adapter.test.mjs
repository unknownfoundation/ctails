import assert from "node:assert/strict";
import { it } from "node:test";
import { buildDrawerAndSearchLayers } from "../../../../../src/cloudsoup/features/drawer-and-search-layer/layer-adapter.mjs";

const stop = ({
	inert = false,
	rendered = true,
	disabled = false,
	tabIndex = 0,
} = {}) => {
	return {
		disabled,
		tabIndex,
		closest: () => (inert ? {} : null),
		getClientRects: () => (rendered ? [{}] : []),
	};
};

const adapter = (stops) =>
	buildDrawerAndSearchLayers({
		readReferenceElement: () => null,
		listReferenceElements: (selector) =>
			selector.includes(":not([disabled])")
				? stops.filter((node) => !node.disabled)
				: stops,
		layout: { isNarrow: () => false },
		topBar: { children: [] },
	});

it("leaves unrendered, inert and disabled stops out of the desktop result sequence", () => {
	const field = stop();
	const next = stop();
	const controls = [
		field,
		stop({ inert: true }),
		stop({ rendered: false }),
		stop({ disabled: true }),
		stop({ tabIndex: -1 }),
		next,
	];
	assert.deepEqual(adapter(controls).readTabStops(false), [field, next]);
});

it("leaves an inert rendered stop and an unrendered stop out of the drawer trap", () => {
	const first = stop(),
		last = stop();
	const controls = [
		first,
		last,
		stop({ inert: true }),
		stop({ rendered: false }),
	];
	assert.deepEqual(adapter(controls).readLayerStops({}), [first, last]);
});
