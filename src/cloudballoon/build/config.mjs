// Outputs and resource settings for the site build.
import { ALL_AREAS_SCOPE } from "../consts/quiz-vocabulary.mjs";

export const PAGE_CONFIG = Object.freeze({
	styles: Object.freeze({
		out: "cloudballoon/cloudballoon.css",
		layer: "cloud",
	}),
	scripts: Object.freeze({
		out: "cloudballoon/balloon.js",
	}),
	dist: Object.freeze({
		sound: "sound.js",
	}),
	parts: Object.freeze({
		out: "cloudballoon/parts",
		areaRecords: Object.freeze({
			file: "cloudballoon/catalogue.json",
			list: "quizzes",
			omit: ALL_AREAS_SCOPE,
		}),
	}),
});
