// Record filenames and schema ownership follow the products' field references.
import { BALLOON_CATALOGUE } from "../../shared/config/balloon-catalogue.mjs";
import { AWS_ICON_FOLDER } from "../../shared/config/asset-paths.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { ICON_ASSET_DIRECTORY } from "../../../src/shared/consts/icon-paths.mjs";

const JSON_SUFFIX = ".json";

const RECORD_FILES = Object.freeze({
	closedSets: "closed-sets.json",
	quizCatalogue: BALLOON_CATALOGUE.catalogueFile,
	quizServices: "cards/services.json",
	quizLanding: "cloudballoon/index.html",
	siteSettings: "config/site.mjs",
	soupIndex: "index.json",
	uncoveredServices: "search/uncovered.json",
	rulebook: "rules/book.json",
	deckAreas: "deck/areas.json",
	deckCards: "deck/cards.json",
	deckPages: "deck/pages.json",
	deckPlaces: "deck/places.json",
	deckReview: "deck/review.json",
	reviewCards: "review/cards.json",
	reviewQuestions: "review/questions.json",
	reviewPlayers: "review/players.json",
	reviewSeats: "review/seats.json",
	reviewServices: "review/services.json",
	setupAsks: "setup/asks.json",
	setupNames: "setup/names.json",
	registerIndex: "register/index.json",
	registerSchedules: "register/schedules.json",
	sunsetCredits: "about/site.json",
	sharedIcons: `${REPOSITORY_LAYOUT.familyFolder}/${ICON_ASSET_DIRECTORY}`,
	familyFontSheet: "src/shared/assets/fonts/fonts.css",
});

const COMMON_RECORDS = [RECORD_FILES.closedSets.slice(0, -JSON_SUFFIX.length)];

const FIXED = {
	cloudballoon: [
		"about",
		RECORD_FILES.quizCatalogue.slice(0, -JSON_SUFFIX.length),
		RECORD_FILES.quizServices.slice(0, -JSON_SUFFIX.length),
	],
	cloudforest: [
		"about/credits",
		RECORD_FILES.deckAreas.slice(0, -JSON_SUFFIX.length),
		RECORD_FILES.deckCards.slice(0, -JSON_SUFFIX.length),
		RECORD_FILES.deckPages.slice(0, -JSON_SUFFIX.length),
		RECORD_FILES.deckPlaces.slice(0, -JSON_SUFFIX.length),
		RECORD_FILES.deckReview.slice(0, -JSON_SUFFIX.length),
		RECORD_FILES.reviewCards.slice(0, -JSON_SUFFIX.length),
		RECORD_FILES.reviewPlayers.slice(0, -JSON_SUFFIX.length),
		RECORD_FILES.reviewQuestions.slice(0, -JSON_SUFFIX.length),
		RECORD_FILES.reviewSeats.slice(0, -JSON_SUFFIX.length),
		RECORD_FILES.reviewServices.slice(0, -JSON_SUFFIX.length),
		RECORD_FILES.rulebook.slice(0, -JSON_SUFFIX.length),
		RECORD_FILES.setupAsks.slice(0, -JSON_SUFFIX.length),
		RECORD_FILES.setupNames.slice(0, -JSON_SUFFIX.length),
	],
	cloudsoup: [
		RECORD_FILES.soupIndex.slice(0, -JSON_SUFFIX.length),
		RECORD_FILES.uncoveredServices.slice(0, -JSON_SUFFIX.length),
	],
	cloudsunset: [
		RECORD_FILES.sunsetCredits.slice(0, -JSON_SUFFIX.length),
		"register/entries",
		RECORD_FILES.registerIndex.slice(0, -JSON_SUFFIX.length),
		"register/renames",
		RECORD_FILES.registerSchedules.slice(0, -JSON_SUFFIX.length),
		"register/versions",
	],
};

const SHARDS = {
	cloudballoon: {
		index: RECORD_FILES.quizCatalogue,
		folders: { areas: "area" },
	},
	cloudsoup: {
		index: RECORD_FILES.soupIndex,
		folders: { areas: "area", cards: "cards" },
	},
};

const AREA_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

const ANNOTATIONS = ["$comment"];

const dependencies = {
	cloudballoon: ["cloudsoup"],
	cloudforest: ["cloudsoup"],
	cloudsoup: ["cloudsunset"],
	cloudsunset: ["cloudsoup"],
};

export const PRODUCT_RECORDS = Object.freeze({
	roles: Object.freeze({
		reference: "cloudsoup",
		quiz: "cloudballoon",
		deck: "cloudforest",
		register: "cloudsunset",
	}),
	serviceDeliveryPath: /^cloudsoup\/([^/]+)\/([^/]+)\/index\.html$/,
	retirementRecordReference:
		/^cloudsunset\/register\.json#retirements\[(\d+)\]$/,
	registerFieldPrefix: "cloudsunset/register.json#",
	awsIconFolder: AWS_ICON_FOLDER,
	files: RECORD_FILES,
	common: COMMON_RECORDS,
	fixed: FIXED,
	shards: SHARDS,
	areaId: AREA_ID,
	annotations: ANNOTATIONS,
	dependencies,
	schemaSuffix: ".schema.json",
	schemaPrefix: "schemas/",
	dataPrefix: REPOSITORY_LAYOUT.dataPrefix,
	sourcePrefix: REPOSITORY_LAYOUT.sourcePrefix,
	pageRegistry: REPOSITORY_LAYOUT.pageRegistry,
	maxDiagnosticValue: 300,
	sharedCreditProduct: "cloudsoup",
	licenceFallback: "cloudsunset",
	products: Object.freeze({
		cloudballoon: Object.freeze({
			kind: "quiz",
			schemaNames: Object.freeze({ "cards/services": "cards" }),
			indexAlternatives: Object.freeze(["#0", "#1"]),
			quizClosedSets: true,
		}),
		cloudforest: Object.freeze({
			kind: "deck",
			useFullSchemaPath: true,
			deckClosedSets: true,
		}),
		cloudsoup: Object.freeze({
			kind: "reference",
			comparisonClosedSets: true,
			publishFonts: true,
		}),
		cloudsunset: Object.freeze({ kind: "register", registerClosedSets: true }),
	}),
});
