// A repository's first publish has no earlier manifest to compare.
const VERSION =
	/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

const NUMERIC_IDENTIFIER = /^\d+$/;

const LEADING_ZERO = /^0\d+$/;

const readVersion = (text) => {
	if (typeof text !== "string") return;
	const [, major, minor, patch, suffix] = VERSION.exec(text) ?? [];
	if (major === undefined) return;
	const prerelease = suffix?.split(".");
	if (prerelease?.some((part) => LEADING_ZERO.test(part))) return;
	return { core: [major, minor, patch].map(BigInt), prerelease };
};

const compareIdentifiers = (left, right) => {
	const numericLeft = NUMERIC_IDENTIFIER.test(left);
	const numericRight = NUMERIC_IDENTIFIER.test(right);
	if (numericLeft && numericRight)
		return (
			Number(BigInt(left) > BigInt(right)) -
			Number(BigInt(left) < BigInt(right))
		);
	if (numericLeft !== numericRight) return numericLeft ? -1 : 1;
	return Number(left > right) - Number(left < right);
};

const comparePrerelease = (left, right) => {
	if (!(left && right)) return Number(!left) - Number(!right);
	for (const [index, identifier] of left.entries()) {
		if (right[index] === undefined) return 1;
		const relation = compareIdentifiers(identifier, right[index]);
		if (relation) return relation;
	}
	return left.length - right.length;
};

export const isVersionRaised = (currentVersion, previousManifest) => {
	const current = readVersion(currentVersion);
	if (!current) return false;
	if (previousManifest === null) return true;
	const previous = readVersion(JSON.parse(previousManifest).version);
	if (!previous) return false;
	for (const [index, part] of current.core.entries())
		if (part !== previous.core[index]) return part > previous.core[index];
	return comparePrerelease(current.prerelease, previous.prerelease) > 0;
};
