import { expect } from "@playwright/test";

// Refuse storage in a normal origin, preserving the other browser capabilities.
export const openPageWithRefusedStorage = async (page, address) => {
	const errors = [];
	page.on("pageerror", (error) => errors.push(error.message));
	await page.addInitScript(() => {
		const names = ["localStorage", "sessionStorage"];
		const stores = names.map((name) => window[name]);
		for (const name of names) {
			Object.defineProperty(window, name, {
				configurable: true,
				get() {
					throw new DOMException("Storage denied", "SecurityError");
				},
			});
		}
		// Keep only a read-only count of the actual stores for the test's persistence assertion.
		Object.defineProperty(window, "readRefusedStorageCounts", {
			value: () => stores.map((store) => store.length),
		});
	});
	const expectRefusedAndEmpty = async () => {
		const observed = await page.evaluate(() => ({
			refusals: ["localStorage", "sessionStorage"].map((name) => {
				try {
					return window[name] ? "available" : "missing";
				} catch (error) {
					return error.name;
				}
			}),
			stored: window.readRefusedStorageCounts(),
		}));
		expect(observed).toEqual({
			refusals: ["SecurityError", "SecurityError"],
			stored: [0, 0],
		});
	};
	await page.goto(address);
	await expectRefusedAndEmpty();
	return { errors, expectRefusedAndEmpty };
};
