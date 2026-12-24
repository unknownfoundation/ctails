// keeps About closed while the active table blocks reading.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startBoardPage } from "../../../../../src/cloudforest/adapters/board-page.mjs";
import { bindSoundCues } from "../../../../../src/cloudforest/adapters/sound-cues.mjs";
import {
	bindAbout,
	showAboutSheet,
	startAboutSheet,
} from "../../../../../src/cloudforest/features/about/about-sheet.mjs";
import { builtDocument } from "../../../../fixtures/shared/built-document.mjs";

it("keeps About closed while the active table blocks reading", (test) => {
	const page = builtDocument(
		'<html><body><main id="main"><button class="fam-sound">Sound</button><button data-opens="about"></button><div id="table"></div><dialog id="about"><h2>About</h2><button data-do="close"></button></dialog></main></body></html>',
	);
	const dialog = page.getElementById("about");
	page.documentElement.classList.replace = () => undefined;
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	test.after(() => Reflect.deleteProperty(globalThis, "window"));
	globalThis.document = page;
	globalThis.window = new EventTarget();
	startBoardPage({ params: {} });
	bindSoundCues();
	let blocked = true;
	bindAbout({
		isOpeningBlocked: () => blocked,
	});
	startAboutSheet();
	showAboutSheet();
	assert.equal(dialog.open, false);
	blocked = false;
	showAboutSheet();
	assert.equal(dialog.open, true);
});
