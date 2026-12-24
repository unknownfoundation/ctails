// Script tags deliver parts from a file or a host. Comparing each registered
// payload with the build's checksum exposes mismatched deliveries before use.
// A script that neither loads nor fails would keep its part loading for ever and leave no retry.

import { PART_STATE } from "../consts/part-state.mjs";
import { FAMILY_GLOBAL_NAME } from "../consts/family-global.mjs";

const PART_LOAD_LIMIT_MS = 30_000;

const HEXADECIMAL_RADIX = 16;

const HEXADECIMAL_BYTE_WIDTH = 2;

// a part's script and the list's script hand their content over by calling the global, before their tag's load fires
const partsRegistered = new Map();

let partsDeclared = null;

let partLoader = null;

const calculatePartChecksum = async (content) => {
	const bytes = new TextEncoder().encode(JSON.stringify(content));
	const digest = await crypto.subtle.digest("SHA-256", bytes);

	return Array.from(new Uint8Array(digest), (byte) =>
		byte.toString(HEXADECIMAL_RADIX).padStart(HEXADECIMAL_BYTE_WIDTH, "0"),
	).join("");
};

const loadAndVerifyPart = async (
	entry,
	{
		loadList,
		loadScript,
		applyPartFailure,
		applyPartResult,
		applyPartChange,
		applyFailedPart,
	},
) => {
	const { name } = entry;
	const list = await loadList();

	if (list.reason) return applyPartFailure(entry, `${name}: ${list.reason}`);

	const item = list.items.find((candidate) => candidate.name === name);

	if (!item)
		return applyPartFailure(entry, `${name}: not in the list of parts`);
	if (typeof item.file !== "string" || typeof item.checksum !== "string")
		return applyPartFailure(
			entry,
			`${name}: its entry in the list has no file or no checksum`,
		);
	partsRegistered.delete(name);

	const reason = await loadScript(item.file);

	if (reason) return applyPartFailure(entry, `${name}: ${reason}`);
	if (!partsRegistered.has(name))
		return applyPartFailure(
			entry,
			`${name}: its script registered nothing under that name`,
		);

	const content = partsRegistered.get(name);

	partsRegistered.delete(name);

	return applyPartResult(async () => {
		let checksum;

		try {
			checksum = await calculatePartChecksum(content);
		} catch (error) {
			return applyFailedPart(entry, `${name}: ${error.message}`);
		}
		if (checksum !== item.checksum)
			return applyFailedPart(
				entry,
				`${name}: its checksum ${checksum} is not the list's ${item.checksum}`,
			);

		return applyPartChange(entry, {
			state: PART_STATE.ready,
			reason: null,
			content,
		});
	});
};

