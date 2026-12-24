// The built table reads the checked game offers and deals cards from these deferred area parts.
import { formatScriptJson } from "../../../shared/build/format-script-json.mjs";
import { GAME_DATA_ID } from "../../consts/page-markup.mjs";
import {
	forest,
	buildPrintedCard,
	ruleBook,
	buildSoupCardAddress,
} from "./page-data.mjs";
import { SERVICE_ICON_SIZE } from "../../shared/card.mjs";
import {
	renderPlainCard,
	renderServiceTile,
} from "../templates/markup-inputs.mjs";
import { config, tableLayout } from "./page-settings.mjs";
import { animals, owlBoardLines, typing } from "./content.mjs";
import { resolveRulesFileName } from "../../features/rules/rules.mjs";

let serviceNames;

export function startPageGameData() {
	serviceNames = new Map(
		forest.cards.map((card) => [
			card.service,
			forest.pages[card.id].service.name,
		]),
	);
}

export const buildAreaCardRecords = (cards) =>
	cards.map((record) => {
		const printed = {
			...buildPrintedCard(record.id, record.suit),
			kind: record.kind,
		};
		const { prompt, explanation, quote, service, thread } = printed.page;
		const source = quote?.page_address ?? thread.flatMap((row) => row.pages)[0];
		if (!source) throw new Error("No AWS page for " + record.id);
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
		const soup = [
			...new Map(
				thread.map(({ card, pointer }) => {
					const name = serviceNames.get(card.service);
					if (!name)
						throw new Error("No name for supporting service " + card.service);
					return [buildSoupCardAddress(card, pointer), name];
				}),
			),
		];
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
			face: renderPlainCard(printed),
			print: printed.print,
			page: {
				prompt,
				explanation,
				service: service.name,
				tile: renderServiceTile(service, SERVICE_ICON_SIZE, area),
				soup: soup.map(([address]) => address),
				soupNames: soup.map(([, name]) => name),
				sources: [source],
			},
		};
	});

function buildGameData() {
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
		rulesPages,
		offers,
		fingerprint: forest.fingerprint,
		shared,
		owlBoardLines,
		animals,
		typing,
		pauseOwlLookMilliseconds: config.pauseOwlLookMilliseconds,
		layout: tableLayout,
	};
}

export default () => `<script type="application/json" id="${GAME_DATA_ID}">${formatScriptJson(buildGameData())}</script>
`;
