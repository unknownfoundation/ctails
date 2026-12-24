// The foot: the family's one design (src/shared/build/foot.mjs), its scene Cloud Balloon's (a white cloud rising out of
// the foot into the sky's lightest band), its words the family's, filled here so the page reads the same without a
// script, and its button the page's own quiet button that opens "About this page" once the script is there.
import {
	renderFoot as siteFoot,
	renderFootScene,
} from "../../../shared/build/foot.mjs";
import { ABOUT, L, say, used } from "../../pages/locales.mjs";
import { drawing } from "../../pages/drawings.mjs";

const renderFoot = (buildStamp, templatePath) =>
	siteFoot({
		templatePath,
		...buildStamp,
		ABOUT,
		used,
		scene: renderFootScene(drawing("foot-scene")),
		newTab: say("common.newTab"),
		aboutClass: " about-open",
		aboutAttributes: ' aria-haspopup="dialog" disabled',
	}).replace("&#8288;", () => L("link.wordJoiner"));

export { renderFoot };
