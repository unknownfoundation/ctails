import { MASTHEAD_HOME } from "../../consts/page-selectors.mjs";
import {
	buildBowlLettersControls,
	readMastheadElements,
} from "./masthead-adapter.mjs";
import { bindBowlLetters } from "./bowl-letters-manager.mjs";
import { paintBowlLetters } from "./views/bowl-letters-view.mjs";
import { buildMastheadPlacement } from "./views/masthead-view.mjs";

export { buildMastheadPlacement, readMastheadElements };

export const bindMasthead = (page) => {
	const masthead = page.readReferenceElement(MASTHEAD_HOME);
	bindBowlLetters(buildBowlLettersControls(masthead, page), (letters) =>
		paintBowlLetters({ ...letters, masthead, pageDocument: page.pageDocument }),
	);
};
