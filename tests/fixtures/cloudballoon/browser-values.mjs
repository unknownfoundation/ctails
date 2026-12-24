import { gzipSync } from "node:zlib";
import { writeQuizPageBindings } from "../../../src/cloudballoon/adapters/page-elements.mjs";
import { readQuizElements } from "../../../src/cloudballoon/features/quiz/quiz.mjs";

export const gzip = (value) =>
	gzipSync(JSON.stringify(value)).toString("base64");

export const supplyGlobals = (test, values) => {
	for (const [name, value] of Object.entries(values)) {
		const previous = Object.getOwnPropertyDescriptor(globalThis, name);
		Object.defineProperty(globalThis, name, {
			value,
			configurable: true,
			writable: true,
		});
		test.after(() => {
			if (previous) Object.defineProperty(globalThis, name, previous);
			else delete globalThis[name];
		});
	}
};

export const supplyQuizDocument = (
	test,
	{
		nodes = {},
		lists = {},
		words = {},
		rules = {},
		query = "",
		documentElement = {},
		css = {},
		motionPreference = "full",
		window = {},
		globals = {},
	} = {},
) => {
	const document = {
		documentElement,
		querySelector(selector) {
			if (selector === "#script-words")
				return { textContent: JSON.stringify(words) };
			if (selector === "#rules") return { textContent: JSON.stringify(rules) };
			return nodes[selector] ?? null;
		},
		querySelectorAll(selector) {
			return lists[selector] ?? [];
		},
	};
	supplyGlobals(test, {
		document,
		window,
		getComputedStyle: () => ({
			...css,
			getPropertyValue: (name) =>
				name === "--motion-preference"
					? motionPreference
					: (css.getPropertyValue?.(name) ?? ""),
		}),
		...globals,
	});
	writeQuizPageBindings(
		{
			params: {
				state: "state",
				area: "area",
				dialog: "dialog",
				time: "time",
				notice: "notice",
			},
			reviewQuery: new URLSearchParams(query),
		},
		readQuizElements,
	);
	return document;
};
