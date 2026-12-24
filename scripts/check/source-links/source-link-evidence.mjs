// Browser evidence uses each product's registered source painters.
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { WEB_SEARCH_CONFIG_PATH } from "../web-search-links/settings.mjs";

export const SOURCE_LINK_EVIDENCE = Object.freeze({
	balloonPainter:
		"src/cloudballoon/features/quiz/managers/question-presentation.mjs",
	balloonReport:
		"src/cloudballoon/features/quiz/managers/missed-answers-presentation.mjs",
	balloonEvidence: "src/cloudballoon/features/quiz/engine/evidence.mjs",
	tableAnswer: "src/cloudforest/shared/source-topic.mjs",
	tableBoard: "src/cloudforest/features/table/managers/board-presentation.mjs",
	referencePresentation: "src/cloudsoup/build/templates/presentation.mjs",
	registerSources: "src/cloudsunset/build/templates/entry-sources.mjs",
	familySourceLinks: "src/shared/sources/source-links.mjs",
	sharedSearch: WEB_SEARCH_CONFIG_PATH,
	familyWebSearch: "src/shared/sources/render-web-search.mjs",
	storageGuide: "https://docs.aws.amazon.com/storage/",
	landingPage: REPOSITORY_LAYOUT.landingPage,
	newTabWord: "common.newTab",
	minimumNameLength: 2,
	partsFolder: "parts",
	products: Object.freeze({
		cloudsoup: Object.freeze({ kind: "reference", recordsUseLists: true }),
		cloudballoon: Object.freeze({ kind: "quiz" }),
		cloudforest: Object.freeze({ kind: "game" }),
		cloudsunset: Object.freeze({ kind: "register" }),
	}),
});
