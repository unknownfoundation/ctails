// The pinned Node binary carries Acorn. Only this read-only parser process exposes its internal modules.
import { readFileSync } from 'node:fs';
import { orderMarkupAttributes } from './css-markup-order.mjs';

const HEX = 16;
const UNICODE_ESCAPE_PREFIX_LENGTH = 3;

const parser = process.getBuiltinModule?.('internal/deps/acorn/acorn/dist/acorn');
if (!parser?.parse) throw Error('bundled Acorn parser is unavailable in this Node runtime');

function bindingSites(tree) {
  const names = new Set(), references = [], scopes = new Map(), declarations = new Map();
  const fixed = new Set(), fixedBindings = new Set();
  const staticTemplates = new Set(), functionBodies = new WeakSet();
  let dynamicScope = false;
  function declare(pattern, scope, exposed = false) {
    if (!pattern) return;
    if (pattern.type === 'Identifier') {
      if (!scope.has(pattern.name)) scope.set(pattern.name,pattern.start);
      declarations.set(pattern.start,scope);
      if (exposed) fixedBindings.add(pattern.start);
    } else if (pattern.type === 'RestElement') declare(pattern.argument, scope, exposed);
    else if (pattern.type === 'AssignmentPattern') declare(pattern.left, scope, exposed);
    else if (pattern.type === 'ArrayPattern') pattern.elements.forEach(child => declare(child,scope,exposed));
    else if (pattern.type === 'ObjectPattern') pattern.properties.forEach(child => declare(child.value ?? child.argument,scope,exposed));
  }

  function visit(node, scope, functionScope) {
    if (!node?.type) return;
    if (node.params && node.body) functionBodies.add(node.body);
    if (node.type === 'WithStatement' || (node.type === 'CallExpression' && node.callee?.name === 'eval')) dynamicScope = true;
    if (node.type === 'TemplateLiteral' && !node.expressions.length) staticTemplates.add(node.quasis[0].start);
    if (node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration') declare(node.id,scope);
    if (/Function(?:Expression|Declaration)$/.test(node.type) || ['Program','BlockStatement','StaticBlock','CatchClause',
      'ClassExpression','ClassDeclaration','ForStatement','ForInStatement','ForOfStatement','SwitchStatement'].includes(node.type)) {
      const inner = new Map();
      scopes.set(inner,scope);
      scope = inner;
      if (node.params || functionBodies.has(node) || node.type === 'Program' || node.type === 'StaticBlock') functionScope = inner;
    }
    if (node.type === 'FunctionExpression' || node.type === 'ClassExpression') declare(node.id,scope);
    for (const param of node.params ?? []) declare(param,scope);
    if (node.type === 'CatchClause') declare(node.param,scope);
    if (node.type === 'VariableDeclaration') node.declarations.forEach(part => declare(part.id,node.kind === 'var' ? functionScope : scope));
    if (node.type.startsWith('Import') && node.local) declare(node.local,scope);

    if (node.type === 'Identifier') {
      names.add(node.name);
      references.push({node,scope});
    }
    // Shorthand uses one token for both a binding and an externally visible name.
    for (const member of [!node.computed && node.key, !node.computed && node.property,
      node.label, node.imported, node.exported, node.type === 'MetaProperty' && node.meta]) {
      if (member) fixed.add(member.start);
    }
    if (node.shorthand) fixedBindings.add(node.key.start);
    if (node.imported?.start === node.local?.start && node.local) fixedBindings.add(node.local.start);
    if (node.exported?.start === node.local?.start && node.local) fixedBindings.add(node.local.start);
    if (node.type === 'ExportNamedDeclaration' && node.declaration) {
      declare(node.declaration.id,scope,true);
      node.declaration.declarations?.forEach(part => declare(part.id,scope,true));
    }
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) child.forEach(value => visit(value,scope,functionScope));
      else if (child?.type) visit(child,node.type === 'SwitchStatement' && child === node.discriminant ? scopes.get(scope) : scope,functionScope);
    }
  }
  visit(tree,null,null);
  const local = new Map();
  if (dynamicScope) return {local,names,staticTemplates};
  for (const {node,scope} of references) {
    if (fixed.has(node.start) && !fixedBindings.has(node.start)) continue;
    for (let current = declarations.get(node.start) ?? scope; current; current = scopes.get(current)) {
      if (current.has(node.name)) {
        local.set(node.start,{name:node.name, binding:current.get(node.name), declaration:declarations.has(node.start), pinned:fixedBindings.has(node.start)});
        break;
      }
    }
  }
  return {local,names,staticTemplates};
}

function orderLiteral(raw, value) {
  if (typeof value !== 'string' || !value.includes('<')) return raw;
  const spelling = raw.slice(1,-1);
  if (spelling === value) return raw[0] + orderMarkupAttributes(value) + raw.at(-1);
  // Reorder the original escapes as part of their attribute, including the quotes of JSON strings.
  const offsets = [0];
  const escapes = /\\(?:\r\n|u\{[\da-fA-F]+\}|u[\da-fA-F]{4}|x[\da-fA-F]{2}|[0-3][0-7]{0,2}|[4-7][0-7]?|[\s\S])|[\s\S]/g;
  for (const match of spelling.matchAll(escapes)) {
    const part = match[0];
    if (/^\\[\n\r\u2028\u2029]/.test(part)) continue;
    if (part.startsWith('\\u{') && parseInt(part.slice(UNICODE_ESCAPE_PREFIX_LENGTH),HEX) > 0xffff) offsets.push(match.index);
    offsets.push(match.index + part.length);
  }
  if (offsets.length !== value.length + 1) return raw;
  offsets[value.length] = spelling.length;
  return raw[0] + orderMarkupAttributes(value,spelling,index => offsets[index]) + raw.at(-1);
}

function readSyntax(text, sourceType) {
  const tokens = [], comments = [];
  let tree;
  try {
    tree = parser.parse(text,{ecmaVersion:'latest',sourceType,allowReturnOutsideFunction:true,
      onToken:tokens,onComment:comments,locations:true});
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
  const {local,names,staticTemplates} = bindingSites(tree);
  const lines = text.split(/\r\n|[\r\n\u2028\u2029]/).map(() => []);
  const orderedParts = [];
  let end = 0;
  for (const token of [...tokens,...comments].sort((a,b) => a.start-b.start)) {
    if (token.start === token.end) continue;
    const raw = text.slice(token.start,token.end);
    const ordered = token.type.label === 'string' ? orderLiteral(raw,token.value) :
      staticTemplates.has(token.start) && token.type.label === 'template' && raw === token.value ? orderMarkupAttributes(raw) : raw;
    if (raw !== ordered) {
      orderedParts.push(text.slice(end,token.start),ordered);
      end = token.end;
    }
    const parts = raw.split(/\r\n|[\r\n\u2028\u2029]/);
    for (const [offset,part] of parts.entries()) {
      lines[token.loc.start.line - 1 + offset].push({text:part,
        ...local.get(token.start),
        ...(ordered !== raw && parts.length === 1 && !/[\r\n\u2028\u2029]/.test(ordered) ? {ordered} : {})});
    }
  }
  return {lines,names:[...names], ...(orderedParts.length ? {orderedSource:orderedParts.join('') + text.slice(end)} : {})};
}

const scripts = JSON.parse(readFileSync(0,'utf8'));
process.stdout.write(JSON.stringify(scripts.map(text => readSyntax(text,'script') ?? readSyntax(text,'module'))));
