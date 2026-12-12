// Bundled scripts use registered address parameters through their named constants and read each registered parameter.
// The params check: the parameters of a site's address are its pages.json's (each page's "params", the one registry
// of them), set into its script as PARAM by scripts/build/js.mjs. In the parts of a site's script (its pages/config.mjs,
// the family's among them) a parameter is read, and an address built, by PARAM.<name>, never by a name the part writes
// itself; every
// PARAM.<name> a part reads is registered; every parameter registered is read by a part. The family's sound reads
// its own parameter (SOUND_PARAM, `sound`), which every site registers. Its unit is a registered parameter, with the
// script parts counted beside; a run that reads none of either ends red, and so does a sound part that does not
// names its parameter.
//
//   node scripts/check/params.mjs [<site>] [--root=<folder>]
import { readPageSettings } from "../build/places.mjs";
import { join } from "node:path";
import { pathExists, ROOT, APPS, read, report } from "./lib.mjs";
import {
	parseScript,
	scriptNodes,
	readString,
	readMemberName,
} from "./script/program.mjs";
import { browserScriptSourcePaths } from "../build/browser-bundle.mjs";

const SOUND = "src/shared/sound/sound-preference.mjs";
const PARAM_NAME = /^[A-Za-z]+$/;
const ADDRESS_PARAM = /[?&]([a-z]+)=/;
const ADDRESS_OBJECTS = new Set(["params", "address", "p"]);
const READ_METHODS = new Set(["get", "has"]);
const findings = [];
let parametersRead = 0;
let partsRead = 0;

function readSoundParam() {
	const path = join(ROOT, SOUND);
	if (!pathExists(path)) return undefined;
	for (const { node } of scriptNodes(parseScript(read(path), SOUND))) {
		if (node.type !== "VariableDeclarator" || node.id.name !== "SOUND_PARAM")
			continue;
		const name = readString(node.init);
		if (name && PARAM_NAME.test(name)) return name;
	}
	return undefined;
}

function checkPart(part, registered, site, reads) {
	const program = parseScript(read(join(ROOT, part)), part);
	for (const { node } of scriptNodes(program)) {
		if (
			node.type === "CallExpression" &&
			ADDRESS_OBJECTS.has(node.callee.object?.name) &&
			READ_METHODS.has(readMemberName(node.callee))
		) {
			const name = readString(node.arguments[0]);
			if (name && PARAM_NAME.test(name))
				findings.push(
					`${part}: reads the parameter "${name}" by a name it writes; read PARAM.${name}`,
				);
		}
		const literal = readString(node);
		const written =
			literal &&
			!/^https?:\/\//.test(literal) &&
			ADDRESS_PARAM.exec(literal)?.[1];
		if (written)
			findings.push(
				`${part}: builds an address with the parameter "${written}" written in; use PARAM.${written}`,
			);
		if (node.type !== "MemberExpression" || node.object.name !== "PARAM")
			continue;
		const name = readMemberName(node);
		if (!name || !PARAM_NAME.test(name)) continue;
		reads.add(name);
		if (!registered.has(name))
			findings.push(
				`${part}: reads PARAM.${name}, which src/${site}/pages.json does not register`,
			);
	}
}

const soundParam = readSoundParam();
if (!soundParam)
	findings.push(
		`${SOUND}: holds no SOUND_PARAM, the name of the parameter the family's sound reads`,
	);
for (const a of APPS) {
	const pagesPath = join(ROOT, "src", a, "pages.json"),
		build = join(ROOT, "src", a, "pages/config.mjs");
	if (!pathExists(pagesPath)) continue;
	const registered = new Set(
		Object.values(JSON.parse(read(pagesPath)).pages).flatMap((p) =>
			Object.keys(p.params || {}),
		),
	);
	const scripts = pathExists(build)
		? readPageSettings(build, ROOT).scripts
		: null;
	const parts = scripts ? (browserScriptSourcePaths(ROOT, scripts) ?? []) : [];
	parametersRead += registered.size;
	partsRead += parts.length;
	const read_ = new Set();
	for (const part of parts) checkPart(part, registered, a, read_);
	if (soundParam && !registered.has(soundParam))
		findings.push(
			`src/${a}/pages.json: registers no "${soundParam}", which the family's sound reads`,
		);
	if (soundParam) read_.add(soundParam);
	for (const name of registered)
		if (!read_.has(name))
			findings.push(
				`src/${a}/pages.json: registers "${name}", which no part of its script reads`,
			);
}
report("params", findings, [
	[
		parametersRead,
		"registered parameters",
		"no pages.json registers a parameter",
	],
	[partsRead, "script parts", "no pages/config.mjs lists a script part"],
]);
