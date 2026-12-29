// Pair paths through the existing root resolver and capture under an observed browser profile.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { referenceBuildRoot } from "../../../../../scripts/shared/build-comparison/build-reference.mjs";
import { settleSunsetFrame } from "./sunset-arrival-settle.mjs";
import { readFrameLayout } from "./read-frame-layout.mjs";
import {
	BALLOON_SETTLE_LIMIT,
	balloonArrivalExpression,
	balloonFrameSignal,
	holdBalloonSignal,
} from "./balloon-arrival-settle.mjs";
import { readFrameBuildMode } from "./frame-build-mode.mjs";
import { loadFramePage } from "../browser-session.mjs";
import {
	forestNoticeFrameAddress,
	waitForForestNoticeFrame,
} from "./forest-notice-settle.mjs";

const PNG_WIDTH_OFFSET = 16,
	PNG_HEIGHT_OFFSET = 20;

const assertBuildPairMode = (base, candidate, expected) => {
	const baseMode = readFrameBuildMode(join(base, "dist"));
	const candidateMode = readFrameBuildMode(join(candidate, "dist"));
	if (baseMode !== expected || candidateMode !== expected)
		throw Error(
			`Expected ${expected} frame builds, received ${base} (${baseMode}) and ${candidate} (${candidateMode})`,
		);
};

export const pairFramePaths = ({
	base,
	candidate,
	baseReview = base,
	candidateReview = candidate,
}) => {
	const checkedModes = new Set();
	return (side, frame) => {
		if (!checkedModes.has(frame.mode)) {
			if (frame.mode === "ordinary")
				assertBuildPairMode(base, candidate, "plain");
			else assertBuildPairMode(baseReview, candidateReview, "review");
			checkedModes.add(frame.mode);
		}
		const site = frame.address.split("/")[0];
		const url = new URL(frame.address, "https://frames.invalid/");
		if (
			url.origin !== "https://frames.invalid" ||
			!url.pathname.startsWith(`/${site}/`) ||
			!url.pathname.endsWith(".html")
		)
			throw Error(`invalid frame address ${frame.address}`);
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
		if (!existsSync(fileURLToPath(path))) throw Error(`missing page ${path}`);
		return path + url.search + url.hash;
	};
};

const observeFrame = () => {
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
			pointer: (() => {
				if (matchMedia("(pointer:coarse)").matches) {
					return "touch";
				}
				if (matchMedia("(pointer:fine)").matches) {
					return "mouse";
				}
				return "none";
			})(),
			forced: matchMedia("(forced-colors:active)").matches,
			reduced: matchMedia("(prefers-reduced-motion:reduce)").matches,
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
};

const assertObservedProfile = (result, frame) => {
	if (
		!result?.document?.text ||
		result.profile?.fonts !== "loaded" ||
		result.profile.failedFonts?.length
	)
		throw Error(
			"document or fonts unavailable: " +
				(result?.profile?.failedFonts ?? []).join(", "),
		);
	for (const key of ["pointer", "forced", "reduced", "zone"]) {
		if (result.profile[key] !== frame[key])
			throw Error(`${key} profile mismatch: ${result.profile[key]}`);
	}
	if (frame.scrollbar === "classic" && result.profile.gutter <= 0)
		throw Error("classic scrollbar has no measurable gutter");
};

const sendProfileCommand = async (tab, method, params) => {
	const answer = await tab.send(method, params);
	if (answer?.code || answer?.message)
		throw Error(`${method}: ${JSON.stringify(answer)}`);
};

const settleProfileArrival = async ({
	tab,
	target,
	frame,
	forestNotice,
	signal,
}) => {
	if (
		frame.address.startsWith("cloudsunset/") &&
		!(await tab.js(`(${settleSunsetFrame})(2000)`))
	)
		throw Error("Sunset did not settle");
	if (
		frame.address.startsWith("cloudballoon/") &&
		!target.searchParams.has("question-number") &&
		!(await tab.js(
			balloonArrivalExpression(
				BALLOON_SETTLE_LIMIT,
				target.searchParams.get("script"),
				frame.mode,
			),
		))
	)
		throw Error("Balloon entrance and sun did not settle");
	if (forestNotice && !(await waitForForestNoticeFrame(tab)))
		throw Error("Forest replacement table did not settle");
	if (signal) await holdBalloonSignal(tab, target, signal);
};

export const captureProfile = async (tab, url, frame) => {
	await sendProfileCommand(tab, "Emulation.setTimezoneOverride", {
		timezoneId: frame.zone,
	});
	await sendProfileCommand(tab, "Emulation.setEmulatedMedia", {
		features: [
			{ name: "forced-colors", value: frame.forced ? "active" : "none" },
			{
				name: "prefers-reduced-motion",
				value: frame.reduced ? "reduce" : "no-preference",
			},
		],
	});
	const target = new URL(url);
	const forestNotice =
		frame.mode === "review" && forestNoticeFrameAddress(target);
	const signal = frame.reduced
		? null
		: balloonFrameSignal(frame.address.split("/")[0], target, frame.mode);
	if (
		!(await loadFramePage({
			page: tab,
			url: target.href,
			options: {
				width: frame.width,
				height: frame.height,
				wait: frame.wait,
				touch: frame.pointer === "touch",
			},
			pinClock: forestNotice || Boolean(signal),
		}))
	)
		throw Error("page failed to load");
	const loaded = new URL(await tab.js("location.href"));
	if (loaded.protocol !== "file:" || loaded.pathname !== new URL(url).pathname)
		throw Error(`unexpected loaded page for ${url}`);
	await settleProfileArrival({
		tab,
		target,
		frame,
		forestNotice,
		signal,
	});
	if (tab.errors().length) throw Error(tab.errors().join(", "));
	const result = await tab.js(`(${observeFrame})()`);
	assertObservedProfile(result, frame);
	const png = await tab.captureFrame();
	if (
		png.readUInt32BE(PNG_WIDTH_OFFSET) !== frame.width ||
		png.readUInt32BE(PNG_HEIGHT_OFFSET) !== frame.height
	)
		throw Error("screenshot viewport differs from request");
	const layout = await tab.js(`(${readFrameLayout})()`);
	if (!Array.isArray(layout)) throw Error("frame layout unavailable");
	return { ...result, document: { ...result.document, layout }, png };
};
