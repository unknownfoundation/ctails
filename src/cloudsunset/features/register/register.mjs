// The site starts and builds the register through this entry.
import {
	prepareCardDays,
	prepareCardFacts,
	prepareCitations,
	prepareReplacement,
	prepareRowDate,
	prepareRowIdentity,
	resolveSearchReplacement,
} from "./engine/entry-details.mjs";
import {
	resolveDateWordKey,
	resolveKeyDay,
	resolveStatusOnDay,
} from "./engine/entry-status.mjs";
import {
	listAheadPeriods,
	listQuarterTicks,
	resolveSortName,
	sortNewestFirst,
} from "./engine/periods.mjs";
import {
	closedYearId,
	endedYearId,
	resolveRegisterOnDay,
	summarizeAheadVersions,
	versionYearId,
} from "./engine/register-day.mjs";
import { resolvePeriodSoon, resolveSoonStep } from "./engine/urgency.mjs";
import { openFromHash } from "./managers/address.mjs";
import { markCountsLive } from "./managers/counts.mjs";
import { showOpeningDay } from "./managers/day-display.mjs";
import { bindRegisterFocus } from "./managers/focus.mjs";
import {
	bindRegisterControls,
	initializeRegister,
	prepareRegisterVisibility,
	prepareWalk,
	showDial,
} from "./managers/register-start.mjs";
import { bindEntryDisclosure } from "./managers/row-disclosure.mjs";
import {
	applyAddressedSearch,
	bindRegisterSearch,
	landAddressedSearch,
} from "./managers/search-filter.mjs";
import { renderDateDial } from "./views/date-dial.mjs";
import { renderEntryCardView } from "./views/entry-card.mjs";
import { renderEntryContext } from "./views/entry-context.mjs";
import {
	renderGroupHead,
	renderQuarters,
	renderSchedules,
	renderSince,
	renderVersions,
	renderYears,
} from "./views/entry-groups.mjs";
import { renderEntryRow } from "./views/entry-row.mjs";
import { renderNextToGo } from "./views/next-to-go.mjs";
import { renderSoonKey, renderTiles } from "./views/period-tiles.mjs";
import { renderSearch } from "./views/search.mjs";
import { renderShutDownLine } from "./views/shut-down-line.mjs";
import { renderTimeRuler } from "./views/time-ruler.mjs";

export {
	applyAddressedSearch,
	bindEntryDisclosure,
	bindRegisterControls,
	bindRegisterFocus,
	bindRegisterSearch,
	closedYearId,
	endedYearId,
	initializeRegister,
	landAddressedSearch,
	listAheadPeriods,
	listQuarterTicks,
	markCountsLive,
	openFromHash,
	prepareCardDays,
	prepareCardFacts,
	prepareCitations,
	prepareRegisterVisibility,
	prepareReplacement,
	prepareRowDate,
	prepareRowIdentity,
	prepareWalk,
	renderDateDial,
	renderEntryCardView,
	renderEntryContext,
	renderEntryRow,
	renderGroupHead,
	renderNextToGo,
	renderQuarters,
	renderSchedules,
	renderSearch,
	renderShutDownLine,
	renderSince,
	renderSoonKey,
	renderTiles,
	renderTimeRuler,
	renderVersions,
	renderYears,
	resolveDateWordKey,
	resolveKeyDay,
	resolvePeriodSoon,
	resolveRegisterOnDay,
	resolveSearchReplacement,
	resolveSoonStep,
	resolveSortName,
	resolveStatusOnDay,
	showDial,
	showOpeningDay,
	sortNewestFirst,
	summarizeAheadVersions,
	versionYearId,
};
