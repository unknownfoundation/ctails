// Button frames have fixed markup. Pointer and keyboard states can still change after load.
import { parse, walk } from '../../../../scripts/check/html.mjs';

const IDENTIFIER = /^[\w-]+/u;
const ATTRIBUTE = /^\[\s*([\w:-]+)\s*(?:([~|^$*]?=)\s*(?:"([^"]*)"|'([^']*)'|([\w-]+))\s*(?:([is])\s*)?)?\]$/i;
const DISABLED = 'disabled';
const FOCUS = 'focus';
const HOVER = 'hover';
const SEARCH_INPUT = 'search';
const NTH = /^([+-]?\d*)n([+-]\d+)?$/;
const FORM_CONTROLS = new Set(['button', 'input', 'textarea', 'select', 'option', 'fieldset', 'optgroup']);
const ORIGIN = Symbol('relative selector anchor');

function splitOutside(text, delimiter) {
  const parts = [];
  let depth = 0, quote = '', start = 0;
  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (quote) {
      if (character === '\\') index++;
      else if (character === quote) quote = '';
    } else if (character === '"' || character === "'") quote = character;
    else if (character === '[' || character === '(') depth++;
    else if (character === ']' || character === ')') depth--;
    else if (!depth && delimiter.test(character)) {
      if (index > start) parts.push(text.slice(start, index));
      parts.push(character);
      start = index + 1;
    }
  }
  if (start < text.length) parts.push(text.slice(start));
  return parts;
}

function argumentEnd(text, start) {
  const open = text[start];
  const close = open === '(' ? ')' : ']';
  let depth = 1, quote = '';
  for (let i = start + 1; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === open) depth++;
    else if (ch === close && --depth === 0) return i + 1;
  }
  throw Error('Unclosed button frame selector in ' + text);
}

const elementChildren = node => node.children.filter(child => child.type === 'element');
const focusable = node => !(DISABLED in node.attributes) && (FORM_CONTROLS.has(node.name) ||
  (node.name === 'a' && 'href' in node.attributes) || 'tabindex' in node.attributes);

function nth(position, formula) {
  const compact = formula.replace(/\s+/g, '').toLowerCase();
  if (compact === 'odd') return position % 2 === 1;
  if (compact === 'even') return position % 2 === 0;
  if (/^[+-]?\d+$/.test(compact)) return position === Number(compact);
  const match = NTH.exec(compact);
  if (!match) throw Error('Unsupported button frame sibling position ' + formula);
  const coefficient = match[1];
  const step = Number(coefficient === '-' || coefficient === '+' ? coefficient + '1' : coefficient || 1);
  const offset = Number(match[2] || 0);
  if (!step) return position === offset;
  const index = (position - offset) / step;
  return Number.isInteger(index) && index >= 0;
}

function attributeTest(attribute) {
  const [, name, operator, double, single, word, flag] = attribute;
  const normalize = value => flag?.toLowerCase() === 'i'
    ? value.replace(/[A-Z]/g, character => character.toLowerCase())
    : value;
  const expected = normalize(double ?? single ?? word ?? '');
  return node => {
    if (!Object.hasOwn(node.attributes, name.toLowerCase())) return false;
    const value = normalize(node.attributes[name.toLowerCase()]);
    switch (operator) {
      case undefined: return true;
      case '=': return value === expected;
      case '|=': return value === expected || value.startsWith(expected + '-');
      case '~=': return expected !== '' && value.split(/[\t\n\f\r ]+/).includes(expected);
      case '^=': return expected !== '' && value.startsWith(expected);
      case '$=': return expected !== '' && value.endsWith(expected);
      case '*=': return expected !== '' && value.includes(expected);
    }
  };
}

// Under negation the frame excludes only elements guaranteed to match.
// Pointer and keyboard states can change while the frame is open.
function pseudoTest(name, argument, requiresCertainMatch) {
  if (name === 'is' || name === 'where') return compileList(argument, false, requiresCertainMatch);
  if (name === 'not') {
    const positive = compileList(argument, false, !requiresCertainMatch);
    return (node, frame) => !positive(node, frame);
  }
  if (name === 'has') {
    const relative = compileList(argument, true, requiresCertainMatch);
    return (anchor, frame) => frame.some(node => relative(node, frame, anchor));
  }
  switch (name) {
    case 'root': return node => node.name === 'html';
    case 'target': return node => !requiresCertainMatch && Boolean(node.attributes.id);
    case 'empty': return node => !node.children.length;
    case 'any-link': return node => node.name === 'a' && 'href' in node.attributes;
    case 'enabled': return node => FORM_CONTROLS.has(node.name) && !(DISABLED in node.attributes);
    case DISABLED: return node => FORM_CONTROLS.has(node.name) && DISABLED in node.attributes;
    case 'checked': return node => !requiresCertainMatch && (node.name === 'option' || (node.name === 'input' && ['checkbox','radio'].includes(node.attributes.type)));
    case FOCUS:
    case 'focus-visible': return node => !requiresCertainMatch && focusable(node);
    case 'focus-within': return node => !requiresCertainMatch && [...walk(node)].some(child => child.type === 'element' && focusable(child));
    case HOVER:
    case 'active': return () => !requiresCertainMatch;
    case 'popover-open': return node => !requiresCertainMatch && 'popover' in node.attributes;
    case 'modal': return node => !requiresCertainMatch && node.name === 'dialog' && 'open' in node.attributes;
    case 'first-child': return node => elementChildren(node.parent)[0] === node;
    case 'last-child': return node => elementChildren(node.parent).at(-1) === node;
    case 'only-child': return node => elementChildren(node.parent).length === 1;
    case 'last-of-type': return node => elementChildren(node.parent).findLast(child => child.name === node.name) === node;
    case 'nth-child':
    case 'nth-last-child': {
      const [formula, filter] = argument.split(/\s+of\s+/);
      const includes = filter && compileList(filter);
      return (node, frame) => {
        const siblings = elementChildren(node.parent).filter(sibling => !includes || includes(sibling, frame));
        const index = siblings.indexOf(node);
        return index >= 0 && nth(name === 'nth-child' ? index + 1 : siblings.length - index, formula);
      };
    }
    default: throw Error('Unsupported button frame pseudo-class :' + name);
  }
}

