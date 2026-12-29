// Cloud Balloon's foot carries a white cloud on the band of sky behind it, on every screen: where the band took the colour
// of the cloud, the emblem broke into slivers (the summit result).
// Usage:
import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { browser } from "../../shared/support/browser-session.mjs";
import {
	PORT,
	VIEWS,
	builtAddress,
} from "../../shared/support/look/built-pages.mjs";
import { openPreviewFixture } from "../../shared/support/preview-fixture.mjs";

const SCREENS = [
	"index.html",
	"index.html?screen=report",
	"index.html?screen=report&earlier-answers=all-right",
];

const readEmblem = () => {
	const scene = document.querySelector(".foot-scene");
	const cloud = [...scene.querySelectorAll("path")].at(-1);
	return {
		band: getComputedStyle(scene).backgroundColor,
		cloud: getComputedStyle(cloud).fill,
		height: scene.getBoundingClientRect().height,
	};
};

let tab;
openPreviewFixture(
	() => browser(PORT, { settled: true, steady: true }),
	(preview) => {
		tab = preview;
	},
);

test.describe("The cloud of the foot of Cloud Balloon", () => {
	const createNotColourBandStandsCase =
		({ screen, view }) =>
		async () => {
			assert.ok(await tab.load(builtAddress("cloudballoon", screen), view));
			const emblem = await tab.js(`(${readEmblem.toString()})()`);
			assert.ok(emblem.height > 0, "the foot shows its scene");
			assert.equal(emblem.cloud, "rgb(255, 255, 255)");
			assert.notEqual(emblem.band, emblem.cloud);
		};
	for (const view of VIEWS) {
		for (const screen of SCREENS) {
			test(
				`is not the colour of the band it stands on, on ${screen} at ${view.width}`,
				createNotColourBandStandsCase({ screen, view }),
			);
		}
	}
});
