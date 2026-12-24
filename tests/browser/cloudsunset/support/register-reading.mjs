// The register's address, date strip and native reading sheet share both view widths.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveSourceUrl } from "../../../../scripts/shared/testing/roots.mjs";
import { resolveSourcePageAddress } from "../../../../src/shared/sources/source-addresses.mjs";
import {
	readSourceTargets,
	SOURCE_EDGE_SAMPLE,
} from "../../shared/support/addresses/source-targets.mjs";

import { readNextEntries } from "../../shared/support/addresses/read-next-entries.mjs";
import { checkSunsetMend } from "./sunset-mend.mjs";
import { checkSunsetReview } from "./search-the-web-target.mjs";
import { readRegisterAddress } from "./register-address-measurements.mjs";
import { checkSunsetHeronPecks } from "./heron-peck-cases.mjs";
import { checkSunsetRemovals } from "./sunset-removal-cases.mjs";
import { checkSourceActivation } from "./sunset-source-activation.mjs";
import {
	checkCrossedDeadline,
	checkVersionYear,
	nextOn,
	dateLettering,
	isPaintedEntry,
	EARLIER_VERSION,
} from "./sunset-deadline-and-version-cases.mjs";

const RENAME_ALIAS = "#sagemaker-ai-rename";

const SOURCE_FACE_HEIGHT = 32;

const readSunsetRecords = () => {
	const read = (name) =>
		JSON.parse(
			readFileSync(resolveSourceUrl(`data/cloudsunset/register/${name}.json`)),
		);
	const entries = read("entries");
	const index = read("index");
	const versions = read("versions");
	const records = [...entries, ...read("renames"), ...versions];
	return {
		checkedOn: index.checkedOn,
		aliases: new Map(index.anchors.map(({ anchor, id }) => [anchor, id])),
		ids: records.map(({ id }) => id),
		records: new Map(records.map((record) => [record.id, record])),
		versions,
		deadlines: entries
			.filter(({ record }) => record.ends)
			.map(({ id, record }) => ({ id, name: record.name, end: record.ends })),
	};
};
const REGISTER = readSunsetRecords();
const SOURCE_TARGET_ENTRIES = new Set([
	"fsx-file-gateway",
	"data-pipeline",
	"snowball-edge",
]);

const checkSunsetSourceTargets = async (page, id) => {
	if (!SOURCE_TARGET_ENTRIES.has(id)) return;
	const targets = await page.read(
		readSourceTargets,
		`#${id} .card .source-link`,
		SOURCE_EDGE_SAMPLE,
	);
	assert.ok(
		targets.length > 0 &&
			targets.every(
				({ height, hits, label }) =>
					height >= SOURCE_FACE_HEIGHT && hits.every((hit) => hit === label),
			),
		"F1 F6 every source chip reaches both edges of its 44 px target in " +
			id +
			" " +
			JSON.stringify(targets),
	);
};

const isPainted = (element) => {
	return Boolean(
		element?.checkVisibility({
			visibilityProperty: true,
			opacityProperty: true,
		}),
	);
};

const isInReadingView = (
	element,
	{ bottom, width },
	{ painted, action = false },
) => {
	if (!painted(element)) return false;
	const box = element.getBoundingClientRect();
	if (
		box.width <= 0 ||
		box.height <= 0 ||
		box.left < -1 ||
		box.top < -1 ||
		box.right > width + 1 ||
		box.bottom > bottom + 1
	)
		return false;
	if (!action) return true;
	const hit = element.ownerDocument.elementFromPoint(
		box.left + box.width / 2,
		box.top + box.height / 2,
	);
	return hit === element || element.contains(hit);
};

const sourceDestinations = (entry) => {
	const { record } = entry;
	const addresses = new Set(
		[
			entry.card,
			record.page,
			record.listed_on,
			record.support_page,
			record.guide,
			record.announcement,
			record.related_announcement,
		]
			.filter(Boolean)
			.map(resolveSourcePageAddress),
	);
	return [...addresses];
};

