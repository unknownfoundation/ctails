// The heap and the document root set their dimensions before the table appears.
import { TABLE_LAYOUT } from "./page-settings.mjs";

export const DECK_BACK_COUNT = 3;
let TABLE_DIMENSIONS_STYLE, HEAP_DIMENSIONS_STYLE;

export function initializeTableDimensions() {
	const { plateBar, cardTilt, cardHeightShare, creatures, turnLight } =
		TABLE_LAYOUT;
	TABLE_DIMENSIONS_STYLE = `--laid-tilt:${cardTilt.turn}deg;--card-height-share:${cardHeightShare};--light-pool-share:${turnLight.poolHeightShare};--lantern-foot-share:${TABLE_LAYOUT.centre.lanternFootShare};--owl-speech-width:${creatures.owl.speech.width}px;--owl-speech-gap:${creatures.owl.speech.gap}px;--plate-bar-offset:${plateBar.offset}px;--rung-bar-offset:${plateBar.rungOffset}px;--bar-icon:${plateBar.icon}px;--bar-mark:${plateBar.mark}px;--bar-mark-gap:${plateBar.markGap}px`;
	HEAP_DIMENSIONS_STYLE = `--deck-arrow-size:${TABLE_LAYOUT.centre.deckArrow.size}px;--deck-arrow-travel:${TABLE_LAYOUT.centre.deckArrow.travel}px;--deck-arrow-gap:${TABLE_LAYOUT.air}px;--stacked-heap-gap:${TABLE_LAYOUT.centre.stackedGap}px`;
}

export { TABLE_DIMENSIONS_STYLE, HEAP_DIMENSIONS_STYLE };
