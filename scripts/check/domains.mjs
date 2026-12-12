// App files respect site boundaries and each built page loads resources from its product or the shared directory.
// The domains check (each site is its own domain): an app's file that reaches another app (a path
// or an import into src/<other>/, or ../<other>/), and a built page that loads a file outside its product or shared directory (a link to
// another site's page is an address, not a file, and is counted by the addresses' config, not here). Its units are a
// file of an app and a built page; a run that reads none of either ends red.
//
//   node scripts/check/domains.mjs [<site>] [--root=<folder>]
import { join, dirname, resolve, sep } from "node:path";
import { CROSS_PRODUCT_OUTPUT } from "../build/places.mjs";
import {
	ROOT,
	APPS,
	ALL_APPS as ALL,
	rel,
	read,
	walk,
	report,
} from "./lib.mjs";

const findings = [];
let filesRead = 0;
let pagesRead = 0;

for (const a of APPS) {
	const folders = ["src", "data"].map((root) => join(ROOT, root, a));
	const others = ALL.filter((o) => o !== a);
	for (const f of folders.flatMap((folder) =>
		walk(folder, (n) => /\.(m?js|py|json|html|css)$/.test(n)),
	)) {
		filesRead++;
		read(f)
			.split("\n")
			.forEach((l, i) => {
				// A template interpolation stands for a path segment. A relative address may reach a page, never a source or asset.
				const paths = l.replace(/\$\{[^{}]*\}/g, "segment");
				for (const o of others)
					if (
						new RegExp(
							`((?:src/(?:apps/)?|data/)${o}/|['"\x60/(]\\.\\./(\\.\\./)*${o}/(?!index\\.html|[\\w/-]*\\.html))`,
						).test(paths)
					)
						findings.push(`${rel(f)}:${i + 1}: reaches ${o}`);
			});
	}
	const DIST = join(ROOT, "dist");
	const allowed = [join(DIST, a), join(DIST, CROSS_PRODUCT_OUTPUT)];
	for (const page of walk(allowed[0], (n) => n.endsWith(".html"))) {
		pagesRead++;
		for (const m of read(page).matchAll(/\s(?:href|src)="([^"#?]+)/g)) {
			const u = m[1];
			if (/^[a-z]+:/i.test(u) || u.endsWith(".html")) continue;
			const to = resolve(dirname(page), u);
			if (!allowed.some((folder) => to.startsWith(folder + sep)))
				findings.push(
					`${rel(page)}: loads ${u}, outside its product and shared resources`,
				);
		}
	}
}
report("domains", findings, [
	[filesRead, "files", "no app holds a source file"],
	[pagesRead, "built pages", "no page under dist/ (build the site)"],
]);
