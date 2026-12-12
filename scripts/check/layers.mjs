// Application and shared folders keep rules, browser effects, drawing and build inputs apart.
// Reads module declarations, re-exports and direct import/require calls, including in template slots.
// Checks direct names and literal properties for browser effects. This is a source check, with no
// name resolution for aliases, computed properties, generated script text or names shared by a bundle.
//   node scripts/check/layers.mjs [<site>] [--root=<folder>]
import { join } from "node:path";
import { APPS, ROOT, read, rel, report, walkAppCode } from "./lib.mjs";
import { openSourceFiles } from "../repository/source-files.mjs";
import { decodedLiteral, lexemes } from "./interface-words/lexemes.mjs";

const IMPORTS = {
	lib: new Set(["lib", "consts"]),
	features: new Set(["lib", "features", "components", "consts"]),
	components: new Set([
		"lib",
		"components",
		"consts",
		"build",
		"scripts/build",
	]),
	build: null,
	consts: new Set(),
};
const BROWSER = new Set([
	"window",
	"document",
	"location",
	"navigator",
	"self",
	"fetch",
]);
const HISTORY_OPERATIONS = new Set([
	"back",
	"forward",
	"go",
	"pushState",
	"replaceState",
	"state",
]);
const STORAGE = new Set([
	"localStorage",
	"sessionStorage",
	"indexedDB",
	"caches",
	"cookie",
]);
const STORAGE_OPERATIONS = new Set(["getItem", "setItem", "removeItem"]);
const TIMERS = new Set([
	"setTimeout",
	"clearTimeout",
	"setInterval",
	"clearInterval",
	"requestAnimationFrame",
	"cancelAnimationFrame",
	"requestIdleCallback",
	"cancelIdleCallback",
]);
const RESOURCE_GLOBALS = new Set([
	"performance",
	"crypto",
	"process",
	"Buffer",
]);
const GLOBAL_RECEIVERS = new Set(["globalThis", "self", "window", "global"]);
const LIVE_MEMBERS = new Map([
	["Date", "now"],
	["Math", "random"],
]);
const FEATURE_PATH =
	/^src\/[^/]+\/features\/[^/]+\/(?:(views|managers|consts)\/|[^/]+-(view|manager)\.mjs$)/;
const DOMAIN_PATH = /^src\/[^/]+\/([^/]+)\//;
const ROLES = {
	pages: "build",
	shared: "lib",
	engine: "lib",
	reference: "lib",
	chronology: "lib",
	managers: "features",
	adapters: "features",
	interaction: "features",
	sound: "features",
	views: "components",
	styles: "components",
	config: "consts",
};
// Some source folders hold both pure calculations and effectful modules. Name those exceptions by the
// module's actual path, so a moved module does not lose its original layer contract.
const ROLE_BY_FILE = new Map([
	["src/cloudballoon/pages/page.mjs", "components"],
	["src/cloudsoup/pages/page.mjs", "components"],
	["src/cloudsunset/pages/page.mjs", "components"],
	["src/cloudforest/pages/body-opening.mjs", "components"],
	["src/cloudforest/pages/document-close.mjs", "components"],
	["src/cloudforest/pages/document-head.mjs", "components"],
	["src/cloudforest/pages/foot.mjs", "components"],
	["src/cloudforest/pages/masthead.mjs", "components"],
	["src/cloudballoon/features/quiz/views/service-icon.mjs", "build"],
	["src/cloudforest/pages/early-opening.mjs", "build"],
	["src/cloudforest/features/about/about.mjs", "components"],
	["src/cloudforest/features/about/face.mjs", "components"],
	["src/cloudsunset/features/register/views/entry-sources.mjs", "build"],
	["src/cloudforest/pages/board-review-parts.mjs", "components"],
	["src/cloudforest/pages/resource-addresses.mjs", "consts"],
	["src/cloudforest/pages/collect-review.mjs", "components"],
	["src/cloudforest/pages/flash-review.mjs", "components"],
	["src/cloudforest/pages/game-data.mjs", "components"],
	["src/cloudforest/pages/pages.mjs", "components"],
	["src/cloudforest/pages/review-cases-page.mjs", "components"],
	["src/cloudforest/pages/script-words.mjs", "components"],
	["src/cloudforest/features/ending/managers/ending-summary.mjs", "components"],
	["src/cloudforest/features/rules/rules-navigation.mjs", "lib"],
	["src/cloudforest/engine/game-vocabulary.mjs", "consts"],
	["src/cloudsoup/consts/record-kinds.mjs", "consts"],
	["src/cloudsoup/consts/views.mjs", "consts"],
	["src/cloudsunset/adapters/register-page.mjs", "features"],
	["src/cloudsunset/features/register/managers/web-search.mjs", "features"],
	["src/cloudballoon/adapters/load-areas.mjs", "lib"],
	["src/cloudballoon/adapters/question-parts.mjs", "lib"],
	["src/cloudballoon/engine/evidence.mjs", "lib"],
	["src/cloudforest/adapters/checkpoint-keys.mjs", "lib"],
	["src/cloudforest/features/table/managers/hand-press.mjs", "lib"],
	["src/cloudforest/features/table/managers/owl.mjs", "lib"],
	["src/cloudforest/features/table/managers/play-session.mjs", "lib"],
	["src/cloudforest/features/table/managers/table-scene.mjs", "lib"],
	["src/cloudforest/features/rules/views/rule-fields.mjs", "lib"],
	["src/cloudforest/features/rules/views/rule-sheet.mjs", "lib"],
	["src/cloudsunset/engine/entry-details.mjs", "lib"],
	["src/cloudsunset/features/scene/managers/heron-peck.mjs", "lib"],
	["src/shared/adapters/offered-sizes.mjs", "lib"],
	["src/shared/adapters/random.mjs", "lib"],
]);
const SCRIPT = /\.(?:[cm]?js)$/;

