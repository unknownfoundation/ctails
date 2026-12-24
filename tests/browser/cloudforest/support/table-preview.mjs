import assert from "node:assert/strict";
import { loadPreviewPage } from "../../shared/support/load-preview-page.mjs";
import { openPreviewFixture } from "../../shared/support/preview-fixture.mjs";
import { openTable } from "./table-page.mjs";

export const openTablePreview = (onOpen) =>
	openPreviewFixture(
		() => loadPreviewPage(process.env.FOREST_BROWSER_PORT),
		onOpen,
	);

export const openTableReview = () => {
	let page;
	openTablePreview((preview) => {
		page = preview;
	});
	return {
		open: (query, width) => openTable({ page, query, width }),
		read: (measure, ...args) =>
			page.js(`(${measure})(...${JSON.stringify(args)})`),
	};
};

export const runTableReviewAtWidths = () => {
	let page;
	openTablePreview((preview) => {
		page = preview;
	});
	const open = async (query, width) => {
		await openTable({ page, query, width });
		await page.settle();
	};
	const read = (measure, ...args) =>
		page.js(`(${measure})(...${JSON.stringify(args)})`);
	return (observe) => async () => {
		for (const width of [360, 1440]) {
			await observe(width, { page, open, read });
			assert.deepEqual(page.errors(), []);
		}
	};
};
