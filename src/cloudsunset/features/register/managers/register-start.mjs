import { indexRegisterCounts } from "../adapters/count-index.mjs";
import {
	connectRegisterPage,
	readRegister,
	readRegisterElements,
	readRegisterPayload,
	readRegisterSelection,
	readUnindexedRowNames,
} from "../adapters/register-page.mjs";
import { prepareRegisterDays } from "../engine/register-days.mjs";
import { foldSearchCase } from "../engine/search-matches.mjs";
import { placeDayAnnouncement } from "../views/day-announcement.mjs";
import { paintDialAvailable, revealDial } from "../views/dial-state.mjs";
import { paintSearchName } from "../views/search-results.mjs";
import { bindRegisterAddress, dayOf } from "./address.mjs";
import { bindEntryContext } from "./addressed-entry-context.mjs";
import { holdOpeningCounts } from "./counts.mjs";
import { connectDayScene, moveTo } from "./day-display.mjs";
import { bindDateDial } from "./dial-intents.mjs";
import { bindHeroOrder } from "./hero-order.mjs";
import { bindPeriodJumps } from "./period-jump.mjs";
import { initializeRegisterOrder } from "./settle-register.mjs";
import { indexRetirementQuestions } from "./web-search.mjs";

export function initializeRegister(
	settings,
	showSceneDay = () => {},
	browser = globalThis,
) {
	const { document } = browser;
	const words = readRegisterPayload(document);
	const calendar = prepareRegisterDays(words);
	const elements = readRegisterElements(document);
	for (const { row, name } of readUnindexedRowNames(elements.rows))
		paintSearchName(row, foldSearchCase(name));
	const said = placeDayAnnouncement(document);
	connectRegisterPage(
		{ ...calendar, words, params: settings.params, ...elements, said },
		browser,
	);
	connectDayScene(showSceneDay);
	holdOpeningCounts();
}

export function bindRegisterControls() {
	indexRegisterCounts();
	initializeRegisterOrder();
	indexRetirementQuestions();
	bindEntryContext();
	bindRegisterAddress();
	bindDateDial();
	bindHeroOrder();
	bindPeriodJumps();
}

export function prepareWalk(value) {
	const day = dayOf(value);
	return () => {
		if (day !== null) moveTo(day);
	};
}

export function showDial() {
	revealDial(readRegister().dial);
}

export function prepareRegisterVisibility() {
	paintDialAvailable(readRegister().root);
	return readRegisterSelection();
}
