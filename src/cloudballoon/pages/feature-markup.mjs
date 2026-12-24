import { buildLogoParts } from "../../shared/build/logo.mjs";
import { writeBuildProblem } from "../../shared/build/problems.mjs";
import {
	renderFoot as siteFoot,
	renderFootScene,
} from "../../shared/build/foot.mjs";
import { ABOUT, L, T, counted, say, used } from "./locales.mjs";
import { drawing } from "./drawings.mjs";
import { ICON_ADDRESS, LOGO_ADDRESS } from "./paths.mjs";
import { prepareAboutBody } from "./about-credits.mjs";
import {
	DEFAULT_QUIZ_ROW,
	QUIZZES,
	READING_REPORT,
	REVIEW_QUESTIONS,
	SERVICES_BY_CARD_KEY,
	unlistedFields,
} from "./read-catalogue.mjs";
import {
	renderLargeMasthead,
	renderPartingClouds,
	renderSky,
	renderSmallMasthead,
} from "../features/flight/flight-page.mjs";
import {
	renderDialogs,
	renderQuizHome,
	renderQuizQuestion,
	renderQuizReport,
} from "../features/quiz/quiz-page.mjs";
import { renderFoot } from "../features/foot/foot-view.mjs";

// The large logo animates only the group that holds its aerostat.
const AEROSTAT_GROUP = '<g transform="translate(44 3)';

function readMastheadLogo(logosFolder) {
	const parts = buildLogoParts("cloud-balloon", AEROSTAT_GROUP, logosFolder);
	if (!parts) {
		writeBuildProblem(
			"the logo cloud-balloon.svg has no aerostat group where the build looks for it",
		);
		return "";
	}
	return drawing("masthead-logo", { logo: parts[0], aerostat: parts[1] });
}

const renderMasthead = () =>
	renderSmallMasthead({
		logoAddress: LOGO_ADDRESS,
		T,
	});

export const renderHome = (logosFolder) =>
	renderQuizHome({
		quizzes: QUIZZES,
		services: SERVICES_BY_CARD_KEY,
		iconAddress: ICON_ADDRESS,
		unlisted: unlistedFields,
		renderMasthead: () =>
			renderLargeMasthead({ logo: readMastheadLogo(logosFolder), T }),
		drawing,
		L,
		T,
		say,
	});

export const renderReadingQuestion = (question, index) =>
	renderQuizQuestion({
		question,
		index,
		total: REVIEW_QUESTIONS.length,
		services: SERVICES_BY_CARD_KEY,
		renderMasthead,
		L,
		T,
		say,
	});

export const renderReadingReport = () =>
	renderQuizReport({
		result: READING_REPORT,
		questions: REVIEW_QUESTIONS,
		services: SERVICES_BY_CARD_KEY,
		renderMasthead,
		L,
		say,
		counted,
	});

export const renderQuizDialogs = () =>
	renderDialogs({ defaultRow: DEFAULT_QUIZ_ROW, L, prepareAboutBody });

export const renderPageFoot = (buildStamp, templatePath) =>
	renderFoot({
		buildStamp,
		templatePath,
		siteFoot,
		scene: renderFootScene(drawing("foot-scene")),
		ABOUT,
		L,
		say,
		used,
	});

export const renderFlightSky = () => renderSky(drawing);
export const renderEntranceClouds = () => renderPartingClouds(drawing);