const checkOpenedEntry = async ({ page, tab, view }) => {
	const { deadlines, aliases, records, versions } = REGISTER;
	const opened = new URL(page.address);
	const fragment = decodeURIComponent(opened.hash.slice(1));
	const canonical = aliases.get(fragment) ?? fragment;
	const entry = records.get(canonical);
	assert.ok(entry, `N128 no register record for ${canonical}`);
	await page.until(
		isPaintedEntry,
		"N128 the addressed card did not become visible",
		canonical,
	);
	await checkSunsetSourceTargets(page, canonical);
	if (opened.hash === RENAME_ALIAS) {
		opened.hash = canonical;
		await page.open(opened.href);
		await page.until(
			isPaintedEntry,
			"N120 the canonical rename did not open",
			canonical,
		);
		const canonicalFailures = await page.read(
			readRegisterAddress,
			opened.href,
			view,
			deadlines,
			nextOn,
			readNextEntries,
			isPainted,
			isInReadingView,
		);
		assert.deepEqual(
			canonicalFailures,
			[],
			"N120 the canonical row did not land in view",
		);
	}
	if (canonical === "snowball-edge" || canonical === "amazon-chime") {
		await checkSourceActivation({
			page,
			tab,
			entry: canonical,
			destinations: sourceDestinations(entry),
		});
	}
	if (canonical === EARLIER_VERSION)
		await checkVersionYear({ page, tab, records, versions });
};

export const checkSunsetAddress = async ({ page, tab, address, view }) => {
	const { deadlines, checkedOn } = REGISTER;
	const dial = await page.read(() => {
		const date = document.querySelector(".dial-date");
		return date?.checkVisibility()
			? { day: date.dateTime, text: date.textContent.trim() }
			: null;
	});
	assert.ok(dial?.day, "N128 the visible dial needs a calendar date");
	assert.equal(
		dial.text,
		dateLettering(dial.day),
		"N128 the visible dial lettering agrees with the selected day",
	);
	const failures = await page.read(
		readRegisterAddress,
		address,
		view,
		deadlines,
		nextOn,
		readNextEntries,
		isPainted,
		isInReadingView,
	);
	assert.deepEqual(failures, [], failures.join("; "));
	await checkSunsetMend({ page, address, view });
	if (new URL(page.address).hash) await checkOpenedEntry({ page, tab, view });
	if (view.mobile && !address.includes("?dialog=about")) {
		const point = await page.read(() => {
			const caption = document.querySelector(".dial-label");
			const range = document.querySelector("#when");
			range.blur();
			const box = caption.getBoundingClientRect();
			const x = box.left + box.width / 2;
			const y = box.top + box.height / 2;
			return caption.contains(document.elementFromPoint(x, y))
				? { x, y }
				: null;
		});
		assert.ok(point, "the date caption has no reachable press point");
		for (const type of ["mousePressed", "mouseReleased"]) {
			const result = await tab.send("Input.dispatchMouseEvent", {
				type,
				...point,
				button: "left",
				clickCount: 1,
			});
			assert.equal(result.message, undefined);
		}
		await page.until(
			() => document.activeElement === document.querySelector("#when"),
			"pressing the date did not focus the range",
		);
	}
	if (!(address.endsWith("/index.html") || address.includes("?dialog=about"))) {
		await checkSunsetReview({ page, tab, address, view });
	}
	if (address.endsWith("?q=zzzz")) {
		assert.ok(
			await tab.press('document.querySelector(".find-clear")'),
			"Clear the search cannot be pressed",
		);
		await page.until(
			() =>
				document.activeElement === document.querySelector("#find-input") &&
				!document.querySelector("#find-empty").checkVisibility(),
			"Clear the search did not return visible focus to the finder",
		);
	}
	if (address.endsWith("/index.html")) {
		const initial = await page.read(() => {
			const range = document.querySelector("#when");
			range.focus();
			return Number(range.value);
		});
		const backBox = () => {
			const box = document.querySelector("#back").getBoundingClientRect();
			return [box.left, box.top, box.width, box.height].map(Math.round);
		};
		const restingBack = await page.read(backBox);
		await tab.key("ArrowRight");
		await page.until(
			(value) =>
				Number(document.querySelector("#when").value) === value + 1 &&
				!document.querySelector("#back").disabled,
			"the date range did not move one day by keyboard",
			initial,
		);
		assert.deepEqual(
			await page.read(backBox),
			restingBack,
			"Back left its place when the day moved",
		);
		assert.ok(
			await tab.press('document.querySelector("#back")'),
			"Back cannot be pressed",
		);
		await page.until(
			(value) =>
				Number(document.querySelector("#when").value) === value &&
				document.activeElement === document.querySelector("#when"),
			"Back did not restore the checked day and range focus",
			initial,
		);
		await checkSunsetReview({ page, tab, address, view });
		await checkSunsetHeronPecks({ page, tab, view });
		await checkCrossedDeadline({ page, tab, deadlines, checkedOn });
		await page.open(page.address);
		await checkSunsetRemovals(page);
	}
	if (!address.endsWith("?dialog=about")) return;
	await tab.key("Escape");
	await page.until(
		() =>
			!document.querySelector("#about").open &&
			document.activeElement === document.querySelector(".fam-item"),
		"Escape did not restore focus to the bar",
	);
	assert.ok(
		await tab.press('document.querySelector(".about-open")'),
		"the About opener is unavailable",
	);
	await page.until(
		() => document.querySelector("#about").matches(":modal"),
		"the footer did not open About",
	);
	assert.ok(
		await tab.press('document.querySelector("#about [data-do=close]")'),
		"Close is unavailable",
	);
	await page.until(
		() =>
			!document.querySelector("#about").open &&
			document.activeElement === document.querySelector(".about-open"),
		"Close did not restore focus to the footer",
	);
};

