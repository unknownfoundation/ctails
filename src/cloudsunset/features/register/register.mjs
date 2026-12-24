// The site starts and builds the register through this entry.
import { renderDayAnnouncement } from "./views/day-announcement.mjs";
import {
	REGISTER_WORDS_ID,
	NOW_ATTRIBUTE,
	ROWS_CLASS,
	DAYS_LEFT_CLASS,
	SECTION_CLASS,
} from "./consts/register-selectors.mjs";
import { readGroupDrawings } from "./adapters/register-page.mjs";
import {
	buildCardDays,
	buildEntryCategoryFacts,
	buildCitations,
	buildReplacement,
	buildRowDate,
	buildRowIdentity,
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
	listNewestFirst,
} from "./engine/periods.mjs";
import {
	buildClosedYearId,
	buildEndedYearId,
	resolveRegisterOnDay,
	buildAheadVersionSummary,
	buildVersionYearId,
} from "./engine/register-day.mjs";
import {
	resolvePeriodUrgencyStep,
	resolveEndUrgency,
	hasDaysLeft,
} from "./engine/urgency.mjs";
import { showAddressedEntry } from "./managers/address.mjs";
import { startLiveCounts } from "./managers/counts.mjs";
import { showOpeningDay } from "./managers/day-display.mjs";
import { bindRegisterFocus } from "./managers/focus.mjs";
import {
	bindRegisterControls,
	startRegisterPage,
	showRegisterVisibility,
	buildAddressedWalk,
	showDial,
} from "./managers/register-start.mjs";
import { bindEntryDisclosure } from "./managers/row-disclosure.mjs";
import {
	applyAddressedSearch,
	bindRegisterSearch,
	applyAddressedSearchLanding,
} from "./managers/search-filter.mjs";
import { renderDateDial } from "./views/date-dial.mjs";
import { renderEntryCardView } from "./views/entry-card.mjs";
import { renderEntryContext } from "./views/entry-context.mjs";
import {
	renderSectionHead,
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
	buildClosedYearId,
	buildEndedYearId,
	startRegisterPage,
	applyAddressedSearchLanding,
	listAheadPeriods,
	listQuarterTicks,
	startLiveCounts,
	showAddressedEntry,
	buildCardDays,
	buildEntryCategoryFacts,
	buildCitations,
	showRegisterVisibility,
	buildReplacement,
	buildRowDate,
	buildRowIdentity,
	buildAddressedWalk,
	readGroupDrawings,
	renderDateDial,
	renderDayAnnouncement,
	renderEntryCardView,
	renderEntryContext,
	renderEntryRow,
	renderSectionHead,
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
	resolvePeriodUrgencyStep,
	resolveRegisterOnDay,
	resolveSearchReplacement,
	resolveEndUrgency,
	hasDaysLeft,
	resolveSortName,
	resolveStatusOnDay,
	showDial,
	showOpeningDay,
	listNewestFirst,
	buildAheadVersionSummary,
	buildVersionYearId,
	REGISTER_WORDS_ID,
	NOW_ATTRIBUTE,
	ROWS_CLASS,
	DAYS_LEFT_CLASS,
	SECTION_CLASS,
};