const buildPartLoader = ({ base, index, document }) => {
	const entries = new Map();
	const listeners = new Set();
	let listLoad = null;
	let lastPublication = Promise.resolve();

	const readPartState = (name) => {
		const entry = entries.get(name);

		return entry
			? { state: entry.state, reason: entry.reason }
			: { state: PART_STATE.idle, reason: null };
	};
	const writePartAnnouncement = (name) => {
		for (const listener of listeners)
			listener({ name, ...readPartState(name) });
	};
	const bindPartStateListener = (listener) => {
		listeners.add(listener);

		return () => listeners.delete(listener);
	};

	const loadScript = (address) =>
		new Promise((resolve) => {
			const tag = document.createElement("script");

			tag.src = address;
			tag.async = true;

			const onScriptEnd = (reason) => {
				clearTimeout(limitTimer);
				tag.remove();
				resolve(reason);
			};
			const limitTimer = setTimeout(
				() => onScriptEnd(`${address} did not load in time`),
				PART_LOAD_LIMIT_MS,
			);

			tag.onload = () => onScriptEnd(null);
			tag.onerror = () => onScriptEnd(`${address} did not load`);
			document.head.appendChild(tag);
		});

	// the list is loaded once and shared by every part waiting for it; a failed one is asked for again by the next load
	const loadList = () => {
		if (listLoad) return listLoad;
		listLoad = (async () => {
			partsDeclared = null;

			const reason = await loadScript(index);
			const declared = partsDeclared;

			partsDeclared = null;

			const failure =
				reason ||
				(Array.isArray(declared) ? null : `${index} declared no list`);

			if (failure) listLoad = null;

			return failure ? { reason: failure } : { items: declared };
		})();

		return listLoad;
	};

	const applyPartChange = (entry, change) => {
		Object.assign(entry, change);
		writePartAnnouncement(entry.name);

		return entry.state === PART_STATE.ready
			? { state: PART_STATE.ready, name: entry.name, content: entry.content }
			: { state: PART_STATE.failed, name: entry.name, reason: entry.reason };
	};
	const applyFailedPart = (entry, reason) =>
		applyPartChange(entry, { state: PART_STATE.failed, reason, content: null });

	const applyPartResult = (publish) => {
		// An asynchronous digest must not let a later response publish first.
		const result = lastPublication.then(publish);

		// A failed publication must leave the next part free to publish.
		lastPublication = result.catch(() => undefined);

		return result;
	};
	const applyPartFailure = (entry, reason) =>
		applyPartResult(() => applyFailedPart(entry, reason));

	const startPartLoad = (name) => {
		const entry = {
			name,
			state: PART_STATE.loading,
			reason: null,
			content: null,
			promise: null,
		};

		entries.set(name, entry);
		writePartAnnouncement(name);
		entry.promise = loadAndVerifyPart(entry, {
			loadList,
			loadScript: (file) => loadScript(base + file),
			applyPartFailure,
			applyPartResult,
			applyPartChange,
			applyFailedPart,
		}).catch((error) => applyFailedPart(entry, `${name}: ${error.message}`));

		return entry.promise;
	};
	const load = (name) =>
		entries.has(name) ? entries.get(name).promise : startPartLoad(name);
	const loadRetriedPart = (name) =>
		entries.has(name) && entries.get(name).state !== PART_STATE.failed
			? entries.get(name).promise
			: startPartLoad(name);

	// a consumer that refused a ready part's content clears it, so that its next retry fetches the part again
	const clearPart = (name) => {
		entries.delete(name);
		writePartAnnouncement(name);
	};

	return {
		base,
		index,
		load,
		retry: loadRetriedPart,
		clear: clearPart,
		stateOf: readPartState,
		subscribe: bindPartStateListener,
	};
};

const writeRegisteredPart = (name, content) => {
	if (typeof name !== "string" || content === undefined)
		throw new Error(
			`${FAMILY_GLOBAL_NAME}.parts.register: a name and a content are needed`,
		);
	partsRegistered.set(name, content);
};

const writePartList = (items) => {
	partsDeclared = items;
};

export const writePartsLoader = () => {
	window[FAMILY_GLOBAL_NAME] ??= {};
	window[FAMILY_GLOBAL_NAME].parts = {
		register: writeRegisteredPart,
		declare: writePartList,
		start: ({
			index,
			base = typeof index === "string"
				? index.slice(0, index.lastIndexOf("/") + 1)
				: undefined,
		}) => {
			if (typeof index !== "string" || !index)
				throw new Error(
					`${FAMILY_GLOBAL_NAME}.parts.start: a parts index address is required`,
				);
			if (typeof base !== "string" || (base !== "" && !base.endsWith("/")))
				throw new Error(
					`${FAMILY_GLOBAL_NAME}.parts.start: base is the parts folder, ending in "/"`,
				);
			if (partLoader && partLoader.base !== base)
				throw new Error(
					`${FAMILY_GLOBAL_NAME}.parts.start: started at ${partLoader.base}, not ${base}`,
				);
			if (partLoader && partLoader.index !== index)
				throw new Error(
					`${FAMILY_GLOBAL_NAME}.parts.start: started with ${partLoader.index}, not ${index}`,
				);
			partLoader = partLoader || buildPartLoader({ base, index, document });

			return partLoader;
		},
	};
};
