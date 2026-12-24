// Registered addresses, fake pages and readiness probes that the registered visibility tests share.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { Script } from "node:vm";
import { forestStateLabels } from "../forest-state-labels.mjs";

export const PRODUCT = "cloudsoup";

const FOREST_LABELS = forestStateLabels(
	fileURLToPath(new URL("../../../../../../", import.meta.url)),
);

export const STORAGE = "cloudsoup/storage/index.html";

export const painted = { closest: () => null, checkVisibility: () => true };

export const inDocument = (
	operation,
	{ elements, list = {}, ids = {}, expectedError, ...state },
	...args
) => {
	const document = {
		querySelector: (selector) => elements[selector] ?? null,
		querySelectorAll: (selector) => list[selector] ?? [],
		getElementById: (id) => ids[id] ?? null,
		...state,
	};
	const run = new Script(`(${operation})`).runInNewContext({
		document,
		URL,
		decodeURIComponent,
		location: state.location,
		CSS: { escape: (value) => value },
	});
	if (expectedError) {
		assert.throws(() => run(...args), expectedError);
		return false;
	}
	let result;
	assert.doesNotThrow(() => {
		result = run(...args);
	}, "The address predicate should report a decision");
	return result;
};

export const buildForestAt =
	(operation) =>
	(
		address,
		{
			screen = "play",
			elements = {},
			list,
			opening = false,
			scripted = true,
		} = {},
	) => {
		return inDocument(
			operation,
			{
				elements: {
					main: { dataset: { screen } },
					"#game-data": {
						textContent: JSON.stringify({
							shared: {
								owlVariants: {
									"ended.decks-spent": ["The last deck ran out."],
								},
							},
						}),
					},
					...elements,
				},
				list,
				documentElement: {
					classList: {
						contains: (name) =>
							name === "script-ready" ? scripted : name === "unrelated",
					},
					hasAttribute: (name) => name === "data-opening-table" && opening,
				},
			},
			{
				product: "cloudforest",
				address,
				phone: true,
				forestLabels: FOREST_LABELS,
			},
		);
	};
