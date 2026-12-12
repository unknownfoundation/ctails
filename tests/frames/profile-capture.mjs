// Pair paths through the existing root resolver and capture under an observed browser profile.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { referenceBuildRoot } from "../lib/build-reference.mjs";
import { settleSunsetFrame } from "./sunset-settle.mjs";

const PNG_WIDTH_OFFSET = 16,
	PNG_HEIGHT_OFFSET = 20;

export function pairFramePaths(
	base,
	candidate,
	baseReview = base,
	candidateReview = candidate,
) {
	return (side, frame) => {
		const site = frame.address.split("/")[0];
		const url = new URL(frame.address, "https://frames.invalid/");
		if (
			url.origin !== "https://frames.invalid" ||
			!url.pathname.startsWith("/" + site + "/") ||
			!url.pathname.endsWith(".html")
		)
			throw Error("invalid frame address " + frame.address);
		const page = url.pathname.slice(1);
		let path;
		if (frame.mode === "ordinary")
			path = pathToFileURL(
				join(side === "base" ? base : candidate, "dist", page),
			).href;
		else
			path = pathToFileURL(
				join(
					side === "base"
						? referenceBuildRoot(baseReview, site)
						: join(candidateReview, "dist"),
					page,
				),
			).href;
		if (!existsSync(fileURLToPath(path))) throw Error("missing page " + path);
		return path + url.search + url.hash;
	};
}

function observeFrame() {
	const probe = document.createElement("div");
	probe.style.cssText =
		"all:initial;position:fixed;left:-10000px;top:0;width:100px;height:100px;overflow:scroll;scrollbar-width:auto";
	document.body.append(probe);
	const gutter = probe.offsetWidth - probe.clientWidth;
	probe.remove();
	return {
		document: {
			title: document.title,
			address: location.search + location.hash,
			text: document.body.innerText,
			height: document.documentElement.scrollHeight,
			width: document.documentElement.scrollWidth,
			focus: document.activeElement?.id ?? "",
			elements: [
				...document.querySelectorAll("h1,h2,h3,button,input,select,dialog"),
			]
				.filter((el) => el.checkVisibility())
				.map((el) => [el.tagName, el.id, el.getAttribute("aria-label")]),
		},
		profile: {
			pointer: matchMedia("(pointer:coarse)").matches
				? "touch"
				: matchMedia("(pointer:fine)").matches
					? "mouse"
					: "none",
			forced: matchMedia("(forced-colors:active)").matches,
			reduced: matchMedia("(prefers-reduced-motion:reduce)").matches,
			theme: matchMedia("(prefers-color-scheme:dark)").matches
				? "dark"
				: "light",
			scheme: getComputedStyle(document.documentElement).colorScheme,
			zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
			gutter,
			fonts: document.fonts.status,
			failedFonts: [...document.fonts]
				.filter((face) => face.status === "error")
				.map((face) => face.family),
			width: screen.width,
			height: screen.height,
		},
	};
}

export async function captureProfile(tab, url, frame) {
	const send = async (method, params) => {
		const answer = await tab.send(method, params);
		if (answer?.code || answer?.message)
			throw Error(method + ": " + JSON.stringify(answer));
	};
	await send("Emulation.setTimezoneOverride", { timezoneId: frame.zone });
	await send("Emulation.setEmulatedMedia", {
		features: [
			{ name: "prefers-color-scheme", value: frame.theme },
			{ name: "forced-colors", value: frame.forced ? "active" : "none" },
			{
				name: "prefers-reduced-motion",
				value: frame.reduced ? "reduce" : "no-preference",
			},
		],
	});
	if (
		!(await tab.load(url, {
			width: frame.width,
			height: frame.height,
			wait: frame.wait,
			touch: frame.pointer === "touch",
		}))
	)
		throw Error("page failed to load");
	const loaded = new URL(await tab.js("location.href"));
	if (loaded.protocol !== "file:" || loaded.pathname !== new URL(url).pathname)
		throw Error("unexpected loaded page for " + url);
	if (
		frame.address.startsWith("cloudsunset/") &&
		!(await tab.js("(" + settleSunsetFrame + ")(2000)"))
	)
		throw Error("Sunset did not settle");
	if (tab.errors().length) throw Error(tab.errors().join(", "));
	const result = await tab.js("(" + observeFrame + ")()");
	if (
		!result?.document?.text ||
		result.profile?.fonts !== "loaded" ||
		result.profile.failedFonts?.length
	)
		throw Error(
			"document or fonts unavailable: " +
				(result?.profile?.failedFonts ?? []).join(", "),
		);
	for (const key of ["pointer", "theme", "forced", "reduced", "zone"]) {
		if (result.profile[key] !== frame[key])
			throw Error(key + " profile mismatch: " + result.profile[key]);
	}
	if (frame.scrollbar === "classic" && result.profile.gutter <= 0)
		throw Error("classic scrollbar has no measurable gutter");
	const png = await tab.frame();
	if (
		png.readUInt32BE(PNG_WIDTH_OFFSET) !== frame.width ||
		png.readUInt32BE(PNG_HEIGHT_OFFSET) !== frame.height
	)
		throw Error("screenshot viewport differs from request");
	return { ...result, png };
}
