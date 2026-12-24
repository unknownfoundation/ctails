// The maker prefix is not part of a service's letter tile.
const serviceNamePrefixPattern = /^(?:Amazon|AWS)\s+/;

const serviceInitialPattern = /[A-Za-z0-9]/;

const formatShortServiceName = (name) =>
	name.replace(serviceNamePrefixPattern, "");

export const resolveLetterTileInitial = (name) =>
	serviceInitialPattern
		.exec(formatShortServiceName(String(name)))?.[0]
		.toUpperCase() ?? "";
