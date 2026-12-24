// Outputs and resource settings for the site build.
import { AWS_ICON_DIRECTORY } from "../../shared/consts/icon-paths.mjs";
import { GAME } from "../consts/game-vocabulary.mjs";
import {
	ANSWER_INDEX_PART,
	DECK_PART_PREFIX,
	DEFERRED_BOARD_FILE,
	END_PART,
	PARTS_DIRECTORY,
	QUESTION_PART,
	REVIEW_PART_PREFIX,
	TABLE_PART,
} from "../consts/resource-addresses.mjs";

export const COMPONENT_STYLE_FILE = "components.css";

export const SCREEN_STYLE_FILE = "screens.css";

export const SOUND_FILE = "sound.js";

export const PAGE_CONFIG = Object.freeze({
	styles: Object.freeze({
		out: "cloudforest/cloudforest.css",
		layer: "cloud",
	}),
	parts: Object.freeze({
		out: `cloudforest/${PARTS_DIRECTORY}`,
		areaRecords: Object.freeze({
			file: "cloudforest/deck/areas.json",
			populated: "cards",
			prefix: DECK_PART_PREFIX,
		}),
		files: Object.freeze([
			Object.freeze({
				name: TABLE_PART,
			}),
			Object.freeze({
				name: REVIEW_PART_PREFIX + GAME.lastCard,
			}),
			Object.freeze({
				name: REVIEW_PART_PREFIX + GAME.collect,
			}),
			Object.freeze({
				name: REVIEW_PART_PREFIX + GAME.ladder,
			}),
			Object.freeze({
				name: REVIEW_PART_PREFIX + GAME.flash,
			}),
			Object.freeze({
				name: END_PART,
			}),
			Object.freeze({
				name: ANSWER_INDEX_PART,
			}),
			Object.freeze({
				name: QUESTION_PART,
			}),
		]),
	}),
	scripts: Object.freeze({
		out: "cloudforest/board.js",
		deferred: Object.freeze({
			out: `cloudforest/${DEFERRED_BOARD_FILE}`,
		}),
	}),
	dist: Object.freeze({
		deferredFiles: "deferred-files.json",
		sound: SOUND_FILE,
		files: Object.freeze([
			`shared/${AWS_ICON_DIRECTORY}/Arch_Amazon-CloudFront_64.svg`,
			`shared/${AWS_ICON_DIRECTORY}/Arch_Amazon-Route-53_64.svg`,
			`shared/${AWS_ICON_DIRECTORY}/Arch_AWS-Backup_64.svg`,
			`shared/${AWS_ICON_DIRECTORY}/Arch_AWS-Interconnect_64.svg`,
			`shared/${AWS_ICON_DIRECTORY}/Arch_AWS-Storage-Gateway_64.svg`,
			`shared/${AWS_ICON_DIRECTORY}/Arch_AWS-Transit-Gateway_64.svg`,
			"shared/animals/owl.svg",
			"shared/animals/fox.svg",
			"shared/animals/hedgehog.svg",
			"shared/animals/bear.svg",
			"shared/animals/raccoon.svg",
			"shared/animals/hare.svg",
			"shared/animals/frog.svg",
			"shared/animals/snail.svg",
			"shared/animals/badger.svg",
			"shared/animals/heron.svg",
		]),
	}),
});
