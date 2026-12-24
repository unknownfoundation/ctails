import { basename, dirname, join, relative, sep } from "node:path";
import { calculateTextOrder } from "../../repository/calculate-text-order.mjs";

const directory = Symbol("directory");

const link = Symbol("symbolic link");

const fileError = (code, path) =>
	Object.assign(new Error(`${code}: ${path}`), { code });

export const preparePublicationFiles = () => {
	const members = new Map([[sep, { content: directory, ino: 1 }]]);
	const copies = [];
	let nextInode = 2;
	let nextFolder = 1;
	const put = (path, content) => {
		members.set(path, { content, ino: members.get(path)?.ino ?? nextInode++ });
	};
	const mkdirSync = (path, { recursive = false } = {}) => {
		if (recursive && !members.has(dirname(path)))
			mkdirSync(dirname(path), { recursive });
		put(path, directory);
	};
	const existsSync = (path) => members.has(path);
	const lstatSync = (path, { throwIfNoEntry = true } = {}) => {
		const member = members.get(path);
		if (!member) {
			if (throwIfNoEntry) throw fileError("ENOENT", path);
			return;
		}
		return {
			ino: member.ino,
			size: member.content.length,
			isDirectory: () => member.content === directory,
			isFile: () => Buffer.isBuffer(member.content),
			isSymbolicLink: () => member.content === link,
		};
	};
	const readFileSync = (path, encoding) => {
		const bytes = members.get(path)?.content;
		if (!Buffer.isBuffer(bytes)) throw fileError("ENOENT", path);
		return encoding ? bytes.toString(encoding) : Buffer.from(bytes);
	};
	const writeFileSync = (path, text, { flag } = {}) => {
		if (flag === "wx" && existsSync(path)) throw fileError("EEXIST", path);
		if (!existsSync(dirname(path))) throw fileError("ENOENT", dirname(path));
		put(path, Buffer.from(text));
	};
	const readdirSync = (
		path,
		{ recursive = false, withFileTypes = false } = {},
	) => {
		if (!lstatSync(path).isDirectory()) throw fileError("ENOTDIR", path);
		const found = [...members.keys()]
			.filter((file) => file.startsWith(path + sep))
			.filter((file) => recursive || dirname(file) === path)
			.sort(calculateTextOrder);
		if (!withFileTypes) return found.map((file) => relative(path, file));
		return found.map((file) => ({
			name: basename(file),
			parentPath: dirname(file),
			...lstatSync(file),
		}));
	};
	const renameSync = (from, to) => {
		if (!existsSync(from)) throw fileError("ENOENT", from);
		for (const [path, member] of [...members]) {
			if (!(path === from || path.startsWith(from + sep))) continue;
			members.delete(path);
			members.set(join(to, relative(from, path)), member);
		}
	};
	const rmSync = (path, { recursive, force } = {}) => {
		if (!(force || existsSync(path))) throw fileError("ENOENT", path);
		members.delete(path);
		if (recursive)
			for (const file of members.keys()) {
				if (file.startsWith(path + sep)) members.delete(file);
			}
	};
	const mkdtempSync = (prefix) => {
		const path = prefix + nextFolder++;
		mkdirSync(path);
		return path;
	};
	const copyFileSync = (from, to) => {
		copies.push(from);
		writeFileSync(to, readFileSync(from));
	};
	return {
		readFileSync,
		writeFileSync,
		readdirSync,
		lstatSync,
		statSync: lstatSync,
		mkdirSync,
		mkdtempSync,
		renameSync,
		rmSync,
		existsSync,
		copyFileSync,
		symlinkSync: (_from, to) => put(to, link),
		unlinkSync: (path) => rmSync(path),
		copies,
	};
};
