// The built table reads the checked game offers and deals cards from these deferred area parts.

import { resolveRulesFileName } from "../paths.mjs";
import { animals, applyLeftOutCard, typing } from "./content.mjs";
import { owlBoardLines } from "./locales.mjs";
import {
	buildPrintedCard,
	buildSoupCardAddress,
	forest,
	ruleBook,
} from "./page-data.mjs";
import { config, tableLayoutSettings } from "./page-settings.mjs";
import { listSupportingServices } from "./supporting-services.mjs";

let serviceNames;

export const buildGameDataInputs = () => {
	serviceNames = new Map(
		forest.cards.map((card) => [
			card.service,
			forest.pages[card.id].service.name,
		]),
	);
};

export const buildAreaCardInputs = (cards) =>
	cards.map((record) => {
		const printed = {
			...buildPrintedCard(record.id, record.suit),
			kind: record.kind,
		};
		const { prompt, explanation, quote, service, thread } = printed.page;
		const source = quote?.page_address ?? thread.flatMap((row) => row.pages)[0];
		if (!source)
			applyLeftOutCard({
				file: "deck/pages.json.thread.pages",
				id: record.id,
				error: "No AWS page; source link left out",
			});
		// Public deck parts have a fixed field order, independent of the JSON file's key order.
		const {
			id,
			area,
			service: serviceId,
			topic,
			family,
			kind,
			rank,
			band,
			creature: rankCreature,
			height,
			hasClue,
			stripHidden,
			hasServiceIcon,
			rests_on,
			right,
			wrong,
		} = record;
		const supportingThread = thread.filter(({ card }) => {
			if (
				card.service === undefined ||
				forest.cards.some(
					(held) => held.service === card.service && held.area === card.area,
				)
			)
				return true;
			applyLeftOutCard({
				file: "deck/pages.json.thread.card",
				id: record.id,
				followed: [`service ${card.service} in area ${card.area}`],
			});
			return false;
		});
		const soup = listSupportingServices(supportingThread, {
			serviceNames,
			buildCardAddress: buildSoupCardAddress,
		});
		return {
			id,
			area,
			service: serviceId,
			topic,
			family,
			kind,
			suit: printed.suit,
			rank,
			band,
			creature: rankCreature,
			height,
			...(record.ace_reason === null ? {} : { ace_reason: record.ace_reason }),
			hasClue,
			stripHidden,
			...(hasServiceIcon && { hasServiceIcon }),
			rests_on,
			right,
			wrong,
			choiceVersion: record.choiceVersion,
			choiceLabels: record.choiceLabels,
			face: printed,
			print: printed.print,
			page: {
				prompt,
				explanation,
				service: service.name,
				tile: service,
				soup: soup.map(([address]) => address),
				soupNames: soup.map(([, name]) => name),
				sources: source ? [source] : [],
			},
		};
	});

export const buildGameData = () => {
	const offers = Object.fromEntries(
		Object.entries(ruleBook.games).map(([id, rule]) => {
			const { dataGame, ...offer } = rule;
			return [id, offer];
		}),
	);
	const { shared } = ruleBook;
	const rulesPages = Object.fromEntries(
		config.games.map((game) => [game, resolveRulesFileName(game)]),
	);
	return {
		games: config.games,
		firstGame: config.firstGame,
		seats: config.seats,
		rulesPages,
		offers,
		fingerprint: forest.fingerprint,
		shared,
		owlBoardLines,
		animals,
		typing,
		pauseOwlLookMilliseconds: config.pauseOwlLookMilliseconds,
		layout: tableLayoutSettings,
	};
};
