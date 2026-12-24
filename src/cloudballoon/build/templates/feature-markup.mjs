import { buildLogoParts } from "../../../shared/build/logo.mjs";
import { writeBuildProblem } from "../../../shared/build/problems.mjs";
import {
	renderFoot as siteFoot,
	renderFootScene,
} from "../../../shared/build/foot.mjs";
import {
	aboutWords,
	renderLabelledWord,
	renderWord,
	renderCountedWord,
	formatWord,
	used,
} from "../content/locales.mjs";
import { drawing } from "../content/drawings.mjs";
import { ICON_ADDRESS, LOGO_ADDRESS } from "../paths.mjs";
import { renderQuizAboutBody } from "./about-credits.mjs";
import {
	defaultQuizRow,
	quizzes,
	readingReport,
	reviewQuestions,
	servicesByCardKey,
	unlistedFields,
} from "../content/read-catalogue.mjs";
import {
	renderLargeMasthead,
	renderSmallMasthead,
} from "./flight/masthead.mjs";
import { renderPartingClouds } from "./flight/parting-clouds.mjs";
import { renderSky } from "./flight/sky.mjs";
import { renderDialogs } from "./quiz/dialogs.mjs";
import {
	renderQuizHome,
	renderQuizQuestion,
	renderQuizReport,
} from "./quiz/quiz-page.mjs";
import { renderBalloonFoot } from "./foot-view.mjs";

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
		renderWord,
	});

export const renderQuizHomePage = (logosFolder) =>
	renderQuizHome({
		quizzes,
		services: servicesByCardKey,
		iconAddress: ICON_ADDRESS,
		unlisted: unlistedFields,
		renderMasthead: () =>
			renderLargeMasthead({ logo: readMastheadLogo(logosFolder), renderWord }),
		drawing,
		renderLabelledWord,
		renderWord,
		formatWord,
	});

export const renderReadingQuestion = (question, index) =>
	renderQuizQuestion({
		question,
		index,
		total: reviewQuestions.length,
		services: servicesByCardKey,
		renderMasthead,
		renderLabelledWord,
		renderWord,
		formatWord,
	});

export const renderReadingReport = () =>
	renderQuizReport({
		result: readingReport,
		questions: reviewQuestions,
		services: servicesByCardKey,
		renderMasthead,
		renderLabelledWord,
		formatWord,
		renderCountedWord,
	});

export const renderQuizDialogs = () =>
	renderDialogs({
		defaultRow: defaultQuizRow,
		renderLabelledWord,
		renderQuizAboutBody,
	});

export const renderPageFoot = (buildStamp, templatePath) =>
	renderBalloonFoot({
		buildStamp,
		templatePath,
		siteFoot,
		scene: renderFootScene(drawing("foot-scene")),
		aboutWords,
		renderLabelledWord,
		formatWord,
		used,
	});

export const renderFlightSky = () => renderSky(drawing);
export const renderEntranceClouds = () => renderPartingClouds(drawing);