function compoundTests(compound, requiresCertainMatch) {
  if (compound === ORIGIN) return [(node, frame, anchor) => node === anchor];
  const tests = [];
  for (let i = 0; i < compound.length;) {
    const prefix = compound[i];
    if (prefix === '*') { i++; continue; }
    if (prefix === '[') {
      const end = argumentEnd(compound, i);
      const attribute = ATTRIBUTE.exec(compound.slice(i, end));
      if (!attribute) throw Error('Unsupported button frame attribute in ' + compound);
      tests.push(attributeTest(attribute));
      i = end;
      continue;
    }
    const pseudoElement = compound.startsWith('::', i);
    if (pseudoElement) i += 2;
    else if ('.#:'.includes(prefix)) i++;
    const name = IDENTIFIER.exec(compound.slice(i))?.[0];
    if (!name) throw Error('Unsupported button frame selector ' + compound);
    i += name.length;
    if (prefix === '.') tests.push(node => (node.attributes.class ?? '').split(/\s+/).includes(name));
    else if (prefix === '#') tests.push(node => node.attributes.id === name);
    else if (pseudoElement) {
      // Generated boxes use the rule of their originating element.
      if (name === 'placeholder') tests.push(node => ['input','textarea'].includes(node.name));
      else if (name.includes('range-') || name.includes('slider-')) tests.push(node => node.name === 'input' && node.attributes.type === 'range');
      else if (name.includes('progress-')) tests.push(node => node.name === 'progress');
      else if (name === '-webkit-search-cancel-button') tests.push(node => node.name === 'input' && node.attributes.type === SEARCH_INPUT);
      else if (name === '-webkit-details-marker') tests.push(node => node.name === 'summary');
    } else if (prefix === ':') {
      const end = compound[i] === '(' ? argumentEnd(compound, i) : i;
      tests.push(pseudoTest(name, compound.slice(i + 1, end - 1), requiresCertainMatch));
      i = end;
    } else tests.push(node => node.name === name.toLowerCase());
  }
  return tests;
}

function compileBranch(text, relative, requiresCertainMatch) {
  const compounds = [], relations = [];
  let relation = ' ';
  if (relative) compounds.push(compoundTests(ORIGIN));
  for (const token of splitOutside(text.trim(), /[\s>+~]/)) {
    if (/^\s$/.test(token)) continue;
    if (/^[>+~]$/.test(token)) { relation = token; continue; }
    if (compounds.length) relations.push(relation);
    compounds.push(compoundTests(token, requiresCertainMatch));
    relation = ' ';
  }
  function matches(node, frame, anchor, index) {
    if (!node?.parent || !compounds[index].every(test => test(node, frame, anchor))) return false;
    if (!index) return true;
    const previous = other => matches(other, frame, anchor, index - 1);
    switch (relations[index - 1]) {
      case '>': return previous(node.parent);
      case '+':
      case '~': {
        const siblings = elementChildren(node.parent);
        const position = siblings.indexOf(node);
        return relations[index - 1] === '+' ? previous(siblings[position - 1]) : siblings.slice(0, position).some(previous);
      }
      default:
        for (let parent = node.parent; parent; parent = parent.parent) if (previous(parent)) return true;
        return false;
    }
  }
  return (node, frame, anchor) => matches(node, frame, anchor, compounds.length - 1);
}

function compileList(text, relative = false, requiresCertainMatch = false) {
  const branches = splitOutside(text, /,/).filter(part => part !== ',').map(part => compileBranch(part, relative, requiresCertainMatch));
  return (node, frame, anchor) => branches.some(test => test(node, frame, anchor));
}

export function matchButtonFrame(markup) {
  const document = parse(markup);
  // HTML inserts the omitted head around the title, metadata and stylesheets.
  const html = elementChildren(document).find(node => node.name === 'html');
  const body = elementChildren(html).find(node => node.name === 'body');
  const head = {type:'element', name:'head', attributes:{}, parent:html, children:html.children.slice(0, html.children.indexOf(body))};
  for (const child of head.children) child.parent = head;
  html.children.splice(0, head.children.length, head);
  const frame = [...walk(document)].filter(node => node.type === 'element' && node.parent);
  const results = new Map();
  return selector => {
    if (!results.has(selector)) {
      const matches = compileList(selector);
      results.set(selector, frame.some(node => matches(node, frame)));
    }
    return results.get(selector);
  };
}
