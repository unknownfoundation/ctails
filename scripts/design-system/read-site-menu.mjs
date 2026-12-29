import { join } from "node:path";
import { PAGE_LABELS, ANIMATION_LABELS, SOUND_LABELS } from "./menu-labels.mjs";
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

const hasChoice = ({ choice }) => choice !== undefined;

const readSitePages = (site) =>
	readPageRegistry(join(ROOT, readSiteRegistry().SITES[site].pageRegistry));

export const listTitledSites = () =>
	listProductsInBarOrder().filter((site) =>
		readSitePages(site).states.some(hasChoice),
	);

export const buildSiteMenu = (
	{ pages, states, animations = [], sounds = [] },
	{ site, name, soundParameter, colourGroups },
) => {
	const buildChoice = (
		{ page, state, choice, device, press, shows, plays },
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
			key: choice,
			title,
			device,
			address,
			quietAddress,
			press,
			description: shows ?? plays,
		};
	};
	const groupChoices = (declarations, labels) => {
		const byKey = new Map(
			declarations.map((record) => [record.choice, record]),
		);
		return Object.entries(labels).flatMap(([title, entries]) => {
			const choices = Object.entries(entries).flatMap(([key, label]) => {
				const record = byKey.get(key);
				return record ? [buildChoice(record, label)] : [];
			});
			return choices.length ? [{ title, choices }] : [];
		});
	};

	const pageGroups = groupChoices(states.filter(hasChoice), PAGE_LABELS);
	return {
		site,
		name,
		pageGroups,
		animationGroups: groupChoices(animations, ANIMATION_LABELS),
		sounds: sounds.map(({ name: sound }) => ({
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
