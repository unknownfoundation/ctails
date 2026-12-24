// Keep game-data parsing after keyboard, loader, word and focus initialization; merging into the page entry would move it ahead of them.
// What Forest reads from its built game data and table elements.
import { GAME_DATA_ID } from "./consts/page-markup.mjs";
import { pageDocument } from "./board-page.mjs";

export let gameData;
export let tableSeats;
export const lanternLooks = { 60: "1", 30: "2", 10: "3" };
export let animals;

export let stackedArrangement;
export let readScreenClass;
export function bindTableSeats(elements) {
	tableSeats = elements;
}

export function startGameTables(readClass) {
	gameData = JSON.parse(pageDocument.getElementById(GAME_DATA_ID).textContent);
	tableSeats = [];
	animals = gameData.animals;
	readScreenClass = readClass;
	stackedArrangement = {
		get matches() {
			return (
				gameData.layout.screenClasses[readScreenClass()]?.arrangement ===
				"stacked"
			);
		},
	};
}
