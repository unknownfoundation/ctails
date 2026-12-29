// Startup reads the embedded catalogue before enabling the offered rows.

import { world } from "../../../adapters/page-elements.mjs";
import { readCatalogue } from "../adapters/catalogue-reader.mjs";
import { paintQuizScreen } from "../views/screen.mjs";
import { startQuizVisit } from "./quiz-visit.mjs";

export const showQuizHome = () => paintQuizScreen(world, "home");

export const startVisit = async ({
	requestedLength,
	origin = window,
	showOpening = showQuizHome,
} = {}) => {
	startQuizVisit(await readCatalogue(), { requestedLength, origin });
	return showOpening();
};
