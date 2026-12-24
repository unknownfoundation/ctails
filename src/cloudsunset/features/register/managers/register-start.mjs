import { buildRegisterCountIndex } from "../adapters/count-index.mjs";
import {
	bindRegisterPage,
	readRegister,
	readRegisterElements,
	readRegisterPayload,
	readRegisterSelection,
	readUnindexedRowNames,
} from "../adapters/register-page.mjs";
import { buildRegisterDays } from "../engine/register-days.mjs";
import { formatLowerSearchText } from "../engine/search-matches.mjs";
import { buildDayAnnouncement } from "../views/day-announcement.mjs";
import { paintDialAvailable, paintDialVisible } from "../views/dial-state.mjs";
import { paintSearchName } from "../views/search-results.mjs";
import { bindRegisterAddress, resolveAddressDay } from "./address.mjs";
import { bindEntryContext } from "./addressed-entry-context.mjs";
import { stopLiveCounts } from "./counts.mjs";
import { bindDayScene, showRegisterDay } from "./day-display.mjs";
import { bindDateDial } from "./dial-intents.mjs";
import { bindHeroOrder } from "./hero-order.mjs";
import { bindPeriodJumps } from "./period-jump.mjs";
import { startRegisterOrder } from "./settle-register.mjs";
import { buildRetirementQuestionIndex } from "./web-search.mjs";

export function startRegisterPage(
	settings,
	showSceneDay = () => undefined,
	browser = globalThis,
) {
	const { document } = browser;
	const registerPayload = readRegisterPayload(document);
	const calendar = buildRegisterDays(registerPayload);
	const elements = readRegisterElements(document);
	for (const { row, name } of readUnindexedRowNames(elements.rows))
		paintSearchName(row, formatLowerSearchText(name));
	const announcementElement = buildDayAnnouncement(document);
	bindRegisterPage(
		{
			...calendar,
			registerPayload,
			params: settings.params,
			...elements,
			announcementElement,
		},
		browser,
	);
	bindDayScene(showSceneDay);
	stopLiveCounts();
}

export function bindRegisterControls(layout, onAddressChange) {
	buildRegisterCountIndex();
	startRegisterOrder();
	buildRetirementQuestionIndex();
	bindEntryContext();
	bindRegisterAddress(onAddressChange);
	bindDateDial();
	bindHeroOrder(layout);
	bindPeriodJumps();
}

export function buildAddressedWalk(value) {
	const day = resolveAddressDay(value);
	return () => {
		if (day !== null) showRegisterDay(day);
	};
}

export function showDial() {
	paintDialVisible(readRegister().dial);
}

export function showRegisterVisibility() {
	paintDialAvailable(readRegister().root);
	return readRegisterSelection();
}
