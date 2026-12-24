// Bind the register rows, dates and count targets once; the day model consumes the indexed records.

import {
	GROUP_AHEAD,
	GROUP_GONE,
	GROUP_VERSIONS_AHEAD,
	GROUP_VERSIONS_NONE,
} from "../../../consts/register-vocabulary.mjs";
import { readYear } from "../../../engine/calendar.mjs";
import {
	DATE_LABEL,
	GONE_BY,
	MAIN_SUBGROUPS,
	NEXT_NAME,
	ROW_ITEMS,
	ROW_WHEN,
	ROWS,
	ROWS_SHOWN,
	SUBGROUP,
	SUBGROUP_WHEN,
	VERSION_SECTION,
	NOW_SELECTOR,
} from "../consts/register-selectors.mjs";
import { readRegister, readRegisterBrowser } from "./register-page.mjs";

let counts;
export const readRegisterCounts = () => counts;
export const readShownRows = (scope) => scope.querySelectorAll(ROWS_SHOWN);
export const readDayLabel = (time) => time.parentElement.dataset.label;

// the sub-groups whose rows the day moves, each with the rows it holds at the build's day: the quarters of End date
// set, the years of Shut down, and Version deadlines' rows ahead and its years
const readSubgroups = (document, selector, calculateDayIndex) =>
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

function readFirstQuarterLabel(subgroups) {
	const target = subgroups.length
		? subgroups[0].section.querySelector(SUBGROUP_WHEN)
		: null;
	return { target, original: target ? target.innerHTML : "" };
}

export function buildRegisterCountIndex() {
	const { document } = readRegisterBrowser();
	const { groups, calculateDayIndex } = readRegister();
	const dated = [...document.querySelectorAll("[data-end]")].map((element) => ({
		element,
		end: calculateDayIndex(element.dataset.end),
		isNext: Boolean(element.closest(".next-list")),
		id: element.querySelector(NEXT_NAME)?.getAttribute("href").slice(1),
		days: element.querySelector(".days-left"),
		label: element.querySelector(`${ROW_WHEN} ${DATE_LABEL}`),
	}));
	const nextNone = document.querySelector(".next-none");
	const goneBy = document.querySelector(GONE_BY);
	const goneByList = goneBy.querySelector(ROWS);
	const goneByWords = goneBy.querySelector(".gone-by-words");
	const subgroups = readSubgroups(
		document,
		`#${GROUP_AHEAD} ${SUBGROUP}`,
		calculateDayIndex,
	);
	const goneYears = readSubgroups(
		document,
		`#${GROUP_GONE} ${SUBGROUP}`,
		calculateDayIndex,
	);
	const versionSubgroups = readSubgroups(
		document,
		`${VERSION_SECTION} ${SUBGROUP}`,
		calculateDayIndex,
	);
	const entryGroups = [...subgroups, ...goneYears];
	const entryRecords = entryGroups.flatMap((subgroup) => subgroup.records);
	const versionRecords = versionSubgroups.flatMap(
		(subgroup) => subgroup.records,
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
	const periodPlates = subgroups.map((subgroup) => ({
		element: subgroup.section,
		group: groups.find((candidate) => candidate.id === subgroup.section.id),
	}));
	const countSet = [...document.querySelectorAll('[data-count="gone"]')];
	const nowTexts = [...document.querySelectorAll(NOW_SELECTOR)];
	const allSubgroups = [...document.querySelectorAll(MAIN_SUBGROUPS)];
	counts = Object.freeze({
		dated,
		nextNone,
		goneBy,
		goneByList,
		goneByWords,
		subgroups,
		entryGroups,
		datedRecords,
		registerRows,
		versionsAhead: versionSubgroups.find(
			(subgroup) => subgroup.id === GROUP_VERSIONS_AHEAD,
		),
		versionYears: versionSubgroups.filter((subgroup) => subgroup.isYear),
		cells,
		periodPlates,
		countSet,
		nowTexts,
		allSubgroups,
		emptyVersions: document.getElementById(GROUP_VERSIONS_NONE),
		firstQuarterLabel: readFirstQuarterLabel(subgroups),
	});
}
