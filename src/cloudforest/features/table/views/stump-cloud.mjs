import { REAR_CLOUD } from "../consts/table-markup.mjs";

export const paintCloudTransform = (cloud, transform) =>
	cloud.setAttribute("transform", transform);

export const showCloud = (cloud, shown) =>
	cloud.toggleAttribute("data-cloud-hidden", !shown);
export const readStumpMatrix = (stump) => stump.getScreenCTM();

export const readStumpClouds = (stump, $$) => $$(".moss > g", stump);

export const readCloudBox = (cloud) => cloud.getBBox();

export const readRearCloudBounds = (cloud) =>
	cloud.querySelector(REAR_CLOUD) ? cloud.getBoundingClientRect() : undefined;
