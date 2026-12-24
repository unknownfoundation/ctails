import assert from "node:assert/strict";
import { sleep } from "../../shared/support/browser-session.mjs";

const SOURCE_POLL_MS = 25;

const SOURCE_WAIT_MS = 2000;

const SOURCE_PROBE = "about:blank#sunset-source-activation";

const checkSourceActivation = async ({
	page: _page,
	tab,
	entry,
	destinations,
}) => {
	for (const [index, address] of destinations.entries()) {
		const control =
			"document.getElementById(" +
			JSON.stringify(entry) +
			")" +
			'.querySelectorAll(".card .source-link:not([data-web-search])")[' +
			index +
			"]";
		const original = await tab.js(`${control}?.getAttribute("href")`);
		const targets = async () => {
			const response = await tab.send("Target.getTargets");
			assert.ok(
				response.targetInfos,
				response.message ?? "N122 Chrome returned no tabs",
			);
			return response.targetInfos;
		};
		const existing = new Set(
			(await targets()).map((target) => target.targetId),
		);
		// Exercise the native new-tab navigation with an inert destination. The source address was
		// inspected before the press, so the register never has to request an external page.
		await tab.js(
			`${control}.setAttribute("href", ${JSON.stringify(SOURCE_PROBE)})`,
		);
		try {
			assert.ok(
				await tab.press(control),
				"N122 the source control can be pressed",
			);
			let opened;
			for (
				let elapsed = 0;
				elapsed < SOURCE_WAIT_MS && !opened;
				elapsed += SOURCE_POLL_MS
			) {
				opened = (await targets()).find(
					(target) =>
						!existing.has(target.targetId) && target.url === SOURCE_PROBE,
				);
				if (!opened) await sleep(SOURCE_POLL_MS);
			}
			assert.ok(
				opened,
				`N122 pressing the source control opens a new tab for ${address}`,
			);
			const closed = await tab.send("Target.closeTarget", {
				targetId: opened.targetId,
			});
			assert.equal(closed.success, true, "N122 the probe tab closes");
		} finally {
			await tab.js(
				`${control}.setAttribute("href", ${JSON.stringify(original)})`,
			);
		}
	}
};

export { checkSourceActivation };
