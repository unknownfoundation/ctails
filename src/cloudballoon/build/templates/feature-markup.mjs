import {
	renderFootScene,
	renderFoot as siteFoot,
} from "../../../shared/build/foot.mjs";
import { renderDrawing } from "../content/drawings.mjs";
import {
	aboutWords,
	formatWord,
	renderCountedWord,
	renderLabelledWord,
	renderWord,
	used,
} from "../content/locales.mjs";
import {
	buildQuizHomeRows,
	buildReadingQuestionPresentation,
	buildReadingReportPresentation,
} from "../content/quiz/page-presentations.mjs";
import {
	defaultQuizRow,
	quizzes,
	readingReport,
	reviewQuestions,
	unlistedFields,
} from "../content/read-catalogue.mjs";
import { servicesByCardKey } from "../content/read-quiz-data.mjs";
import { ICON_ADDRESS, LOGO_ADDRESS } from "../paths.mjs";
import { renderQuizAboutBody } from "./about-credits.mjs";
import {
	renderLargeMasthead,
	renderSmallMasthead,
} from "./flight/masthead.mjs";
import { renderBalloonFoot } from "./foot-view.mjs";
import { renderDialogs } from "./quiz/dialogs.mjs";
import { renderEndReport } from "./quiz/end-report.mjs";
import { renderQuizList } from "./quiz/home.mjs";
import { renderQuestion } from "./quiz/question.mjs";

const renderMasthead = () =>
	renderSmallMasthead({
		logoAddress: LOGO_ADDRESS,
		renderWord,
	});

export const renderQuizHomePage = (logo) =>
	renderQuizList({
		rows: buildQuizHomeRows({
			quizzes,
			services: servicesByCardKey,
			iconAddress: ICON_ADDRESS,
			formatWord,
		}),
		unlisted: unlistedFields,
		renderMasthead: () => renderLargeMasthead({ logo, renderWord }),
		renderDrawing,
		renderLabelledWord,
		renderWord,
	});

export const renderReadingQuestion = (question, index) =>
	renderQuestion({
		...buildReadingQuestionPresentation({
			question,
			index,
			total: reviewQuestions.length,
			services: servicesByCardKey,
			formatWord,
		}),
		renderMasthead,
		renderLabelledWord,
		renderWord,
	});

export const renderReadingReport = () =>
	renderEndReport({
		...buildReadingReportPresentation({
			result: readingReport,
			questions: reviewQuestions,
			services: servicesByCardKey,
			formatWord,
		}),
		renderMasthead,
		renderLabelledWord,
		renderCountedWord,
	});

export const renderQuizDialogs = () =>
	renderDialogs({
		defaultRow: defaultQuizRow,
		renderLabelledWord,
		renderQuizAboutBody,
	});

export const renderPageFoot = (buildStamp, presentation) =>
	renderBalloonFoot({
		buildStamp,
		presentation,
		siteFoot,
		scene: renderFootScene(renderDrawing("foot-scene")),
		aboutWords,
		renderLabelledWord,
		formatWord,
		used,
	});
