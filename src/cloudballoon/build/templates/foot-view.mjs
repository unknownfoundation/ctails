// The foot: the family's one design (src/shared/build/foot.mjs), its scene Cloud Balloon's (a white cloud rising out of
// the foot into the sky's lightest band), its words the family's, filled here so the page reads the same without a
// script, and its button the page's own quiet button that opens "About this page" once the script is there.
const renderBalloonFoot = ({
	buildStamp,
	presentation,
	siteFoot,
	scene,
	aboutWords,
	renderLabelledWord,
	formatWord,
	used,
}) =>
	siteFoot({
		presentation,
		...buildStamp,
		aboutWords,
		recordWord: (key) => {
			used.add(key);
		},
		scene,
		newTab: formatWord("common.newTab"),
		aboutClass: " about-open",
		aboutAttributes: ' aria-haspopup="dialog" disabled',
	}).replace("&#8288;", () => renderLabelledWord("link.wordJoiner"));

export { renderBalloonFoot };
