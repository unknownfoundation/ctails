// The foot: the family's one design (src/shared/build/foot.mjs), its scene Cloud Balloon's (a white cloud rising out of
// the foot into the sky's lightest band), its words the family's, filled here so the page reads the same without a
// script, and its button the page's own quiet button that opens "About this page" once the script is there.
const renderFoot = ({
	buildStamp,
	templatePath,
	siteFoot,
	scene,
	ABOUT,
	L,
	say,
	used,
}) =>
	siteFoot({
		templatePath,
		...buildStamp,
		ABOUT,
		used,
		scene,
		newTab: say("common.newTab"),
		aboutClass: " about-open",
		aboutAttributes: ' aria-haspopup="dialog" disabled',
	}).replace("&#8288;", () => L("link.wordJoiner"));

export { renderFoot };
