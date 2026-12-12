// A shared byte limit keeps the review portable even when several runners contribute original PNGs and masks.
import {
	existsSync,
	mkdirSync,
	readFileSync,
	rmdirSync,
	rmSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { reviewOutputPath, writeOutput } from "../../scripts/look/page.mjs";
import { reviewPixels } from "./pixels.mjs";

const BYTE_LIMIT = 256 * 1024 * 1024;
const LOCK_RETRY_MS = 20;
const LOCK_TIMEOUT_MS = 30000;
const lockWait = new Int32Array(
	new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT),
);
const RUNNERS = ["frames", "presses", "motion"];
const hash = /^[a-f0-9]{64}$/;
const natural = (n) => Number.isSafeInteger(n) && n >= 0;
const dimensions = (s) =>
	Array.isArray(s) && s.length === 2 && s.every((n) => natural(n) && n > 0);
// Reserve room to report further omissions even when the last complete pair exactly filled the budget.
const requiredBytes = (index) =>
	index.bytes +
	Buffer.byteLength(
		JSON.stringify({ ...index, omitted: Number.MAX_SAFE_INTEGER }) + "\n",
	);

function file(dir, name) {
	const path = reviewOutputPath(join(dir, name));
	if (path !== join(dir, name))
		throw new Error("expected a review file in the run folder: " + name);
	return path;
}

function validMeasure(pair, stem) {
	const { pixels, box, signature, highlight, sizeA, sizeB } = pair;
	if (pixels === null)
		return box === null && highlight === null && signature === null;
	if (
		!natural(pixels) ||
		!hash.test(signature) ||
		highlight !== stem + "-diff.png" ||
		!dimensions(sizeA) ||
		!dimensions(sizeB) ||
		sizeA[0] !== sizeB[0] ||
		sizeA[1] !== sizeB[1]
	)
		return false;
	if (!pixels) return box === null;
	return (
		box &&
		[box.x0, box.y0, box.x1, box.y1].every(natural) &&
		box.x0 <= box.x1 &&
		box.y0 <= box.y1 &&
		box.x1 < sizeA[0] &&
		box.y1 < sizeA[1] &&
		pixels <= (box.x1 - box.x0 + 1) * (box.y1 - box.y0 + 1)
	);
}

export function readIndex(dir) {
	const index = JSON.parse(readFileSync(file(dir, "index.json"), "utf8"));
	if (
		index?.version !== 1 ||
		typeof index.run !== "string" ||
		!natural(index.bytes) ||
		!natural(index.omitted) ||
		!natural(index.limit) ||
		index.bytes > index.limit ||
		!Array.isArray(index.pairs)
	)
		throw new Error("invalid review index");
	for (const [i, p] of index.pairs.entries()) {
		const stem = "pair-" + (i + 1);
		const hasSide = (name, side, size) =>
			name === null
				? size === null
				: name === stem + "-" + side + ".png" && dimensions(size);
		if (
			!p ||
			p.id !== stem ||
			!RUNNERS.includes(p.runner) ||
			![p.site, p.state, p.step, p.kind, p.detail].every(
				(v) => typeof v === "string",
			) ||
			!natural(p.width) ||
			!hasSide(p.a, "A", p.sizeA) ||
			!hasSide(p.b, "B", p.sizeB) ||
			!(p.a || p.b) ||
			!validMeasure(p, stem)
		) {
			throw new Error("invalid review pair " + (i + 1));
		}
	}
	return index;
}

export function reviewIndex(output, runner, byteLimit) {
	if (!output) return null;
	const dir = reviewOutputPath(resolve(output));
	mkdirSync(dir, { recursive: true });
	const path = file(dir, "index.json"),
		lock = join(dir, ".review-lock");
	let warned = false;

	function update(change) {
		// Shards share one pair sequence and byte budget. Only the lock owner can release it.
		const deadline = performance.now() + LOCK_TIMEOUT_MS;
		for (;;) {
			try {
				mkdirSync(lock);
				break;
			} catch (error) {
				if (error.code !== "EEXIST") throw error;
				if (performance.now() >= deadline)
					throw new Error("timed out waiting for " + lock, { cause: error });
				Atomics.wait(lockWait, 0, 0, LOCK_RETRY_MS);
			}
		}
		const written = [];
		try {
			const exists = existsSync(path);
			const index = exists
				? readIndex(dir)
				: {
						version: 1,
						run: randomUUID(),
						limit: Number(byteLimit ?? BYTE_LIMIT),
						bytes: 0,
						omitted: 0,
						pairs: [],
					};
			if (
				!natural(index.limit) ||
				(byteLimit !== undefined && Number(byteLimit) !== index.limit)
			) {
				throw new Error(
					"expected one non-negative --max-bytes value for the run folder",
				);
			}
			if (!exists && requiredBytes(index) > index.limit)
				throw new Error(
					`review: ${index.limit}-byte limit too small for the index (${requiredBytes(index)} bytes needed)`,
				);
			if (change(index, written) || !exists)
				writeOutput(path, JSON.stringify(index) + "\n");
		} catch (error) {
			for (const target of written) rmSync(target);
			throw error;
		} finally {
			// The lock directory is empty and belongs to this update.
			rmdirSync(lock);
		}
	}

	function keep(meta, a, b) {
		if (!a && !b) return;
		const { mask, ...measure } = reviewPixels(a ?? null, b ?? null);
		const bytes = (a?.length ?? 0) + (b?.length ?? 0) + (mask?.length ?? 0);
		update((index, written) => {
			const stem = "pair-" + (index.pairs.length + 1);
			const pair = {
				id: stem,
				runner,
				kind: "difference",
				detail: "",
				...meta,
				...measure,
				a: a ? stem + "-A.png" : null,
				b: b ? stem + "-B.png" : null,
				highlight: mask ? stem + "-diff.png" : null,
			};
			index.pairs.push(pair);
			index.bytes += bytes;
			if (requiredBytes(index) > index.limit) {
				index.pairs.pop();
				index.bytes -= bytes;
				index.omitted++;
				if (!warned)
					console.warn(
						`review: ${index.limit}-byte limit exceeded at ${meta.state}, ${meta.step}; omitted pairs counted in index.json`,
					);
				warned = true;
				return true;
			}
			for (const [name, data] of [
				[pair.a, a],
				[pair.b, b],
				[pair.highlight, mask],
			]) {
				if (!data) continue;
				const target = file(dir, name);
				if (existsSync(target))
					throw new Error("review image already exists: " + target);
				writeOutput(target, data);
				written.push(target);
			}
			return true;
		});
	}

	update(() => false);
	return { keep };
}

export function recordFrames(writer, meta, a, b) {
	if (!writer) return;
	for (let i = 0; i < Math.max(a.length, b.length); i++) {
		if (a[i] && b[i] && a[i].equals(b[i])) continue;
		writer.keep({ ...meta, step: "frame " + (i + 1) }, a[i], b[i]);
	}
}
