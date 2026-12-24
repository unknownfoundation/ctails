import { buildRegisterCountIndex } from "../adapters/count-index.mjs";
import {
	bindRegisterPage,
	readRegister,
	readRegisterElements,
	readRegisterPayload,
	readRegisterSelection,
	readUnindexedRowNames,
} from "../adapters/register-page.mjs";
import { buildRegisterCalendar } from "../engine/register-calendar.mjs";
import { paintDialAvailable, paintDialVisible } from "../views/dial-state.mjs";
import { paintSearchName } from "../views/search-results.mjs";
import { bindRegisterAddress, resolveAddressDay } from "./address.mjs";
import { bindDayScene, showRegisterDay } from "./day-display.mjs";
import { bindDateDial } from "./dial-intents.mjs";
import { bindEntryContext } from "./entry-context.mjs";
import { bindHeroOrder } from "./hero-order.mjs";
import { bindPeriodJumps } from "./period-jump.mjs";
import { startRegisterOrder } from "./settle-register.mjs";
import { buildRetirementQuestionIndex } from "./web-search.mjs";

export const startRegisterPage = (
	settings,
	showSceneDay,
	browser = globalThis,
) => {
	const { document } = browser;
	const registerPayload = readRegisterPayload(document);
	const calendar = buildRegisterCalendar(registerPayload);
	const elements = readRegisterElements(document);
	for (const { row, name } of readUnindexedRowNames(elements.rows))
		paintSearchName(row, name.toLowerCase());
	bindRegisterPage(
		{
			...calendar,
			registerPayload,
			params: settings.params,
			...elements,
		},
		browser,
	);
	bindDayScene(showSceneDay);
};

export const bindRegisterControls = (layout, onAddressChange) => {
	buildRegisterCountIndex();
	startRegisterOrder();
	buildRetirementQuestionIndex();
	bindEntryContext();
	bindRegisterAddress(onAddressChange);
	bindDateDial();
	bindHeroOrder(layout);
	bindPeriodJumps();
};

export const buildAddressedWalk = (value) => {
	const day = resolveAddressDay(value);
	return () => {
		if (day !== null) showRegisterDay(day);
	};
};

export const showDial = () => {
	paintDialVisible(readRegister().dial);
};

export const showRegisterVisibility = () => {
	paintDialAvailable(readRegister().root);
	return readRegisterSelection();
};
