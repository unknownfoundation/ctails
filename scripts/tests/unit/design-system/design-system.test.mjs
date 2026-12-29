// The registries of the real sites and the menu page drawn from them must name the same things.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
	PAGE_LABELS,
	ANIMATION_LABELS,
	SOUND_LABELS,
} from "../../../design-system/menu-labels.mjs";
import { resolveMenuSites } from "../../../design-system/design-system.mjs";
import {
	listTitledSites,
	readSiteMenu,
} from "../../../design-system/read-site-menu.mjs";
import { renderMenuPage } from "../../../design-system/render-menu-page.mjs";
import { registry, resolveSourceUrl } from "../../../shared/testing/roots.mjs";
import { readSourceRecord } from "../../../../src/shared/build/source-record.mjs";
import { builtDocument } from "../../../../tests/fixtures/shared/built-document.mjs";

it("names all four sites in full and keeps the same main choices ahead of search", () => {
	assert.deepEqual(
		page
			.querySelectorAll('[data-part="site"]')
			.map((node) => node.textContent)
			.toSorted(),
		["Cloud Balloon", "Cloud Forest", "Cloud Soup", "Cloud Sunset"],
	);
	for (const site of sites) {
		const choices = readSiteMenu(site).pageGroups.flatMap(
			(group) => group.choices,
		);
		assert.deepEqual(
			page
				.querySelectorAll(
					`[data-site="${site}"][data-section="pages"] .menu-link`,
				)
				.map((node) => node.textContent),
			choices.map(({ group, choice }) => PAGE_LABELS[group].choices[choice]),
		);
	}
});
it("offers the same home notice once on arrival and once for the button that sends it away", () => {
	const { animationGroups } = readSiteMenu("cloudballoon");
	const notices = animationGroups
		.flatMap(({ choices }) => choices)
		.filter(({ address }) =>
			address.endsWith("?screen=home&notice=progress-lost"),
		);
	assert.deepEqual(
		notices.map(({ title, press }) => [title, press]),
		[
			["Notice appears", undefined],
			["Notice closes", "[data-notice-acknowledge]"],
		],
	);
	assert.deepEqual(
		notices.map(({ description }) => description),
		["The notice slides in over the home page.", "The notice slides away."],
	);
});

it("groups the Forest games in play order and keeps the choices in each game together", () => {
	const menu = readSiteMenu("cloudforest");
	for (const [groups, labels] of [
		[menu.pageGroups, PAGE_LABELS],
		[menu.animationGroups, ANIMATION_LABELS],
	]) {
		const offered = new Set(groups.map((row) => row.group));
		assert.deepEqual(
			groups.map((row) => row.group),
			Object.keys(labels).filter((name) => offered.has(name)),
		);
		for (const { group, title, choices } of groups) {
			assert.equal(title, labels[group].title);
			const keys = new Set(choices.map((row) => row.choice));
			assert.deepEqual(
				choices.map((row) => row.choice),
				Object.keys(labels[group].choices).filter((name) => keys.has(name)),
			);
			for (const row of choices) {
				assert.equal(row.group, group);
				assert.equal(row.title, labels[group].choices[row.choice]);
			}
		}
	}
	assert.equal(
		menu.sounds.find(({ name }) => name === "pick").plays,
		"Name, portrait or card picked",
	);
	assert.equal(
		menu.sounds.find(({ name }) => name === "climb").plays,
		"One step up",
	);
});

const COLOUR_TOKEN = /^--[\w-]+$/;

