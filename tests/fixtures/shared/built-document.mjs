// A markup-backed document for the site bundles.
import { listMarkupNodes, parseHtml } from "../../../src/shared/build/html.mjs";
import { BuiltElement } from "./built-element.mjs";

const elementChildren = (node) =>
	node.children.filter((child) => child.type === "element");

export const builtDocument = (html) => {
	const wrappers = new WeakMap();
	let document;
	class Element extends BuiltElement {
		get ownerDocument() {
			return document;
		}
		get isConnected() {
			return [...listMarkupNodes(document.node)].includes(this.node);
		}

		get parentElement() {
			return this.node.parent && this.node.parent.name !== "#document"
				? wrap(this.node.parent)
				: null;
		}
		get children() {
			return elementChildren(this.node).map(wrap);
		}
		get childNodes() {
			return this.node.children.map(wrap);
		}

		querySelectorAll(selector) {
			return [...listMarkupNodes(this.node)]
				.slice(1)
				.filter((node) => node.type === "element")
				.map(wrap)
				.filter((element) => element.matches(selector));
		}

		getElementById(id) {
			const node = [...listMarkupNodes(this.node)].find(
				(candidate) => candidate.attributes?.id === id,
			);
			return node ? wrap(node) : null;
		}
		createTextNode(text) {
			return wrap({ type: "text", text: String(text) });
		}
		createElement(tag) {
			return wrap(parseHtml(`<${tag}></${tag}>`).children[0]);
		}

		cloneNode() {
			return wrap(parseHtml(this.outerHTML).children[0]);
		}

		focus() {
			document.activeElement = this;
		}

		async fire(type, input = {}) {
			const event = {
				type,
				target: this,
				detail: 0,
				...input,
				defaultPrevented: false,
				preventDefault() {
					this.defaultPrevented = true;
				},
			};
			for (
				let element = this;
				element;
				element =
					element.parentElement ??
					(element.localName === "html" ? document : null)
			) {
				if (typeof element[`on${type}`] === "function")
					await element[`on${type}`](event);
				for (const listener of element.listeners.get(type) ?? [])
					await listener(event);
			}
			return !event.defaultPrevented;
		}
		async click() {
			if (this.disabled || this.closest("[hidden], [inert]"))
				throw new Error(`Unavailable control ${this.outerHTML.slice(0, 100)}`);
			const input =
				this.localName === "label"
					? this.querySelector('input[type="radio"]')
					: this;
			if (
				input.matches('input[type="radio"]') &&
				!input.disabled &&
				!input.checked
			) {
				for (const radio of document.querySelectorAll(
					`input[name="${input.getAttribute("name")}"]`,
				))
					radio.checked = radio === input;
				await input.fire("change");
			}
			await this.fire("click");
		}
	}

	const wrap = (node) => {
		if (!wrappers.has(node)) wrappers.set(node, new Element(node));
		return wrappers.get(node);
	};
	document = wrap(parseHtml(html));
	document.documentElement = document.querySelector("html");
	document.head = document.querySelector("head");
	document.body = document.querySelector("body");
	return document;
};
