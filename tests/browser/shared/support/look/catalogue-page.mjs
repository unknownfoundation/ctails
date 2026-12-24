const TEXT_PATTERN = /^([^?#]*)(.*)$/;

// The built page of a product at an address, for the look tests that measure one family component on all four products.
const DIST = new URL("../../../../../dist/", import.meta.url);

// the debugging port is the caller's to move, so two runs never meet on one port
export const PORT = Number(process.env.LOOK_BROWSER_PORT ?? 9481);

const SETTLE = 800;

export const PHONE = { width: 360, height: 740, wait: SETTLE };

export const DESKTOP = { width: 1440, height: 900, wait: SETTLE };

export const VIEWS = [PHONE, DESKTOP];

// an address is the built page's path under the product's folder, then its query or its anchor
export const builtAddress = (product, address) => {
	const [, path, rest = ""] = TEXT_PATTERN.exec(address);
	const page = new URL(`${product}/${path || "index.html"}`, DIST);
	return page.href + rest;
};
