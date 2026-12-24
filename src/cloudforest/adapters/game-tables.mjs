// Keep game-data parsing after keyboard, loader, word and focus initialization; merging into the page entry would move it ahead of them.
// What Forest reads from its built game data and table elements.

import { GAME_DATA_ID } from "../consts/page-markup.mjs";
import { hasValidSeatPortraits } from "../engine/table-seats.mjs";
import { pageDocument } from "./board-page.mjs";

export let gameData;

export let tableSeats;

let animals;

export let readScreenClass;

export const hasValidSetupPortraits = (rows) =>
	hasValidSeatPortraits(rows, animals);

export const bindTableSeats = (elements) => {
	tableSeats = elements;
};

export const startGameTables = (readClass) => {
	gameData = JSON.parse(pageDocument.getElementById(GAME_DATA_ID).textContent);
	tableSeats = [];
	animals = gameData.animals;
	readScreenClass = readClass;
};
