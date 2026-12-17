// Browser evidence uses each product's registered source painters.
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { WEB_SEARCH_CONFIG_PATH } from "../web-search-links/settings.mjs";

export const SOURCE_LINK_EVIDENCE = Object.freeze({
	balloonPainter: "src/cloudballoon/features/quiz/question-view.mjs",
	balloonReport: "src/cloudballoon/features/quiz/report-view.mjs",
	balloonEvidence: "src/cloudballoon/engine/evidence.mjs",
	tableAnswer: "src/cloudforest/shared/source-topic.mjs",
	tableBoard: "src/cloudforest/features/table/views/board-view.mjs",
	referenceList: "src/cloudsoup/features/reference/views/source-list.mjs",
	registerSources: "src/cloudsunset/features/register/views/entry-sources.mjs",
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
