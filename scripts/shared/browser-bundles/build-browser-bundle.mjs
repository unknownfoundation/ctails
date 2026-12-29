// Acyclic browser entries can run as one classic script without a module loader.
import { createRequire } from "node:module";
import { Script } from "node:vm";
import { join } from "node:path";

const require = createRequire(import.meta.url);

const compileBrowserScript = (request) => require("esbuild").buildSync(request);

export const readClassicBrowserBundle = (result) => {
	if (
		result.outputFiles.length !== 1 ||
		Object.values(result.metafile.outputs).some((file) => file.imports.length)
	) {
		throw new Error("browser entry must produce one script without imports");
	}

	const text = result.outputFiles[0].text;

	// biome-ignore lint/correctness/noUnusedInstantiation: Compile to validate classic script syntax without running it.
	new Script(text);

	const emittedModules = Object.values(result.metafile.outputs).flatMap(
		(output) =>
			Object.entries(output.inputs ?? {})
				.filter(([, input]) => input.bytesInOutput > 0)
				.map(([path]) => path),
	);
	return { text, inputs: Object.keys(result.metafile.inputs), emittedModules };
};

export const buildBrowserBundle = (
	root,
	{
		contents,
		output,
		minifyWhitespace = false,
		minify,
		reviewAddresses = false,
		compile = compileBrowserScript,
	},
	bundle,
) => {
	const shouldMinify = minify ?? bundle.minify;
	const result = compile({
		absWorkingDir: root,
		stdin: {
			contents,
			resolveDir: root,
			sourcefile: bundle.entryName,
			loader: "js",
		},
		outfile: join(root, bundle.outputFolder, output),
		define: { "import.meta.reviewAddresses": String(reviewAddresses) },
		bundle: true,
		platform: "browser",
		format: "iife",
		target: bundle.target,
		splitting: false,
		minify: shouldMinify,
		minifyWhitespace: shouldMinify || minifyWhitespace,
		treeShaking: true,
		charset: "utf8",
		legalComments: "inline",
		metafile: true,
		write: false,
		banner: { js: "'use strict';" },
	});

	return readClassicBrowserBundle(result);
};