function sourceRole(file) {
	const [, shelf, suffix] = FEATURE_PATH.exec(file) ?? [];
	const featureRole = shelf ?? (suffix && suffix + "s");
	const folder = featureRole ?? DOMAIN_PATH.exec(file)?.[1];
	return (
		ROLE_BY_FILE.get(file) ??
		(/^src\/cloudforest\/features\/[^/]+\/views\//.test(file)
			? "components"
			: undefined) ??
		ROLES[folder] ??
		folder ??
		(file.startsWith("src/") ? "features" : undefined)
	);
}

function literal(token) {
	return token?.kind === "text" && !token.slots.length
		? decodedLiteral(token.value)
		: null;
}

function modulePath(tokens, index) {
	const word = tokens[index].value;
	const next = tokens[index + 1];
	if (
		(word === "import" || word === "require") &&
		next?.kind === "group" &&
		next.value === "("
	) {
		const [target, following] = next.children;
		return literal(target) !== null && (!following || following.value === ",")
			? literal(target)
			: "";
	}
	if (word === "import") {
		if (next?.value === ".") return null;
		if (literal(next) !== null) return literal(next);
		for (let at = index + 1; at < tokens.length; at++) {
			const token = tokens[at];
			if (token.kind === "text" || token.value === ";") return null;
			if (token.value === "from" && literal(tokens[at + 1]) !== null)
				return literal(tokens[at + 1]);
		}
	}
	if (word === "export" && (next?.value === "{" || next?.value === "*")) {
		const afterClause = index + 2;
		const from =
			tokens[afterClause]?.value === "as" ? afterClause + 2 : afterClause;
		if (tokens[from]?.value === "from") return literal(tokens[from + 1]);
	}
	return null;
}

function targetFolder(file, specifier) {
	if (!specifier.startsWith(".")) return null;
	const target = openSourceFiles(ROOT).resolveImportPath(file, specifier);
	if (target?.startsWith("scripts/build/")) return "scripts/build";
	return sourceRole(target);
}

function property(tokens, index) {
	const next = tokens[index];
	if (
		next?.value === "." ||
		(next?.value === "?." && tokens[index + 1]?.value !== "[")
	) {
		return { name: tokens[index + 1]?.value, end: index + 2 };
	}
	const bracket = next?.value === "?." ? tokens[index + 1] : next;
	if (
		bracket?.kind === "group" &&
		bracket.value === "[" &&
		bracket.children.length === 1
	) {
		return {
			name: literal(bracket.children[0]),
			end: index + (bracket === next ? 1 : 2),
		};
	}
	return { name: null, end: index };
}

