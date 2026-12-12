// Judge the emitted module bodies, retaining their actual statements for producer execution.
import {parse} from 'acorn';
import {realpathSync} from 'node:fs';
import {browserBundle} from '../../build/browser-bundle.mjs';
import {ROOT} from '../../build/places.mjs';

// A bundle emitted through a symlink can carry a qualified path to its virtual entry.
const MODULE_LINE=/^ {2}\/\/ ((?:src\/[^\n]+|(?:[^\n]+\/)?page-entry)\.mjs)\s*$/gm;
const IGNORED_FIELDS=new Set(['start','end','raw','shorthand','loc']);

function groups(text, inputs) {
  const markers=[...text.matchAll(MODULE_LINE)];
  return markers.flatMap((match,index)=>{
    if(!inputs.has(match[1]))return [];
    const start=match.index+match[0].length,end=markers[index+1]?.index;
    if(end===undefined)throw Error('unterminated emitted source renderer module '+match[1]);
    return [{path:match[1],start,end,text:text.slice(start,end)}];
  });
}

function declarations(text) {
  const ast=parse(text,{sourceType:'script',ecmaVersion:'latest'});
  return ast.body.map(node=>({name:node.id?.name??node.declarations?.[0]?.id?.name,node}));
}
function propertyName(parent,key) {
  return parent?.type==='Property'&&key==='key'&&!parent.computed ||
    parent?.type==='MemberExpression'&&key==='property'&&!parent.computed;
}
function sameIdentifier(expected,actual,names) {
  const previous=names.get(expected);
  if(previous!==undefined)return previous===actual;
  if(expected!==actual&&expected.replace(/\d+$/,'')!==actual.replace(/\d+$/,''))return false;
  names.set(expected,actual);
  return true;
}
function sameSyntax(expected,actual,names=new Map(),parent,key) {
  if(typeof expected!==typeof actual)return false;
  if(expected===null||actual===null||typeof expected!=='object')return expected===actual;
  if(Array.isArray(expected))return Array.isArray(actual)&&expected.length===actual.length&&expected.every((child,index)=>sameSyntax(child,actual[index],names,parent,key));
  if(expected.type!==actual.type)return false;
  if(expected.type==='Identifier')return propertyName(parent,key)?expected.name===actual.name:sameIdentifier(expected.name,actual.name,names);
  const fields=Object.keys(expected).filter(field=>!IGNORED_FIELDS.has(field));
  return fields.length===Object.keys(actual).filter(field=>!IGNORED_FIELDS.has(field)).length&&
    fields.every(field=>sameSyntax(expected[field],actual[field],names,expected,field));
}

const references = new Map();
function referenceGroups(root) {
  if (references.has(root)) return references.get(root);
  const contents=[
    'import { renderSourceLinks,renderSourceLink,renderNamedSourceLink,renderSectionSources,listAnswerSourceWordKeys,sourcePageAddress } from "./src/shared/views/sources/source-links.mjs";',
    'import { renderWebSearch } from "./src/shared/views/sources/web-search-link.mjs";',
    'window.sourceRenderers={renderSourceLinks,renderSourceLink,renderNamedSourceLink,renderSectionSources,listAnswerSourceWordKeys,sourcePageAddress,renderWebSearch};',
  ].join('\n');
  const {text,inputs}=browserBundle(root,{contents,output:'source-proof.js'});
  const sourceInputs = new Set(inputs.filter(path => path.startsWith('src/')));
  const reference = new Map(groups(text, sourceInputs).map(group=>[group.path,new Map(declarations(group.text).map(({name,node})=>[name,node]))]));
  references.set(root, reference);
  return reference;
}

export function emittedRendererGroups(text, root = ROOT) {
  if(!text.includes('// src/shared/views/sources/source-links.mjs'))return [];
  const expected=referenceGroups(realpathSync(root));
  const emitted=groups(text, new Set(expected.keys()));
  for(const group of emitted) {
    const declarationsByName=expected.get(group.path);
    for(const {name,node} of declarations(group.text)){
      const declaration=declarationsByName?.get(name);
      if(!declaration||!sameSyntax(declaration,node))throw Error('browser bundle differs from the family source renderer: '+group.path+' '+name);
    }
  }
  if(!emitted.some(group=>declarations(group.text).some(({name})=>name==='renderSourceLinks')))throw Error('browser bundle is missing the source renderer');
  return emitted;
}

