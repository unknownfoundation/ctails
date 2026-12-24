export const paintCloudTransform = (cloud, transform) =>
	cloud.setAttribute("transform", transform);

export const paintCloudVisibility = (cloud, shown) =>
	cloud.toggleAttribute("data-cloud-hidden", !shown);
