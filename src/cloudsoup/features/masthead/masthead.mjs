import { connectBowlLetters } from "./bowl-letters-adapter.mjs";
import { bindBowlLetters } from "./bowl-letters-manager.mjs";
import { paintBowlLetters } from "./bowl-letters-view.mjs";
import { createMastheadView } from "./masthead-view.mjs";

export { createMastheadView };

export function bindMasthead(page) {
	const masthead = page.$(".mh-home");
	bindBowlLetters(connectBowlLetters(masthead, page), (letters) =>
		paintBowlLetters({ ...letters, masthead, pageDocument: page.pageDocument }),
	);
}
