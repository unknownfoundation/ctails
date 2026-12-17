export const prepareGuideDocument = (tableBounds, seats = []) => {
	const shapes = [];
	const table = {
		getBoundingClientRect: () => tableBounds,
		append: () => undefined,
	};
	const document = {
		getElementById: () => table,
		querySelectorAll: () => seats,
		querySelector: () => null,
		createElementNS: (_, tag) => {
			const attributes = {};
			shapes.push({ tag, attributes });
			return {
				style: {},
				setAttribute(name, value) {
					attributes[name] = value;
				},
				append: () => undefined,
			};
		},
	};
	return { document, shapes };
};
