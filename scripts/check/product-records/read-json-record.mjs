// Inspect JSON tokens because the parsed object hides repeated keys.
const BARE_MEMBER_NAME = /^[\w-]+$/;

const TOKENS = /"(?:[^"\\]|\\[\s\S])*"|[{}[\]:,]|[^{}[\]:,"\s]+/g;

export const readJsonRecord = (text, duplicates) => {
	const value = JSON.parse(text);
	const tokens = text.matchAll(TOKENS);
	const readNextToken = () => tokens.next().value?.[0];

	const readObjectMembers = (path) => {
		const keys = new Set();

		for (
			let keyToken = readNextToken();
			keyToken !== "}";
			keyToken = readNextToken()
		) {
			const key = JSON.parse(keyToken);
			const member = BARE_MEMBER_NAME.test(key)
				? path + "." + key
				: path + "[" + keyToken + "]";
			if (keys.has(key))
				duplicates.push(member + ": duplicate JSON key " + JSON.stringify(key));
			keys.add(key);
			readNextToken();
			readBranch(readNextToken(), member);
			if (readNextToken() === "}") break;
		}
	};

	const readArrayMembers = (path) => {
		let index = 0;

		for (
			let element = readNextToken();
			element !== "]";
			element = readNextToken()
		) {
			readBranch(element, path + "[" + index++ + "]");
			if (readNextToken() === "]") break;
		}
	};

	const readBranch = (token, path) => {
		if (token === "{") readObjectMembers(path);
		else if (token === "[") readArrayMembers(path);
	};

	readBranch(readNextToken(), "$");

	return value;
};
