// Published pages and scripts keep review queries out. Cloud Sunset accepts its public date query.
//   node scripts/check/review-addresses.mjs [<site>] [--root=<folder>]
// Matches registered query keys in local links and direct query reads in executable scripts and event handlers.
// Relative links, in-tree file URLs and HTTP links sharing the declared canonical or base origin are local.
// Query checks parse executable JavaScript; direct property reads are supported independently of local binding names.
// Indirect query aliases and addresses assembled at runtime are outside the static scan.
// Build: published
// Products: cloudsoup, cloudballoon, cloudforest, cloudsunset
import { statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { ALL_PRODUCTS } from "../build/places.mjs";
import { readRegisteredQueries } from "../build/registered-queries.mjs";
import { parse, walk as elements } from "./html.mjs";
import {
	pathExists,
	only as site,
	read,
	report,
	ROOT as root,
	walk,
} from "./lib.mjs";
import { hasReviewQueryReader } from "./review-addresses/query-readers.mjs";

const SCRIPT_TYPE = /^(?:module|(?:text|application)\/(?:java|ecma)script)$/i;

function localDestination(destination, { base, build, origin }) {
	const rootRelative =
		base.protocol === "file:" && /^\/(?!\/)/.test(destination);
	const address = rootRelative
		? new URL(destination.slice(1), pathToFileURL(build + sep))
		: new URL(destination, base);
	if (address.protocol === "file:") {
		const path = relative(build, fileURLToPath(address));
		return path !== ".." && !path.startsWith(".." + sep) ? address : null;
	}
	return origin && address.origin === origin ? address : null;
}

function inspectReader(source, where, publicDate, findings) {
	try {
		return hasReviewQueryReader(source, { publicDate });
	} catch (error) {
		findings.push(where + ": " + error.message);
		return false;
	}
}

function inspectPage(file, { build, reviewParams, publicDate }) {
	const findings = [];
	const nodes = [...elements(parse(read(file)))].filter(
		(node) => node.type === "element",
	);
	const canonical = nodes.find(
		(node) => node.name === "link" && node.attributes.rel === "canonical",
	)?.attributes.href;
	const baseHref = nodes.find(
		(node) => node.name === "base" && node.attributes.href,
	)?.attributes.href;
	const page = canonical
		? new URL(canonical, pathToFileURL(file))
		: pathToFileURL(file);
	const base = new URL(baseHref ?? page, page);
	const origin = /^https?:$/.test(base.protocol) ? base.origin : null;
	for (const { name, attributes, children, line } of nodes) {
		const where = file + ":" + line;
		for (const key of ["href", "action", "formaction"]) {
			if (!attributes[key]) continue;
			const address = localDestination(attributes[key], {
				base,
				build,
				origin,
			});
			for (const param of new Set(address?.searchParams.keys())) {
				if (reviewParams.has(param))
					findings.push(where + ": review link uses " + param);
			}
		}
		if (
			name === "script" &&
			!Object.hasOwn(attributes, "src") &&
			(!attributes.type?.trim() || SCRIPT_TYPE.test(attributes.type.trim())) &&
			children.some((node) =>
				inspectReader(node.text, where, publicDate, findings),
			)
		) {
			findings.push(where + ": reads a review query");
		}
		for (const [attribute, value] of Object.entries(attributes)) {
			if (
				/^on[a-z]/.test(attribute) &&
				inspectReader(value, where, publicDate, findings)
			) {
				findings.push(where + ": reads a review query");
			}
		}
	}
	return findings;
}

let pages = 0;
let scripts = 0;
const findings = [];
const assembled = join(root, "dist");
const products = site ? [site] : ALL_PRODUCTS;
const inspectedScripts = new Set();
const reviewParams = new Set();
const scopes = [];
const registeredProducts = new Map();
// Review keys belong to the publication, including links between products.
for (const product of ALL_PRODUCTS) {
	const file = join(root, "src", product, "pages.json");
	if (!products.includes(product) && !pathExists(file)) continue;
	try {
		const registered = readRegisteredQueries(file, read);
		registeredProducts.set(product, registered);
		for (const param of [...registered.pageParams, ...registered.stateParams]) {
			if (product !== "cloudsunset" || param !== "at") reviewParams.add(param);
		}
	} catch (error) {
		findings.push(error.message);
	}
}
for (const product of products) {
	const _app = join(root, "src", product);
	const build = assembled;
	const folder = join(build, product);
	if (!pathExists(folder)) {
		findings.push(folder + ": missing published product");
		continue;
	}
	try {
		const registered = registeredProducts.get(product);
		if (!registered) continue;
		for (const page of new Set([
			product + "/index.html",
			...registered.pages,
		])) {
			const file = join(build, page);
			if (!statSync(file, { throwIfNoEntry: false })?.isFile())
				findings.push(file + ": missing published page");
		}
		scopes.push({ build, folder, product });
	} catch (error) {
		findings.push(error.message);
	}
}
for (const { build, folder, product } of scopes) {
	const publicDate = product === "cloudsunset";
	for (const file of walk(folder, (name) => name.endsWith(".html"))) {
		pages++;
		findings.push(...inspectPage(file, { build, reviewParams, publicDate }));
	}
	const scriptFolders = [folder, join(build, "shared")];
	for (const directory of scriptFolders) {
		for (const file of walk(directory, (name) => /\.(?:m?js)$/.test(name))) {
			if (inspectedScripts.has(file)) continue;
			inspectedScripts.add(file);
			scripts++;
			if (
				inspectReader(
					read(file),
					file,
					publicDate && file.startsWith(folder + sep),
					findings,
				)
			) {
				findings.push(file + ": reads a review query");
			}
		}
	}
}
report("review-addresses", findings, [
	[pages, "published pages"],
	[scripts, "scripts"],
]);
