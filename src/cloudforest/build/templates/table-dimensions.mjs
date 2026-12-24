// The heap and the document root set their dimensions before the table appears.
import { tableLayout } from "../content/page-settings.mjs";

export const DECK_BACK_COUNT = 3;
let tableDimensionsStyle, heapDimensionsStyle;

export function startTableDimensions() {
	const { plateBar, cardTilt, cardHeightShare, creatures, turnLight } =
		tableLayout;
	tableDimensionsStyle = `--laid-tilt:${cardTilt.turn}deg;--card-height-share:${cardHeightShare};--light-pool-share:${turnLight.poolHeightShare};--lantern-foot-share:${tableLayout.centre.lanternFootShare};--owl-speech-width:${creatures.owl.speech.width}px;--owl-speech-gap:${creatures.owl.speech.gap}px;--plate-bar-offset:${plateBar.offset}px;--rung-bar-offset:${plateBar.rungOffset}px;--bar-icon:${plateBar.icon}px;--bar-mark:${plateBar.mark}px;--bar-mark-gap:${plateBar.markGap}px`;
	heapDimensionsStyle = `--deck-arrow-size:${tableLayout.centre.deckArrow.size}px;--deck-arrow-travel:${tableLayout.centre.deckArrow.travel}px;--deck-arrow-gap:${tableLayout.air}px;--stacked-heap-gap:${tableLayout.centre.stackedGap}px`;
}

export { tableDimensionsStyle, heapDimensionsStyle };
