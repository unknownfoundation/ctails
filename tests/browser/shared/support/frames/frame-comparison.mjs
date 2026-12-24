// Judge each declared frame independently and retain incomplete observations ahead of any differences.
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import {
	framePixelDigest,
	sameFramePixels,
	say,
	where,
} from "../../../../../scripts/shared/testing/pixels.mjs";

export const FRAME_EXITS = Object.freeze({
	equal: 0,
	different: 1,
	incomplete: 2,
	"invalid-input": 3,
});

export const compareFramePairs = async (
	frames,
	{ capture, pathFor, keepDifference, fingerprint = false },
) => {
	const results = [];
	for (const frame of frames) {
		const sides = {};
		let stage = "base";
		try {
			for (stage of ["base", "candidate"]) {
				const path = pathFor(stage, frame);
				sides[stage] = await capture(path, frame);
				if (
					!(
						Buffer.isBuffer(sides[stage]?.png) &&
						sides[stage].png.length &&
						sides[stage].document
					)
				)
					throw Error("missing capture");
			}
			const { base, candidate } = sides;
			const pixelChange = base.png.equals(candidate.png)
				? null
				: where(base.png, candidate.png);
			const changed = Object.keys({
				...base.document,
				...candidate.document,
			}).filter(
				(key) =>
					!isDeepStrictEqual(base.document[key], candidate.document[key]),
			);
			const pictureDiffers = !sameFramePixels(
				base.png,
				candidate.png,
				!changed.length && Array.isArray(base.document.layout),
			);
			const verdict = pictureDiffers || changed.length ? "different" : "equal";
			if (verdict === "different") keepDifference?.(frame, sides);
			const replay = fingerprint
				? {
						pixels: framePixelDigest(base.png),
						document: createHash("sha256")
							.update(JSON.stringify(base.document))
							.digest("hex"),
					}
				: undefined;
			results.push({
				...frame,
				verdict,
				changed,
				replay,
				pixels: (() => {
					if (pictureDiffers) {
						return say(pixelChange);
					}
					if (pixelChange?.pixels) {
						return `edge smoothing: ${say(pixelChange)}`;
					}
					return "same";
				})(),
				observed: { base: base.profile, candidate: candidate.profile },
			});
		} catch (error) {
			results.push({
				...frame,
				verdict: "incomplete",
				reason: `${stage}: ${error.message}`,
			});
		}
	}
	return results;
};

export const frameReceipt = (frames, rows) => {
	const byId = new Map(rows.map((row) => [row.id, row]));
	const expected = new Set(frames.map((frame) => frame.id));
	if (
		!frames.length ||
		expected.size !== frames.length ||
		byId.size !== rows.length ||
		rows.some(
			(row) =>
				!(
					expected.has(row.id) &&
					["equal", "different", "incomplete"].includes(row.verdict)
				),
		)
	)
		throw Error("invalid frame inventory");
	const results = frames.map(
		(frame) =>
			byId.get(frame.id) ?? {
				...frame,
				verdict: "incomplete",
				reason: "no observation",
			},
	);
	const status = (() => {
		if (results.some((row) => row.verdict === "incomplete")) {
			return "incomplete";
		}
		if (results.some((row) => row.verdict === "different")) {
			return "different";
		}
		return "equal";
	})();
	return {
		status,
		exit: FRAME_EXITS[status],
		count: results.length,
		frames: results,
	};
};

export const compareReplays = (frames, first, second) => {
	const sets = [first, second].map((receipt) => {
		const records = receipt?.frames ?? [];
		const checked = frameReceipt(
			frames,
			receipt?.status === "paths-only"
				? records.map((row) => ({ ...row, verdict: "incomplete" }))
				: records,
		);
		return new Map(checked.frames.map((row) => [row.id, row]));
	});
	const rows = frames.map((frame) => {
		const pair = sets.map((set) => set.get(frame.id));
		if (
			pair.some(
				(row) =>
					row?.verdict !== "equal" ||
					!row.replay?.pixels ||
					!row.replay.document ||
					Object.keys(frame).some(
						(key) => !isDeepStrictEqual(frame[key], row[key]),
					),
			)
		) {
			return {
				...frame,
				verdict: "incomplete",
				reason: "missing equal capture fingerprint",
			};
		}
		return {
			...frame,
			verdict: isDeepStrictEqual(pair[0].replay, pair[1].replay)
				? "equal"
				: "different",
			first: pair[0].replay,
			second: pair[1].replay,
		};
	});
	return frameReceipt(frames, rows);
};
