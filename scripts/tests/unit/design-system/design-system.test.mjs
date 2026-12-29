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
	for (const [site, expected] of [
		[
			"cloudsoup",
			[
				"Overview",
				"Areas menu",
				"About this page",
				"Empty search",
				"Matches",
				"Retired service",
				"Nothing found",
				"Loading",
				"Failed to load",
				"Full card",
				"Brief card",
			],
		],
		[
			"cloudsunset",
			[
				"Overview",
				"About this page",
				"Matches",
				"Nothing found",
				"Closing service",
				"Version",
				"New name",
			],
		],
	])
		assert.deepEqual(
			page
				.querySelectorAll(
					`[data-site="${site}"][data-section="pages"] .menu-link`,
				)
				.map((node) => node.textContent),
			expected,
		);
});
it("offers the same home notice once on arrival and once for the button that sends it away", () => {
	const { animationGroups } = readSiteMenu("cloudballoon");
	const notices = animationGroups
		.flatMap(({ choices }) => choices)
		.filter(({ address }) => address.endsWith("?state=home&notice=1"));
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
	const readGroups = (groups) =>
		groups.map(({ title, choices }) => [
			title,
			choices.map((choice) => choice.title),
		]);
	assert.deepEqual(readGroups(menu.pageGroups), [
		["Main page", ["Overview", "Saved game lost", "About this page"]],
		[
			"Table setup",
			["Players", "Game settings", "Services to collect", "No area chosen"],
		],
		["Table", ["Paused", "Two players", "Three players", "Four players"]],
		[
			"Last card",
			[
				"Your turn",
				"Question",
				"Long answers",
				"Answer picked",
				"Answer aloud",
				"Ten seconds left",
				"Right",
				"Wrong",
				"Time is up",
				"Draw a card",
				"Take the king's cards",
				"Name a suit",
				"Skip a seat",
				"Turn play round",
				"Remove a card",
				"Last deck",
			],
		],
		[
			"Ladder",
			[
				"Your turn",
				"Question",
				"One rung up",
				"Same rung",
				"One rung down",
				"Ten rungs",
			],
		],
		[
			"Collect",
			["Your turn", "Five services", "Question", "Right", "Draw a card"],
		],
		[
			"Flash cards",
			["Pick a card", "Second board", "Question", "Answer shown", "Time is up"],
		],
		["End of a game", ["Four players", "One player"]],
	]);
	assert.deepEqual(readGroups(menu.animationGroups), [
		["Main page", ["Page opens", "Logo pressed"]],
		["Table setup", ["Next step", "Previous step"]],
		[
			"Table",
			[
				"Table opens",
				"Cards dealt",
				"Card played",
				"Card drawn",
				"Deck shuffled",
				"Turn passes",
				"Owl pressed",
				"Hedgehog pressed",
				"Mushroom pressed",
			],
		],
		["Last card", ["Right", "Wrong", "Card removed"]],
		["Ladder", ["One rung up", "One rung down"]],
		["Flash cards", ["Card turns over"]],
		["End of a game", ["Awards given"]],
	]);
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
		"cloudforest/index.html?game=ladder&state=shown&answers=aloud&seats=3",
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
				for (const choice of choices) {
					const row = records.find(
						(entry) => entry.choice === choice.dataset.value,
					);
					assert.equal(choice.dataset.description, row[word], row.choice);
				}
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
				assert.deepEqual(listRepeated(records.map(({ choice }) => choice)), []);
				for (const record of records)
					assert.ok(record.choice?.trim(), record.state);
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
				const query = new URLSearchParams(state).get("state");
				assert.ok(
					states.some(
						(entry) =>
							entry.page === path &&
							new URLSearchParams(entry.state).get("state") === query,
					),
					choice,
				);
			}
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
					animations.find(({ choice }) => choice === link.dataset.value).press,
				);
			}
			assert.deepEqual(
				listOffered({ site, section: "sounds" }, ".sound", "sound"),
				sounds.map(({ name }) => name),
			);
		});

		it("offers every colour of the site's palette once, with a value a page can paint", () => {
			const palettes = [
				...(site === "cloudforest"
					? [
							"src/cloudforest/styles/cloudforest.tokens.mjs",
							"src/cloudforest/styles/board-look.tokens.mjs",
						]
					: [`src/${site}/styles/tokens.mjs`]),
				`src/shared/tokens/${site.replace("cloud", "")}-palette.tokens.mjs`,
			].map((path) =>
				readSourceRecord(readFileSync(resolveSourceUrl(path), "utf8")),
			);
			const colours = palettes
				.flatMap(({ items }) => items)
				.flatMap(({ tokens = [] }) => tokens)
				.filter(({ $type }) => $type === "color")
				.map(({ name }) => name);
			const offered = listOffered(
				{ site, section: "colours" },
				".colour",
				"colour",
			);
			assert.deepEqual(
				colours.filter((name) => !offered.includes(name)),
				[],
			);
			assert.deepEqual(listRepeated(offered), []);
			for (const name of offered) assert.match(name, COLOUR_TOKEN);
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
	const pageKeys = records.flatMap(({ states }) =>
		states.flatMap((record) => (record.choice ? [record.choice] : [])),
	);
	const motionKeys = records.flatMap(({ animations = [] }) =>
		animations.map((record) => record.choice),
	);
	for (const [groups, used] of [
		[PAGE_LABELS, pageKeys],
		[ANIMATION_LABELS, motionKeys],
	]) {
		const keys = Object.values(groups).flatMap((group) => Object.keys(group));
		assert.deepEqual(listRepeated(keys), []);
		assert.deepEqual(new Set(used), new Set(keys));
	}
	assert.deepEqual(
		new Set(
			records.flatMap(({ sounds = [] }) => sounds.map(({ name }) => name)),
		),
		new Set(Object.keys(SOUND_LABELS)),
	);
});
