// Bind the register rows, dates and count targets once; the day model consumes the indexed records.
import { indexOf, ROWS, groups } from "../../../adapters/register-page.mjs";
import { readYear } from "../../../engine/calendar.mjs";

export let dated;

export let nextNone;

export let goneBy;

export let goneByList;

export let goneByWords;

// the sub-groups whose rows the day moves, each with the rows it holds at the build's day: the quarters of End date
// set, the years of Shut down, and Version deadlines' rows ahead and its years
const subsOf = (selector) =>
	[...document.querySelectorAll(selector)].map((sec) => ({
		sec,
		list: sec.querySelector(ROWS),
		records: [...sec.querySelectorAll(".rows > li")]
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

export let subs;

export let goneYears;

export let versionSubs;

export let cells;

export let periodPlates;

export let countSet;

export let nowTexts;

export let allSubs;

export function indexRegisterCounts() {
	dated = [...document.querySelectorAll("[data-end]")].map((el) => ({
		el,
		end: indexOf(el.dataset.end),
		isNext: Boolean(el.closest(".next-list")),
		id: el.querySelector(".next-name")?.getAttribute("href").slice(1),
		days: el.querySelector(".days-left"),
		label: el.querySelector(".row-when .date-label"),
	}));
	nextNone = document.querySelector(".next-none");
	goneBy = document.querySelector(".gone-by");
	goneByList = goneBy.querySelector(ROWS);
	goneByWords = goneBy.querySelector(".gone-by-words");
	subs = subsOf("#end-date-set .sub");
	goneYears = subsOf("#shut-down .sub");
	versionSubs = subsOf("#version-deadlines .sub");
	cells = [...document.querySelectorAll(".cell[data-group]")].map((el) => {
		const when = el.querySelector(".cell-when");
		return {
			el,
			g: groups.find((g) => g.id === el.dataset.group),
			n: el.querySelector(".cell-n"),
			when,
			ownWhen: when.innerHTML,
			verb: el.querySelector(".cell-in"),
		};
	});
	// each quarter's plate with its period, which gives the plate its step
	periodPlates = subs.map((sub) => ({
		el: sub.sec,
		g: groups.find((g) => g.id === sub.sec.id),
	}));
	countSet = [...document.querySelectorAll('[data-count="gone"]')];
	nowTexts = [...document.querySelectorAll("[data-now]")];
	allSubs = [...document.querySelectorAll("main .sub")];
}
