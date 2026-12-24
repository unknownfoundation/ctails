// Strip the AWS fragment before comparing source destinations.
const badAddressCharacter = /[\s\\]/;

const nonWebScheme = /^(?!https?:)[a-z][a-z\d+.-]*:/i;

const awsHostPattern =
	/(?:^|\.)(?:aws\.amazon\.com|amazonaws\.com(?:\.cn)?|repost\.aws)\.?$/i;

const webAddressPattern = /^(?:https?:)?\/\//i;

export const isAwsHost = (hostname) => {
	return awsHostPattern.test(hostname);
};

export const requireSourceAddress = (address) => {
	if (
		typeof address !== "string" ||
		!address ||
		badAddressCharacter.test(address) ||
		nonWebScheme.test(address)
	) {
		throw new Error(`Invalid source address ${address}`);
	}

	return address;
};

export const resolveSourcePageAddress = (address) => {
	requireSourceAddress(address);
	const fragment = address.indexOf("#");

	if (fragment < 0 || !webAddressPattern.test(address.trim())) return address;

	const url =
		URL.canParse(address, "https://family.invalid") &&
		new URL(address, "https://family.invalid");

	return url && isAwsHost(url.hostname) ? address.slice(0, fragment) : address;
};
