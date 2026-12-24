// The compiler proof uses the pinned installation and the declarations each environment requires.
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";

const PACKAGES = "node_modules";

const TARGET = "ES2025";

export const EXACT_PACKAGE_VERSION = /^\d+\.\d+\.\d+$/;

export const TYPE_COMPILER = Object.freeze({
	packageFolder: PACKAGES,
	packagePrefix: `${PACKAGES}/`,
	typeFolder: `${PACKAGES}/@types`,
	compilerEntry: `${PACKAGES}/typescript/bin/tsc`,
	manifest: REPOSITORY_LAYOUT.packageManifest,
	lock: "package-lock.json",
	maxOutput: 16 * 1024 * 1024,
	packages: Object.freeze({
		compiler: "typescript",
		node: "@types/node",
		undici: "undici-types",
	}),
	libraryFolder: "lib",
	module: "NodeNext",
	target: TARGET,
	libraries: Object.freeze({
		node: [TARGET],
		dom: [TARGET, "DOM", "DOM.Iterable"],
	}),
	declarations: Object.freeze({
		target: "lib.es2025.d.ts",
		index: "index.d.ts",
		dom: "lib.dom.d.ts",
		domIterable: "lib.dom.iterable.d.ts",
	}),
});
