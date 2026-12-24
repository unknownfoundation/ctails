// Read the DOM that Chrome laid out, including visually hidden text that is available to a screen reader.
export const observeInterfaceWords = (contentAttributes) => {
	const observed = [];
	const elementStyle = new Map();
	const selectors = new Map();
	const addresses = new Map();
	const attributes = ["aria-label", "title", "alt", "placeholder"];
	const pseudoElements = ["::before", "::after", "::marker"];
	const ignored = new Set(["script", "style", "template"]);
	const show = { visibilityProperty: true, opacityProperty: true };
	const styleOf = (element) => {
		if (!elementStyle.has(element))
			elementStyle.set(element, getComputedStyle(element));
		return elementStyle.get(element);
	};

	const nameOf = (element) => {
		if (selectors.has(element)) return selectors.get(element);
		const tag = CSS.escape(element.localName);
		const parent = element.parentElement;
		let name = element.id ? `#${CSS.escape(element.id)}` : tag;
		if (parent && !element.id) {
			const peers = [...parent.children].filter(
				(child) => child.localName === element.localName,
			);
			const nth =
				peers.length > 1 ? `:nth-of-type(${peers.indexOf(element) + 1})` : "";
			name = `${nameOf(parent)} > ${tag}${nth}`;
		}
		selectors.set(element, name);
		return name;
	};

	const addressOf = (element) => {
		const link = element.closest("a[data-address-path]");
		if (!link) return;
		if (!addresses.has(link)) {
			const list = link.parentElement.parentElement;
			const peers =
				list.localName === "ol"
					? [
							...list.querySelectorAll(":scope > li > a[data-address-path]"),
						].map((a) => a.href)
					: [];
			addresses.set(link, {
				href: link.href,
				peers,
				whole: link.textContent,
				full: link.matches('ol > li > a[data-address-path="full"]'),
			});
		}
		return addresses.get(link);
	};

	const textSource = (element) => {
		const initial = element.closest("[data-initial-field]")?.dataset
			.initialField;
		if (initial) return { initial };
		const { unfoldField, letterIndex } = element.dataset;
		if (unfoldField) return { unfoldField, letterIndex };
		const address = addressOf(element);
		if (address) return { address };
		const field = element.closest("[data-field]");
		if (field && field !== element && field.localName !== "body") {
			return { field: field.dataset.field, whole: field.textContent };
		}
		// Forest wraps one player name in individual spans to keep it readable on narrow tables.
		if (element.matches("span.name-word") && element.parentElement)
			return { whole: element.parentElement.textContent };
	};

	const record = ({ element, target, value, source }) => {
		if (value?.trim())
			observed.push({ selector: nameOf(element), target, value, source });
	};

	const readElementText = (element) => {
		for (const text of element.childNodes) {
			if (text.nodeType === Node.TEXT_NODE)
				record({
					element,
					target: "text",
					value: text.nodeValue,
					source: text.nodeValue.trim() ? textSource(element) : undefined,
				});
		}
	};
	const readElementAttributes = (element) => {
		for (const attr of attributes) {
			const value = element.getAttribute(attr);
			const address =
				attr === "aria-label" && value ? addressOf(element) : undefined;
			record({
				element,
				target: attr,
				value,
				source: address ? { address } : undefined,
			});
		}
	};
	const readElementPseudos = (element, style) => {
		for (const pseudo of pseudoElements) {
			// A marker on an element without a list-item box cannot generate content.
			if (pseudo === "::marker" && !style.display.includes("list-item"))
				continue;
			const pseudoStyle = getComputedStyle(element, pseudo);
			const content = pseudoStyle.content;
			if (
				!content ||
				["none", "normal", '""'].includes(content) ||
				pseudoStyle.display === "none" ||
				pseudoStyle.visibility !== "visible" ||
				Number(pseudoStyle.opacity) === 0
			)
				continue;
			const source = contentAttributes
				.map((name) => element.getAttribute(name))
				.find((value) => value && content === JSON.stringify(value));
			record({
				element,
				target: `${pseudo} content`,
				value: content,
				source: { generated: source },
			});
		}
	};
	const readElement = (element) => {
		if (ignored.has(element.localName) || element.localName === "head") return;
		const style = styleOf(element);
		if (
			style.display === "none" ||
			style.contentVisibility === "hidden" ||
			Number(style.opacity) === 0
		)
			return;
		const displayed =
			style.display === "contents" || element.checkVisibility(show);
		if (displayed) {
			readElementText(element);
			readElementAttributes(element);
			readElementPseudos(element, style);
		}
		for (const child of element.children) readElement(child);
		if (displayed && element.shadowRoot)
			for (const child of element.shadowRoot.children) readElement(child);
	};

	const title = document.querySelector("head title");
	if (title)
		record({ element: title, target: "text", value: title.textContent });
	readElement(document.documentElement);
	return observed;
};
