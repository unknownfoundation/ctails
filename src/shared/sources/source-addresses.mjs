// Strip the AWS fragment before comparing source destinations.
const BAD_ADDRESS_CHARACTER = /[\s\\]/;
const NON_WEB_SCHEME = /^(?!https?:)[a-z][a-z\d+.-]*:/i;
const AWS_HOST_PATTERN =
	/(?:^|\.)(?:aws\.amazon\.com|amazonaws\.com(?:\.cn)?|repost\.aws)\.?$/i;
const WEB_ADDRESS_PATTERN = /^(?:https?:)?\/\//i;

export const isAwsHost = (hostname) => {
	return AWS_HOST_PATTERN.test(hostname);
};

export const resolveSourcePageAddress = (address) => {
	const fragment = address.indexOf("#");

	if (fragment < 0 || !WEB_ADDRESS_PATTERN.test(address.trim())) return address;

	const url =
		URL.canParse(address, "https://family.invalid") &&
		new URL(address, "https://family.invalid");

	return url && isAwsHost(url.hostname) ? address.slice(0, fragment) : address;
};

export const requireSourceAddress = (address) => {
	if (
		typeof address !== "string" ||
		!address ||
		BAD_ADDRESS_CHARACTER.test(address) ||
		NON_WEB_SCHEME.test(address)
	) {
		throw new Error(`Invalid source address ${address}`);
	}

	return address;
};
