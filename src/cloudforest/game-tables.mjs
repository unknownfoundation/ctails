// Keep game-data parsing after keyboard, loader, word and focus initialization; merging into the page entry would move it ahead of them.
// What Forest reads from its built game data and table elements.
import { pageDocument } from "./board-page.mjs";

export let gameData;
export let seats;
export const lanternLooks = { 60: "1", 30: "2", 10: "3" };
export let animals;

export let narrow;
export let readPageViewportClass;
export function bindTableSeats(elements) {
	seats = elements;
}

export function startGameTables(readClass) {
	gameData = JSON.parse(pageDocument.getElementById("game-data").textContent);
	seats = [];
	animals = gameData.animals;
	readPageViewportClass = readClass;
	narrow = {
		get matches() {
			return (
				gameData.layout.screenClasses[readPageViewportClass()]?.arrangement ===
				"stacked"
			);
		},
	};
}
