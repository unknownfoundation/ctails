// The foot: the family's one design (scripts/build/foot.mjs), its scene Cloud Balloon's (a white cloud rising out of
// the foot into the sky's lightest band), its words the family's, filled here so the page reads the same without a
// script, and its button the page's own quiet button that opens "About this page" once the script is there.
import { foot as siteFoot, sceneOf } from "../../../../scripts/build/foot.mjs";
import { ABOUT, L, T, used } from "../../pages/locales.mjs";
import { drawing } from "../../pages/drawings.mjs";

const renderFoot = (buildStamp) =>
	siteFoot({
		...buildStamp,
		ABOUT,
		used,
		scene: sceneOf(drawing("foot-scene")),
		newTab: T("common.newTab"),
		aboutClass: " about-open",
		aboutAttrs: ' aria-haspopup="dialog" disabled',
	}).replace("&#8288;", () => L("link.wordJoiner"));

export { renderFoot };
