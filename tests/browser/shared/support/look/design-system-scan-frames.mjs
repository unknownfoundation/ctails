import assert from "node:assert/strict";
import { waitForDesignSystemDocument } from "./design-system-specimen-clip.mjs";

// Pin only the current scan group through the design system observer itself.
// The design system continues to lazily load and release other specimens.
export const installDesignSystemScanMaterializer = () => {
	const NativeObserver = window.IntersectionObserver;
	window.IntersectionObserver = class extends NativeObserver {
		constructor(callback, options) {
			const visible = new Set();
			let pinned = new Set();
			super((entries, observer) => {
				for (const entry of entries) {
					if (entry.isIntersecting) visible.add(entry.target);
					else visible.delete(entry.target);
				}
				callback(
					entries.filter(({ target }) => !pinned.has(target)),
					observer,
				);
			}, options);
			if (!options?.root?.matches(".grid")) return;
			window.addEventListener("design-system-scan-group", (event) => {
				const next = new Set(
					event.detail.map((id) =>
						document.querySelector(`iframe[data-frame="${id}"]`),
					),
				);
				const entries = [];
				for (const target of pinned)
					if (!(next.has(target) || visible.has(target)))
						entries.push({ target, isIntersecting: false });
				for (const target of next)
					if (!target.srcdoc) entries.push({ target, isIntersecting: true });
				pinned = next;
				callback(entries, this);
			});
		}
	};
};

export const frameSelector = (id) => `iframe[data-frame="${id}"]`;

export const scanDesignSystemFrames = async ({ page, ids, width, scan }) => {
	const emptyBefore = await page.evaluate((group) => {
		const empty = group.filter(
			(id) => !document.querySelector(`iframe[data-frame="${id}"]`).srcdoc,
		);
		window.dispatchEvent(
			new CustomEvent("design-system-scan-group", { detail: group }),
		);
		return empty;
	}, ids);
	const documents = [];
	try {
		for (const id of ids) {
			const element = await page.locator(frameSelector(id)).elementHandle();
			try {
				const frame = await element.contentFrame();
				assert.ok(frame, `design system frame ${id} did not load`);
				documents.push([id, await waitForDesignSystemDocument(frame, width)]);
			} finally {
				await element.dispose();
			}
		}
		const violations = await scan();
		const completed = [];
		for (const [id, document] of documents) {
			const [count, hasSpecimen] = await document.evaluate((child) => [
				window.__designSystemAxeScans ?? 0,
				Boolean(
					child === window.document &&
						child.querySelector("#specimen")?.childElementCount,
				),
			]);
			completed.push([id, count, hasSpecimen]);
		}
		return { violations, completed, emptyBefore };
	} finally {
		for (const [, document] of documents) await document.dispose();
		await page.evaluate(() =>
			window.dispatchEvent(
				new CustomEvent("design-system-scan-group", { detail: [] }),
			),
		);
	}
};
