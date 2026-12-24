// The heap and the document root set their dimensions before the table appears.
import { tableLayoutSettings } from "../content/page-settings.mjs";

let tableDimensionsStyle, heapDimensionsStyle;

export const buildTableDimensions = () => {
	const { plateBar, cardTilt, cardHeightShare, critters, turnLight } =
		tableLayoutSettings;
	tableDimensionsStyle = `--laid-tilt:${cardTilt.turn}deg;--card-height-share:${cardHeightShare};--light-pool-share:${turnLight.poolHeightShare};--lantern-foot-share:${tableLayoutSettings.centre.lanternFootShare};--owl-speech-width:${critters.owl.speech.width}px;--owl-speech-gap:${critters.owl.speech.gap}px;--plate-bar-offset:${plateBar.offset}px;--rung-bar-offset:${plateBar.rungOffset}px;--bar-icon:${plateBar.icon}px;--bar-mark:${plateBar.mark}px;--bar-mark-gap:${plateBar.markGap}px`;
	heapDimensionsStyle = `--deck-arrow-size:${tableLayoutSettings.centre.deckArrow.size}px;--deck-arrow-travel:${tableLayoutSettings.centre.deckArrow.travel}px;--deck-arrow-gap:${tableLayoutSettings.air}px;--stacked-heap-gap:${tableLayoutSettings.centre.stackedGap}px`;
};

export { heapDimensionsStyle, tableDimensionsStyle };
