// Retain the shortest context that distinguishes otherwise identical file names.
import { resolveSourcePageAddress } from "./source-addresses.mjs";

const parseWebSourceAddress = (linkAddress) => {
	if (!URL.canParse(linkAddress)) return null;

	const url = new URL(resolveSourcePageAddress(linkAddress));

	return url.protocol === "http:" || url.protocol === "https:" ? url : null;
};

const listPathSegments = (pathname) => {
	return pathname.slice(1).match(/[^/]+\/?/g) ?? [""];
};

export const buildSourceAddressLabel = (
	linkAddress,
	peerAddresses = [],
	isFullAddress = false,
) => {
	if (isFullAddress) return resolveSourcePageAddress(linkAddress);

	const url = parseWebSourceAddress(linkAddress);

	if (!url) return null;

	const { host, pathname, search } = url;
	const segments = listPathSegments(pathname);
	const tail = segments.at(-1);
	const peers = peerAddresses
		.map(parseWebSourceAddress)
		.filter(
			(peer) =>
				peer &&
				peer.href !== url.href &&
				peer.host === host &&
				listPathSegments(peer.pathname).at(-1) === tail,
		);

	if (!peers.length) return `${host}/${segments.length > 1 ? "…/" : ""}${tail}`;

	const distinctPaths = peers
		.filter((peer) => peer.pathname !== pathname)
		.map((peer) => listPathSegments(peer.pathname));
	const candidates = [pathname.slice(1)];

	for (let length = 1; length < segments.length; length++) {
		const prefix = segments.slice(0, length).join("");
		const suffix = segments.slice(-length).join("");
		if (
			length < segments.length - 1 &&
			distinctPaths.every((path) => path.slice(0, length).join("") !== prefix)
		) {
			candidates.push(`${prefix}…/${tail}`);
		}
		if (distinctPaths.every((path) => path.slice(-length).join("") !== suffix))
			candidates.push(`…/${suffix}`);
	}

	const shortest = candidates.reduce((best, candidate) =>
		candidate.length < best.length ? candidate : best,
	);
	const query = peers.some((peer) => peer.pathname === pathname) ? search : "";

	return `${host}/${shortest}${query}`;
};
