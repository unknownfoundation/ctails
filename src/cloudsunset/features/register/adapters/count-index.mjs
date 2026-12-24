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
	MAIN_SUB_GROUPS,
	ROW_ITEMS,
	ROW_WHEN,
	ROWS,
	ROWS_SHOWN,
	SUB_GROUP,
	SUB_WHEN,
	VERSION_SECTION,
} from "../consts/register-selectors.mjs";
import { readRegister, readRegisterBrowser } from "./register-page.mjs";

let counts;
export const readRegisterCounts = () => counts;
export const readShownRows = (scope) => scope.querySelectorAll(ROWS_SHOWN);
export const readDayLabel = (time) => time.parentElement.dataset.label;

// the sub-groups whose rows the day moves, each with the rows it holds at the build's day: the quarters of End date
// set, the years of Shut down, and Version deadlines' rows ahead and its years
const subsOf = (document, selector, indexOf) =>
	[...document.querySelectorAll(selector)].map((sec) => ({
		sec,
		id: sec.id,
		isYear: Boolean(sec.dataset.year),
		list: sec.querySelector(ROWS),
		records: [...sec.querySelectorAll(ROW_ITEMS)]
			.filter((li) => li.firstElementChild.dataset.end)
			.map((li) => {
				const row = li.firstElementChild;
				return {
					li,
					id: row.id,
					end: indexOf(row.dataset.end),
					endYear: readYear(row.dataset.end),
					name: row.dataset.name,
				};
			}),
	}));

function readFirstQuarterLabel(subs) {
	const target = subs.length ? subs[0].sec.querySelector(SUB_WHEN) : null;
	return { target, original: target ? target.innerHTML : "" };
}

export function indexRegisterCounts() {
	const { document } = readRegisterBrowser();
	const { groups, indexOf } = readRegister();
	const dated = [...document.querySelectorAll("[data-end]")].map((el) => ({
		el,
		end: indexOf(el.dataset.end),
		isNext: Boolean(el.closest(".next-list")),
		id: el.querySelector(".next-name")?.getAttribute("href").slice(1),
		days: el.querySelector(".days-left"),
		label: el.querySelector(`${ROW_WHEN} ${DATE_LABEL}`),
	}));
	const nextNone = document.querySelector(".next-none");
	const goneBy = document.querySelector(GONE_BY);
	const goneByList = goneBy.querySelector(ROWS);
	const goneByWords = goneBy.querySelector(".gone-by-words");
	const subs = subsOf(document, `#${GROUP_AHEAD} ${SUB_GROUP}`, indexOf);
	const goneYears = subsOf(document, `#${GROUP_GONE} ${SUB_GROUP}`, indexOf);
	const versionSubs = subsOf(
		document,
		`${VERSION_SECTION} ${SUB_GROUP}`,
		indexOf,
	);
	const entryGroups = [...subs, ...goneYears];
	const entryRecords = entryGroups.flatMap((sub) => sub.records);
	const versionRecords = versionSubs.flatMap((sub) => sub.records);
	const datedRecords = Object.freeze({ entryRecords, versionRecords });
	const registerRows = new Map(
		[...entryRecords, ...versionRecords].map((record) => [record.id, record]),
	);
	const cells = [...document.querySelectorAll(".cell[data-group]")].map(
		(el) => {
			const when = el.querySelector(".cell-when");
			return {
				el,
				g: groups.find((g) => g.id === el.dataset.group),
				n: el.querySelector(".cell-n"),
				when,
				ownWhen: when.innerHTML,
				verb: el.querySelector(".cell-in"),
			};
		},
	);
	// each quarter's plate with its period, which gives the plate its step
	const periodPlates = subs.map((sub) => ({
		el: sub.sec,
		g: groups.find((g) => g.id === sub.sec.id),
	}));
	const countSet = [...document.querySelectorAll('[data-count="gone"]')];
	const nowTexts = [...document.querySelectorAll("[data-now]")];
	const allSubs = [...document.querySelectorAll(MAIN_SUB_GROUPS)];
	counts = Object.freeze({
		dated,
		nextNone,
		goneBy,
		goneByList,
		goneByWords,
		subs,
		entryGroups,
		datedRecords,
		registerRows,
		versionsAhead: versionSubs.find((sub) => sub.id === GROUP_VERSIONS_AHEAD),
		versionYears: versionSubs.filter((sub) => sub.isYear),
		cells,
		periodPlates,
		countSet,
		nowTexts,
		allSubs,
		emptyVersions: document.getElementById(GROUP_VERSIONS_NONE),
		firstQuarterLabel: readFirstQuarterLabel(subs),
	});
}
