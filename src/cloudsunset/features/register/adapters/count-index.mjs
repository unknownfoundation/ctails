// Bind the register rows, dates and count targets once; the day model consumes the indexed records.

import {
	NO_VERSIONS_AHEAD_GROUP,
	SECTION_END_DATE_SET,
	SECTION_SHUT_DOWN,
	VERSION_PERIOD_AHEAD,
} from "../../../consts/register-vocabulary.mjs";
import { readYear } from "../../../engine/calendar.mjs";
import {
	DATE_LABEL,
	DAYS_LEFT_CLASS,
	ENTRY_GROUP,
	ENTRY_GROUP_WHEN,
	GONE_BY,
	MAIN_ENTRY_GROUPS,
	NEXT_NAME,
	NOW_SELECTOR,
	ROW_ITEMS,
	ROW_WHEN,
	ROWS,
	ROWS_SHOWN,
	VERSION_SECTION,
} from "../consts/register-selectors.mjs";
import { readRegister, readRegisterBrowser } from "./register-page.mjs";

let counts;

// the sub-groups whose rows the day moves, each with the rows it holds at the build's day: the quarters of End date
// set, the years of Shut down, and Version deadlines' rows ahead and its years
const readEntryGroups = (document, selector, calculateDayIndex) =>
	[...document.querySelectorAll(selector)].map((section) => ({
		section,
		id: section.id,
		isYear: Boolean(section.dataset.year),
		list: section.querySelector(ROWS),
		records: [...section.querySelectorAll(ROW_ITEMS)]
			.filter((listItem) => listItem.firstElementChild.dataset.end)
			.map((listItem) => {
				const row = listItem.firstElementChild;
				return {
					listItem,
					id: row.id,
					end: calculateDayIndex(row.dataset.end),
					endYear: readYear(row.dataset.end),
					name: row.dataset.name,
				};
			}),
	}));

const readFirstPeriodLabel = (periods, groups) => {
	const first = groups.find((group) => group.reachesBack);
	const target = periods
		.find((period) => period.id === first.id)
		.section.querySelector(ENTRY_GROUP_WHEN);
	return { target, original: target.innerHTML };
};

export const readRegisterCounts = () => counts;

export const readShownRows = (scope) => scope.querySelectorAll(ROWS_SHOWN);

export const readDayLabel = (time) => time.parentElement.dataset.label;

export const buildRegisterCountIndex = () => {
	const { document } = readRegisterBrowser();
	const { groups, calculateDayIndex } = readRegister();
	const dated = [...document.querySelectorAll("[data-end]")].map((element) => ({
		element,
		end: calculateDayIndex(element.dataset.end),
		isInNextList: Boolean(element.closest(".next-list")),
		id: element.querySelector(NEXT_NAME)?.getAttribute("href").slice(1),
		days: element.querySelector(`.${DAYS_LEFT_CLASS}`),
		label: element.querySelector(`${ROW_WHEN} ${DATE_LABEL}`),
	}));
	const nextNone = document.querySelector(".next-none");
	const goneBy = document.querySelector(GONE_BY);
	const goneByList = goneBy.querySelector(ROWS);
	const goneByWords = goneBy.querySelector(".gone-by-words");
	const periods = readEntryGroups(
		document,
		`#${SECTION_END_DATE_SET} ${ENTRY_GROUP}`,
		calculateDayIndex,
	);
	const endedYearGroups = readEntryGroups(
		document,
		`#${SECTION_SHUT_DOWN} ${ENTRY_GROUP}`,
		calculateDayIndex,
	);
	const versionEntryGroups = readEntryGroups(
		document,
		`${VERSION_SECTION} ${ENTRY_GROUP}`,
		calculateDayIndex,
	);
	const entryGroups = [...periods, ...endedYearGroups];
	const entryRecords = entryGroups.flatMap((entryGroup) => entryGroup.records);
	const versionRecords = versionEntryGroups.flatMap(
		(entryGroup) => entryGroup.records,
	);
	const datedRecords = Object.freeze({ entryRecords, versionRecords });
	const registerRows = new Map(
		[...entryRecords, ...versionRecords].map((record) => [record.id, record]),
	);
	const cells = [...document.querySelectorAll(".cell[data-group]")].map(
		(element) => {
			const when = element.querySelector(".cell-when");
			return {
				element,
				group: groups.find(
					(candidate) => candidate.id === element.dataset.group,
				),
				countElement: element.querySelector(".cell-count"),
				when,
				ownWhen: when.innerHTML,
				verb: element.querySelector(".cell-in"),
			};
		},
	);
	// each quarter's plate with its period, which gives the plate its step
	const periodPlates = periods.map((entryGroup) => ({
		element: entryGroup.section,
		group: groups.find((candidate) => candidate.id === entryGroup.section.id),
	}));
	const countSet = [...document.querySelectorAll('[data-count="gone"]')];
	const nowTexts = [...document.querySelectorAll(NOW_SELECTOR)];
	const allEntryGroups = [...document.querySelectorAll(MAIN_ENTRY_GROUPS)];
	counts = Object.freeze({
		dated,
		nextNone,
		goneBy,
		goneByList,
		goneByWords,
		periods,
		entryGroups,
		datedRecords,
		registerRows,
		versionsAhead: versionEntryGroups.find(
			(entryGroup) => entryGroup.id === VERSION_PERIOD_AHEAD,
		),
		versionYears: versionEntryGroups.filter((entryGroup) => entryGroup.isYear),
		cells,
		periodPlates,
		countSet,
		nowTexts,
		allEntryGroups,
		emptyVersions: document.getElementById(NO_VERSIONS_AHEAD_GROUP),
		firstPeriodLabel: readFirstPeriodLabel(periods, groups),
	});
};

export const readCount = (scope) => scope.querySelector(".group-count");
