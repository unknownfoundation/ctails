const PHONE_WIDTH = 360;
const PHONE_HEIGHT = 800;
const DESKTOP_WIDTH = 1440;
const DESKTOP_HEIGHT = 900;
const PHONE_OBSERVATION_HEIGHT = 740;
const PORTRAIT_WIDTH = 768;
const PORTRAIT_HEIGHT = 1024;
const WIDE_DESKTOP_WIDTH = 1280;
const FITTED_DESKTOP_HEIGHT = 720;

export const PHONE_BELOW = 500;
export const PREVIEW_PORT = 9765;
export const DESKTOP_PROJECT = {
	viewport: { width: DESKTOP_WIDTH, height: DESKTOP_HEIGHT },
};
export const PHONE_PROJECT = {
	viewport: { width: PHONE_WIDTH, height: PHONE_HEIGHT },
	hasTouch: true,
	isMobile: true,
};

const VIEWS = {
	[PHONE_WIDTH]: [PHONE_WIDTH, PHONE_OBSERVATION_HEIGHT],
	[PORTRAIT_WIDTH]: [PORTRAIT_WIDTH, PORTRAIT_HEIGHT],
	[PORTRAIT_HEIGHT]: [PORTRAIT_HEIGHT, PORTRAIT_WIDTH],
	[WIDE_DESKTOP_WIDTH]: [WIDE_DESKTOP_WIDTH, PHONE_HEIGHT],
	[`${WIDE_DESKTOP_WIDTH}x${FITTED_DESKTOP_HEIGHT}`]: [
		WIDE_DESKTOP_WIDTH,
		FITTED_DESKTOP_HEIGHT,
	],
	[DESKTOP_WIDTH]: [DESKTOP_WIDTH, DESKTOP_HEIGHT],
};

export const viewsOf = (list) =>
	list.split(",").map((name) => {
		if (!Object.hasOwn(VIEWS, name)) throw new Error(`no view ${name}`);
		return [name, ...VIEWS[name]];
	});
