// Keep game-data parsing after keyboard, loader, word and focus initialization; merging into the page entry would move it ahead of them.
// What Forest reads from its built game data and table elements.
import { pageDocument, root } from "./board-page.mjs";

export let gameData;
export let seats;
export const LANTERN_LOOKS = { 60: "1", 30: "2", 10: "3" };
export let ANIMALS;

export let narrow;
export function bindTableSeats(elements) {
	seats = elements;
}

export function initializeGameTables() {
	gameData = JSON.parse(pageDocument.getElementById("game-data").textContent);
	seats = [];
	ANIMALS = gameData.animals;
	narrow = {
		get matches() {
			return (
				root.dataset.screenClass === gameData.layout.screenBounds.phone.name
			);
		},
	};
}
