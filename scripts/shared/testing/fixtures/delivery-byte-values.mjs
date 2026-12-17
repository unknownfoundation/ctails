import { join } from "node:path";

export const prepareDeliveryBytes = (root, entries) => {
	const members = new Map(
		Object.entries(entries).map(([name, value]) => [
			join(root, name),
			Buffer.from(value),
		]),
	);
	const readBytes = (path) => {
		const bytes = members.get(path);
		if (!bytes) throw Error(path + ": no delivered bytes");
		return bytes;
	};
	return {
		hasFile: (path) => members.has(path),
		readBytes,
		readText: (path) => readBytes(path).toString("utf8"),
		readFileSize: (path) => members.get(path)?.length,
		put: (name, value) => members.set(join(root, name), Buffer.from(value)),
	};
};
