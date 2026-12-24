import { test } from "./register-case.mjs";

export const openPreviewFixture = (
	open,
	onOpen,
	close = (page) => page?.close(),
) => {
	let page;
	test.beforeAll(async () => {
		page = await open();
		onOpen(page);
	});
	test.afterAll(async () => {
		await close(page);
	});
};
