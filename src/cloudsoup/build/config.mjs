// Outputs and resource settings for the site build.
export const PAGE_CONFIG = Object.freeze({
	styles: Object.freeze({
		out: "cloudsoup/cloudsoup.css",
		layer: "cloud",
	}),
	scripts: Object.freeze({
		out: "cloudsoup/app.js",
	}),
	dist: Object.freeze({
		files: Object.freeze(["shared/features/loader.js"]),
	}),
	parts: Object.freeze({
		out: "cloudsoup/parts",
		files: Object.freeze([
			Object.freeze({
				name: "search-index",
			}),
		]),
	}),
});