function effect(name, member, tokens, after, isConstructor) {
	if (
		STORAGE.has(name) ||
		TIMERS.has(name) ||
		(member && STORAGE_OPERATIONS.has(name))
	)
		return name;
	if (!member && (BROWSER.has(name) || RESOURCE_GLOBALS.has(name))) return name;
	if (member) return null;
	const next = property(tokens, after);
	if (name === "history" && HISTORY_OPERATIONS.has(next.name))
		return "history." + next.name;
	if (next.name && LIVE_MEMBERS.get(name) === next.name)
		return name + "." + next.name;
	const argumentsOfCall = tokens[after];
	if (
		name === "Date" &&
		argumentsOfCall?.kind === "group" &&
		argumentsOfCall.value === "(" &&
		(!isConstructor || !argumentsOfCall.children.length)
	)
		return "Date()";
	return null;
}

function destructuredEffect(tokens, index) {
	const receiver = tokens[index];
	const binding = tokens[index - 2];
	if (
		receiver.kind !== "code" ||
		tokens[index - 1]?.value !== "=" ||
		binding?.value !== "{"
	)
		return null;
	const name = LIVE_MEMBERS.get(receiver.value);
	return name &&
		binding.children?.some(
			(token, at) =>
				(at === 0 || binding.children[at - 1].value === ",") &&
				(token.value === name || literal(token) === name),
		)
		? receiver.value + "." + name
		: null;
}

function isReceiver(token) {
	return (
		token?.kind === "group" ||
		token?.kind === "text" ||
		(token?.kind === "code" &&
			/^[\p{ID_Start}$_]/u.test(token.value) &&
			!["return", "throw", "yield", "case"].includes(token.value))
	);
}

function* crossings(tokens, file, folder, parent) {
	const allowed = IMPORTS[folder];
	for (const [index, token] of tokens.entries()) {
		const previous = tokens[index - 1]?.value;
		const next = tokens[index + 1]?.value;
		const member = previous === "." || previous === "?.";
		if (token.kind === "code" && !member && allowed) {
			const specifier = modulePath(tokens, index);
			if (specifier === "")
				yield [token.line, folder + " cannot use a nonliteral module path"];
			else if (
				specifier !== null &&
				!allowed.has(targetFolder(file, specifier))
			) {
				yield [token.line, folder + " cannot import " + specifier];
			}
		}

		if (folder === "lib" || folder === "components" || folder === "consts") {
			const key =
				parent === "{" && (!previous || previous === ",") && next === ":";
			const after = index + 1;
			let name = token.value,
				isMember = member;
			if (
				token.kind === "group" &&
				name === "[" &&
				token.children.length === 1 &&
				isReceiver(tokens[previous === "?." ? index - 2 : index - 1])
			) {
				name = literal(token.children[0]);
				isMember = true;
			} else if (token.kind !== "code" || key) {
				name = null;
			}
			let found;
			if (GLOBAL_RECEIVERS.has(name) && !isMember) {
				const global = property(tokens, after);
				if (global.name)
					found = effect(
						global.name,
						false,
						tokens,
						global.end,
						previous === "new",
					);
			}
			found ??=
				effect(name, isMember, tokens, after, previous === "new") ??
				destructuredEffect(tokens, index);
			if (found) yield [token.line, folder + " cannot use " + found];
		}

		if (token.children)
			yield* crossings(token.children, file, folder, token.value);
		for (const slot of token.slots ?? [])
			yield* crossings(slot.tokens, file, folder);
	}
}

const domains = [
	join(ROOT, "src/shared"),
	...APPS.map((app) => join(ROOT, "src", app)),
];
const findings = new Set();
let filesRead = 0;
for (const domain of domains) {
	for (const path of walkAppCode(domain, (name) => SCRIPT.test(name))) {
		const file = rel(path);
		filesRead++;
		for (const [line, message] of crossings(
			lexemes(read(path)),
			file,
			sourceRole(file),
		))
			findings.add(`${file}:${line}: ${message}`);
	}
}
report("layers", findings, [
	[
		filesRead,
		"source files",
		"no JavaScript files in the app or shared code folders",
	],
]);
