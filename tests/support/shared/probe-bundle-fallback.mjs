// A page's first inline script run against a stand-in document, and the failure of one of the page's scripts reported to it as a browser reports it.
import { runInNewContext } from "node:vm";

/**
 * @param {string} earlyScript the text of the page's first inline script
 * @param {object} documentElement the stand-in for the page's root element
 * @returns {{ listeners: {type: string, isCapture: boolean}[], failScript: (attributes: Record<string, string>) => void }}
 */
export const probeBundleFallback = (earlyScript, documentElement) => {
	const listeners = [];
	const document = {
		documentElement,
		addEventListener: (type, listener, isCapture) =>
			listeners.push({ type, listener, isCapture }),
	};
	runInNewContext(earlyScript, {
		document,
		location: { search: "" },
		URLSearchParams,
	});
	return {
		listeners: listeners.map(({ type, isCapture }) => ({ type, isCapture })),
		failScript: (attributes) => {
			for (const { listener } of listeners)
				listener({
					target: { hasAttribute: (name) => Object.hasOwn(attributes, name) },
				});
		},
	};
};
