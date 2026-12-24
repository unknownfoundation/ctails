import {
	buildBowlLettersControls,
	buildMastheadPlacement,
	readMastheadElements,
} from "./bowl-letters-adapter.mjs";
import { bindBowlLetters } from "./bowl-letters-manager.mjs";
import { paintBowlLetters } from "./bowl-letters-view.mjs";
import { buildMastheadView } from "./masthead-view.mjs";

export { buildMastheadPlacement, buildMastheadView, readMastheadElements };

export function bindMasthead(page) {
	const masthead = page.findElement(".masthead-home");
	bindBowlLetters(buildBowlLettersControls(masthead, page), (letters) =>
		paintBowlLetters({ ...letters, masthead, pageDocument: page.pageDocument }),
	);
}