const UNRESOLVED_VALUE = /var\(/;

const sites = listTitledSites();

const page = builtDocument(renderMenuPage(sites.map(readSiteMenu)));

const listOffered = ({ site, section }, selector, name) =>
	page
		.querySelectorAll(
			`[data-site="${site}"][data-section="${section}"] ${selector}`,
		)
		.map((element) => element.dataset[name]);

const listRepeated = (names) =>
	names.filter((name, index) => names.indexOf(name) !== index);

it("offers the downward move on the spoken answer with three players", () => {
	const steps = readSiteMenu("cloudforest").animationGroups.find(
		({ title }) => title === "Ladder",
	).choices;
	assert.equal(
		steps[1].address,
		"cloudforest/index.html?screen=table&game=ladder&state=answer-shown&answers=aloud&seats=3",
	);
	assert.equal(steps[1].press, '[data-verdict-pick="wrong"]');
});

it("offers the four sites in the family bar", () => {
	for (const site of [
		"cloudballoon",
		"cloudforest",
		"cloudsoup",
		"cloudsunset",
	])
		assert.ok(sites.includes(site), site);
});

const checkDescription = (records, word, choice) => {
	const row = records.find(
		(entry) =>
			entry.page + entry.state === choice.dataset.open &&
			entry.press === choice.dataset.press,
	);
	assert.equal(choice.dataset.description, row[word], row.choice);
};
for (const site of sites)
	describe(`${site} in the design system`, () => {
		const { pages, states, animations = [], sounds = [] } = registry(site);
		const titled = states.filter(({ choice }) => choice !== undefined);
		const shown = [...titled, ...animations];
		it("supplies the words of the chosen picture and motion from each declared address", () => {
			for (const { choice, shows } of titled) assert.ok(shows?.trim(), choice);
			for (const { section, records, word } of [
				{ section: "pages", records: titled, word: "shows" },
				{ section: "animations", records: animations, word: "plays" },
			]) {
				const choices = page.querySelectorAll(
					`[data-site="${site}"][data-section="${section}"] .menu-link`,
				);
				for (const choice of choices) checkDescription(records, word, choice);
			}
		});

		it("opens each picture and each motion from one choice alone", () => {
			for (const records of [titled, animations])
				assert.deepEqual(
					listRepeated(
						records.map(({ page: opened, state, press = "" }) =>
							[opened, state, press].join(" "),
						),
					),
					[],
				);
		});

		it("gives each address a single menu key in its list", () => {
			for (const records of [titled, animations]) {
				assert.deepEqual(
					listRepeated(
						records.map(({ group, choice }) => `${group}/${choice}`),
					),
					[],
				);
				for (const record of records)
					assert.ok(
						record.group?.trim() && record.choice?.trim(),
						record.state,
					);
			}
		});

		it("opens every state and animation at an address its page's parameters allow", () => {
			for (const { page: path, state } of shown) {
				const address = new URL(path + state, "https://example.org");
				if (address.hash) assert.ok(pages[path].hash, path + state);
				const allowed = Object.keys(pages[path].params ?? {});
				for (const name of address.searchParams.keys())
					assert.ok(allowed.includes(name), `${path}${state}: ${name}`);
			}
		});

		it("starts every animation at a registered state and says what plays", () => {
			for (const { choice, page: path, state, plays } of animations) {
				assert.ok(plays.trim(), choice);
				assert.ok(
					states.some((entry) => entry.page === path && entry.state === state),
					`${choice} ${state}`,
				);
			}
		});

		it("groups the table sounds under the parts of a game", () => {
			if (site === "cloudforest") {
				const groups = page.querySelectorAll(
					'[data-site="cloudforest"][data-section="sounds"] h2',
				);
				assert.equal(groups.length, 6);
				assert.equal(groups[0].textContent, "Setting up the table");
				assert.equal(groups.at(-1).textContent, "End of a game");
			} else
				assert.equal(
					page.querySelectorAll(
						`[data-site="${site}"][data-section="sounds"] h2`,
					).length,
					0,
				);
		});
		it("records when every sound of the site plays and no other sound", () => {
			const file = resolveSourceUrl(`src/${site}/config/sounds.mjs`);
			const cues = existsSync(file)
				? Object.keys(readSourceRecord(readFileSync(file, "utf8")).sounds)
				: [];
			assert.deepEqual(
				sounds.map(({ name }) => name).toSorted(),
				cues.toSorted(),
			);
			for (const { name } of sounds)
				assert.ok(SOUND_LABELS[name]?.trim(), name);
		});

		it("offers every registered state, animation and sound and nothing else", () => {
			assert.deepEqual(
				listOffered(
					{ site, section: "pages" },
					".menu-link",
					"open",
				).toSorted(),
				titled.map(({ page: path, state }) => path + state).toSorted(),
			);
			assert.deepEqual(
				listOffered(
					{ site, section: "animations" },
					".menu-link",
					"open",
				).toSorted(),
				animations.map(({ page: path, state }) => path + state).toSorted(),
			);
			for (const link of page.querySelectorAll(
				`[data-site="${site}"][data-section="animations"] .menu-link`,
			)) {
				assert.equal(
					link.dataset.press,
					animations.find(
						(row) =>
							row.page + row.state === link.dataset.open &&
							row.plays === link.dataset.description,
					).press,
				);
			}
			assert.deepEqual(
				listOffered({ site, section: "sounds" }, ".sound", "sound"),
				sounds.map(({ name }) => name),
			);
		});

		it("shows the site's own colours once and resolves their references", () => {
			const offered = listOffered(
				{ site, section: "colours" },
				".colour",
				"colour",
			);
			assert.ok(offered.includes("--ground"), site);
			if (site === "cloudsoup") assert.ok(!offered.includes("--bar-late"));
			if (site === "cloudforest") assert.ok(offered.includes("--gold"));
			if (site === "cloudballoon") assert.ok(offered.includes("--bar-late"));
			assert.deepEqual(listRepeated(offered), []);
			for (const name of offered) assert.match(name, COLOUR_TOKEN);
			const titles = page
				.querySelectorAll(`[data-site="${site}"][data-section="colours"] h2`)
				.map((label) => label.textContent);
			assert.ok(titles.includes("Surfaces"));
			assert.ok(titles.includes("Text and lines"));
			assert.deepEqual(listRepeated(titles), []);
			for (const swatch of page.querySelectorAll(".swatch"))
				assert.doesNotMatch(swatch.getAttribute("style"), UNRESOLVED_VALUE);
		});
	});

describe("the site a reader names", () => {
	const known = { products: ["soup", "balloon"], titledSites: ["balloon"] };

	it("is shown alone, and every titled site is shown when none is named", () => {
		assert.deepEqual(resolveMenuSites("balloon", known), ["balloon"]);
		assert.deepEqual(resolveMenuSites(undefined, known), ["balloon"]);
	});

	it("is refused by its name when it is unknown", () => {
		assert.throws(() => resolveMenuSites("kettle", known), {
			message: "no site is named kettle; name one of: balloon",
		});
	});

	it("is refused with the reason when it has no titled state", () => {
		assert.throws(() => resolveMenuSites("soup", known), {
			message:
				"soup gives no state a choice in its page registry; name one of: balloon",
		});
	});
});

it("gives every page and motion key one place and at least one use", () => {
	const records = sites.map((site) => registry(site));
	for (const [labels, rows] of [
		[
			PAGE_LABELS,
			records.flatMap(({ states }) => states.filter((row) => row.choice)),
		],
		[ANIMATION_LABELS, records.flatMap(({ animations = [] }) => animations)],
	]) {
		const labelsUsed = rows.map(({ group, choice }) =>
			[group, choice].join("/"),
		);
		const labelsOffered = Object.entries(labels).flatMap(
			([group, { choices }]) =>
				Object.keys(choices).map((choice) => [group, choice].join("/")),
		);
		assert.deepEqual(listRepeated(labelsOffered), []);
		for (const { title, choices } of Object.values(labels)) {
			assert.ok(title.trim());
			for (const label of Object.values(choices)) assert.ok(label.trim());
		}
		assert.deepEqual(new Set(labelsUsed), new Set(labelsOffered));
	}
	assert.deepEqual(
		new Set(
			records.flatMap(({ sounds = [] }) => sounds.map(({ name }) => name)),
		),
		new Set(Object.keys(SOUND_LABELS)),
	);
});
