// Accepted lists must be arrays without repeated members.
export const isUniqueList = (list) =>
	Array.isArray(list) && new Set(list).size === list.length;
