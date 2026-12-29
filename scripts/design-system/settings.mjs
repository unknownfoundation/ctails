// Each rotating device starts upright. Its landscape frame exchanges the two sides.
export const FRAME_SIZES = Object.freeze([
	{ key: "desktop", name: "Desktop", width: 1440, height: 900, rotates: false },
	{ key: "tablet", name: "Tablet", width: 768, height: 1024, rotates: true },
	{ key: "mobile", name: "Mobile", width: 360, height: 740, rotates: true },
]);

export const PRODUCT_BUILD = "scripts/build/product/product.mjs";

export const SCRATCH_PREFIX = "design-system-";
