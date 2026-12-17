import { browser } from "../../shared/browser-session.mjs";
import { builtAddress, PORT } from "../../shared/look/built-address.mjs";
import { openPreviewFixture } from "../../shared/preview-fixture.mjs";

export const openBalloonOwnerPreview = () => {
	let tab;
	openPreviewFixture(
		() =>
			browser(PORT, {
				settled: true,
				steady: true,
				watchConsole: true,
			}),
		(preview) => {
			tab = preview;
		},
	);

	return async (query, view, measure) => {
		await tab.load(builtAddress("cloudballoon", "index.html?" + query), view);

		const reading = await tab.js("(" + measure.toString() + ")()");
		if (reading === undefined || tab.errors().length)
			throw new Error(query + ": " + JSON.stringify(tab.errors()));

		return reading;
	};
};