// Count the heron's opening, pointer and address-triggered pecks.

export const checkSunsetWithoutScripts = async ({ page, tab, url, view }) => {
	const { ids, deadlines, checkedOn } = readSunsetRecords();
	const disabled = await tab.send("Emulation.setScriptExecutionDisabled", {
		value: true,
	});
	assert.equal(disabled.message, undefined);
	try {
		await page.open(url);
		const reading = await page.read(
			// biome-ignore lint/complexity/useMaxParams: serialized into the page by addressPage.read, which passes function arguments positionally and drops functions inside objects
			(phone, painted, inView, readNext) => {
				const ABOUT_SECTIONS = 6;
				const about = document.querySelector("#about");
				const next = [...document.querySelectorAll(".next-name")].filter(
					painted,
				);
				const viewport = { bottom: innerHeight, width: innerWidth };
				const opening =
					inView(next[0], viewport, { painted, action: true }) &&
					inView(
						next[0]?.parentElement.querySelector(".next-when time"),
						viewport,
						{ painted },
					) &&
					(phone ||
						[".sky-stage", ".ruler"].every((selector) =>
							inView(document.querySelector(selector), viewport, { painted }),
						));
				const years = document.querySelectorAll(
					"#register details.year > summary",
				);
				for (const summary of years) {
					summary.scrollIntoView({ block: "center", behavior: "instant" });
					if (inView(summary, viewport, { painted, action: true }))
						summary.click();
				}
				return {
					main: painted(document.querySelector("main h1")),
					about:
						about.open &&
						!about.matches(":modal") &&
						!painted(about.querySelector("button")) &&
						[...about.querySelectorAll("section")].filter(painted).length ===
							ABOUT_SECTIONS,
					dial: painted(document.querySelector("#when")),
					opening,
					next: readNext(next),
					more: [...document.querySelectorAll(".next-more")]
						.filter(painted)
						.map((mark) => mark.textContent.trim()),
				};
			},
			view.mobile,
			isPainted,
			isInReadingView,
			readNextEntries,
		);
		assert.ok(
			reading.main && reading.about && !reading.dial,
			"the register and About must read with scripts off",
		);
		const expected = nextOn(deadlines, checkedOn);
		assert.deepEqual(
			reading.next,
			expected,
			"scripts off must paint the next three deadlines",
		);
		assert.deepEqual(
			reading.more,
			[],
			"scripts off must keep the list free of overflow marks",
		);
		assert.ok(
			reading.opening,
			"the scripts-off opening does not show the first deadline or the wide horizon",
		);
		// The native disclosure still plays the stylesheet's entrance when scripts are off.
		const records = await page.until(
			(painted, count) => {
				const shown = [...document.querySelectorAll("#register .row")]
					.filter((row) => painted(row.querySelector(".card")))
					.map((row) => row.id);
				return shown.length === count && shown;
			},
			"scripts off did not reveal the complete register",
			isPainted,
			ids.length,
		);
		assert.deepEqual(
			records.sort(),
			ids.sort((first, second) => {
				const firstText = String(first);
				const secondText = String(second);
				return Number(firstText > secondText) - Number(firstText < secondText);
			}),
			"scripts off must expose every record through native disclosures",
		);
	} finally {
		const enabled = await tab.send("Emulation.setScriptExecutionDisabled", {
			value: false,
		});
		assert.equal(enabled.message, undefined);
	}
};
