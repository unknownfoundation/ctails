const loadPartsScript = (pageDocument, address) => {
	return new Promise((resolve, reject) => {
		const tag = pageDocument.createElement("script");
		tag.src = address;
		tag.onload = () => {
			tag.remove();
			resolve();
		};
		tag.onerror = () => {
			tag.remove();
			reject(new Error("The search loader could not be loaded"));
		};
		pageDocument.head.append(tag);
	});
};

export const bindSearchPart = (pageDocument, readParts, drop) => {
	let loader;
	return {
		hasParts: () => Boolean(readParts()),
		loadParts: () => loadPartsScript(pageDocument, drop.dataset.loader),
		loadAgain() {
			loader ??= readParts().start({ index: drop.dataset.partList });
			return loader.retry(drop.dataset.part);
		},
		clearPart: () => loader.clear(drop.dataset.part),
	};
};
