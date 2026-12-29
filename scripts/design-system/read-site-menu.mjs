import { join } from "node:path";
import {
	PAGE_LABELS,
	ANIMATION_LABELS,
	SOUND_LABELS,
	SOUND_GROUPS,
} from "./menu-labels.mjs";
import {
	listProductsInBarOrder,
	readSiteRegistry,
} from "../../src/shared/build/places.mjs";
import { readPageRegistry } from "../../src/shared/build/read-page-registry.mjs";
import { ROOT } from "../../src/shared/build/source-files.mjs";
import { readFamilyWord } from "../../src/shared/build/words.mjs";
import { SOUND_OFF_VALUE } from "../../src/shared/sound/sound-preference.mjs";
import { readSoundParameterName } from "../shared/browser-bundles/build-sound-script.mjs";
import { DELIVERY_SUPPORT } from "../shared/config/delivery-support.mjs";
import { readColourGroups } from "./read-colour-groups.mjs";

const START_OF_FRAGMENT = /(?=#)/;

const hasChoice = ({ group, choice }) =>
	group !== undefined || choice !== undefined;

const readSitePages = (site) =>
	readPageRegistry(join(ROOT, readSiteRegistry().SITES[site].pageRegistry));

const recordKey = ({ group, choice }) => `${group}/${choice}`;

export const checkMenuLabels = (records, labels) => {
	const used = new Map(records.map((record) => [recordKey(record), record]));
	for (const [group, { title, choices }] of Object.entries(labels)) {
		if (!Object.keys(choices).length)
			throw new Error(`No records for group ${group} across sites`);
		for (const [choice, label] of Object.entries(choices)) {
			const key = recordKey({ group, choice });
			if (!used.has(key)) throw new Error(`No record for ${key}`);
			if (!(title?.trim() && label?.trim()))
				throw new Error(
					`Blank label for ${key} on ${used.get(key).site ?? "all sites"} at ${used.get(key).page}`,
				);
		}
	}
};

export const listTitledSites = () => {
	const states = [];
	const animations = [];
	const sites = listProductsInBarOrder().filter((site) => {
		const registry = readSitePages(site);
		const titled = registry.states.filter(hasChoice);
		states.push(...titled.map((record) => ({ ...record, site })));
		animations.push(
			...(registry.animations ?? []).map((record) => ({ ...record, site })),
		);
		return titled.length > 0;
	});
	checkMenuLabels(states, PAGE_LABELS);
	checkMenuLabels(animations, ANIMATION_LABELS);
	return sites;
};

export const buildSiteMenu = (
	{ pages, states, animations = [], sounds = [] },
	{ site, name, soundParameter, colourGroups },
) => {
	const buildChoice = (
		{ page, state, group, choice, device, press, shows, plays },
		title,
	) => {
		const address = page + state;
		const hasSoundParameter = Object.hasOwn(
			pages[page].params ?? {},
			soundParameter,
		);
		const [path, fragment = ""] = address.split(START_OF_FRAGMENT);
		const quietAddress = hasSoundParameter
			? `${path}${path.includes("?") ? "&" : "?"}${soundParameter}=${SOUND_OFF_VALUE}${fragment}`
			: address;

		return {
			group,
			choice,
			title,
			device,
			address,
			quietAddress,
			press,
			description: shows ?? plays,
		};
	};
	const groupChoices = (declarations, labels) => {
		const byGroup = new Map();
		for (const record of declarations) {
			const { group, choice, page } = record;
			const location = `${group}/${choice} on ${site} at ${page}`;
			if (!Object.hasOwn(pages, page))
				throw new Error(`Unknown page for ${location}`);
			if (
				!(
					labels[group]?.title?.trim() && labels[group]?.choices[choice]?.trim()
				)
			)
				throw new Error(`No label for ${location}`);
			if (!byGroup.has(group)) byGroup.set(group, new Map());
			const members = byGroup.get(group);
			if (members.has(choice)) throw new Error(`Duplicate ${location}`);
			members.set(choice, record);
		}
		return Object.entries(labels).flatMap(([group, { title, choices }]) => {
			const members = byGroup.get(group);
			if (!members) return [];
			const offered = Object.entries(choices).flatMap(([choice, label]) => {
				const record = members.get(choice);
				return record ? [buildChoice(record, label)] : [];
			});
			return [{ group, title, choices: offered }];
		});
	};

	const pageGroups = groupChoices(states.filter(hasChoice), PAGE_LABELS);
	return {
		site,
		name,
		pageGroups,
		animationGroups: groupChoices(animations, ANIMATION_LABELS),
		sounds: sounds.map(({ name: sound, group }) => ({
			group: SOUND_GROUPS[group],
			name: sound,
			plays: SOUND_LABELS[sound],
		})),
		soundAddress: pageGroups[0].choices[0].address,
		colourGroups,
	};
};

export const readSiteMenu = (site) =>
	buildSiteMenu(readSitePages(site), {
		site,
		name: `${readFamilyWord("masthead.cloud")} ${readFamilyWord(`bar.products.${site}`)}`,
		soundParameter: readSoundParameterName(
			ROOT,
			DELIVERY_SUPPORT.soundPreference,
		),
		colourGroups: readColourGroups(site),
	});
