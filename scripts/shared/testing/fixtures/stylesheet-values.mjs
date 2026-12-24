import { dirname, relative, resolve } from "node:path";
import { buildSourceFileReader } from "../../../../src/shared/build/source-files.mjs";
import { buildCheckValues } from "./check-values.mjs";

const IMPORT_PATH = /@import "(.*?)";/g;

export const buildStylesheetValues = (files, { respond } = {}) => {
	const { root, readFileText } = buildCheckValues(files);
	const sources = buildSourceFileReader(root, {
		readFileMetadata: (path) => ({
			isFile: () => Object.hasOwn(files, relative(root, path)),
		}),
		readContents: readFileText,
	});
	const requests = [];
	const bundleCss = (request) => {
		requests.push(request);
		let loadStyle;
		request.plugins[0].setup({
			onLoad: (_options, read) => {
				loadStyle = (path) => read({ path }).contents;
			},
		});
		const [entry] = request.entryPoints;
		const paths = [...loadStyle(entry).matchAll(IMPORT_PATH)].map(([, path]) =>
			resolve(dirname(entry), path),
		);
		const source = paths.map(loadStyle).join("\n");
		return {
			outputFiles: [{ text: respond ? respond(source, request) : source }],
		};
	};
	return { root, sources, readPath: (path) => path, bundleCss, requests };
};
