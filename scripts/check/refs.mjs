// How a built page names a place in the data, for the checks that hold a page to it: a reference is
// `<product>/<file>#<path>`, the file as the product's index names it (`cloudsoup/areas/storage.json`) and the path
// from the top of the file, by keys (`name`, `site.aws.documentation`), positions (`[3]`) and the one item of a list
// whose key holds a value (`services[id=amazon-ebs]`; a "]" or a "%" in the value written %5D and %25). Pure: no file
// is opened here.

const SEGMENT =
	/^(?:\.?([A-Za-z_][A-Za-z0-9_-]*)|\[(\d+)\]|\[([A-Za-z_][A-Za-z0-9_-]*)=([^\]]+)\])/;
const SEPARATOR = "#";
const PRODUCT_END = "/";
// a picked value writes its "]" as %5D and its "%" as %25, so the bracket that closes the pick stays the only one
const decodePick = (value) =>
	value.replaceAll("%5D", "]").replaceAll("%25", "%");

// the file and the path of a reference, or the reason it is no reference
export function parseRef(ref) {
	if (typeof ref !== "string" || ref.trim() === "")
		return { error: "is empty" };
	const hash = ref.indexOf(SEPARATOR);
	const file = hash < 0 ? ref : ref.slice(0, hash);
	const path = hash < 0 ? "" : ref.slice(hash + 1);
	const slash = file.indexOf(PRODUCT_END);
	if (slash <= 0 || slash === file.length - 1)
		return { error: `names no <product>/<file> before "${SEPARATOR}"` };
	return {
		file,
		path,
		product: file.slice(0, slash),
		name: file.slice(slash + 1),
	};
}

// the value at a path inside a value, or why there is none; a list item picked by a key holds exactly one match
export function follow(value, path) {
	let current = value;
	let rest = path;
	let walked = "";
	while (rest !== "") {
		const match = SEGMENT.exec(rest);
		if (!match)
			return {
				found: false,
				why: `the path "${path}" is not keys, positions and [key=value] picks (at "${rest}")`,
			};
		const [segment, key, position, pickKey, pickValue] = match;
		if (key !== undefined) {
			if (
				current === null ||
				typeof current !== "object" ||
				Array.isArray(current) ||
				!Object.hasOwn(current, key)
			)
				return {
					found: false,
					why: `holds no key "${key}"${walked ? ` after ${walked}` : ""}`,
				};
			current = current[key];
		} else if (position !== undefined) {
			if (!Array.isArray(current) || Number(position) >= current.length)
				return {
					found: false,
					why: `holds no position ${position}${walked ? ` after ${walked}` : ""}`,
				};
			current = current[Number(position)];
		} else {
			if (!Array.isArray(current))
				return {
					found: false,
					why: `is no list to pick ${pickKey}=${pickValue} from${walked ? ` after ${walked}` : ""}`,
				};
			const wanted = decodePick(pickValue);
			const matches = current.filter(
				(item) =>
					item !== null &&
					typeof item === "object" &&
					String(item[pickKey]) === wanted,
			);
			if (matches.length !== 1)
				return {
					found: false,
					why: `holds ${matches.length} items with ${pickKey}=${pickValue}, not one${walked ? ` after ${walked}` : ""}`,
				};
			current = matches[0];
		}
		walked += segment;
		rest = rest.slice(segment.length);
	}
	return { found: true, value: current };
}
