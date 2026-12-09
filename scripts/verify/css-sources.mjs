// Count CSS at its delivered address, including documents and markup embedded in other sources.
import { createHash } from 'node:crypto';
import { parse, walk } from '../check/html.mjs';
import { readCssRules } from './css-rules.mjs';

export class ScriptGeneratedStylesheetError extends Error {}

export function cssPopulation() {
  return { stylesheets: 0, rules: 0, htmlDocuments: 0, svgDocuments: 0, frameDocuments: 0, styleElements: 0,
    styleAttributes: 0, scriptFiles: 0, inlineScripts: 0, scriptCssTextWrites: 0, scriptPropertyWrites: 0,
    scriptStyleAttributes: 0, scriptStyleElements: 0 };
}

export function inspectCssSource(extension, source) {
  const population = cssPopulation();
  const conditions = new Set();
  const stylesheetAddresses = [];
  const programs = new Set();
  let needsContextReview = false;
  function sheet(text) {
    const { records, rules, queries, imports } = readCssRules(text);
    stylesheetAddresses.push(...imports);
    population.rules += rules;
    for (const query of queries) conditions.add(query);
    return records;
  }
  function markup(text, inScript = false) {
    for (const node of walk(parse(text))) {
      if (node.type !== 'element') continue;
      const attributes = node.attributes;
      if (node.name === 'base' && attributes.href) throw Error('document base URL requires stylesheet resolution');
      if (node.name === 'link' && attributes.rel?.toLowerCase().split(/\s+/).includes('stylesheet')) {
        stylesheetAddresses.push(attributes.href ?? '');
      }
      const basicElement = /^(?:#document|html|head|body|main|div|span|p|b|i|a|h[1-6]|style)$/;
      for (const [name,value] of Object.entries(attributes)) {
        if (name.startsWith('on')) script(value);
        if (/^javascript:/i.test(value)) script(value.slice('javascript:'.length));
      }
      const staticAttributes = Object.keys(attributes).every(name => ['class','id','lang','style'].includes(name));
      const localStylesheet = node.name === 'link' && attributes.rel === 'stylesheet' &&
        /^[\w./-]+\.css$/.test(attributes.href) && Object.keys(attributes).every(name => ['href','rel','media'].includes(name));
      if (!(basicElement.test(node.name) && staticAttributes) && !localStylesheet) needsContextReview = true;
      if (Object.hasOwn(attributes, 'style')) {
        population[inScript ? 'scriptStyleAttributes' : 'styleAttributes']++;
      }
      if (node.name === 'iframe' && Object.hasOwn(attributes,'srcdoc')) {
        population.frameDocuments++;
        markup(attributes.srcdoc, inScript);
      }
      if (node.name === 'style') {
        population[inScript ? 'scriptStyleElements' : 'styleElements']++;
        const css = node.children.map(child => child.text).join('');
        sheet(css);
      }
      if (attributes.media && ['style','link','source'].includes(node.name)) conditions.add('@media '+attributes.media);
      if (node.name === 'script' && !Object.hasOwn(attributes,'src')) {
        population.inlineScripts++;
        script(node.children.map(child => child.text).join(''));
      }
    }
  }
  function partValue(value) {
    if (typeof value === 'string') {
      if (/<[a-z][^>]*(?:style\s*=|srcdoc\s*=)|<style\b/i.test(value)) markup(value, true);
    } else if (value && typeof value === 'object') {
      for (const entry of Object.values(value)) partValue(entry);
    }
  }
  function script(text) {
    // Occurrence counts also cover writes spanning several source lines.
    population.scriptCssTextWrites += [...text.matchAll(/\.\s*cssText\s*=(?!=)/g)].length;
    population.scriptPropertyWrites += [...text.matchAll(/\.\s*style\s*\.\s*(?:setProperty\s*\(|[\w$]+\s*=(?!=))/g)]
      .filter(match => !/cssText\s*=/.test(match[0])).length;
    needsContextReview = true;
    const part = /^\s*window\.FamilyParts\.register\(("[\w-]+"),([\s\S]*)\);\s*$/.exec(text);
    if (part) {
      partValue(JSON.parse(part[2]));
      return;
    }
    const declaration = /^\s*window\.FamilyParts\.declare\(([\s\S]*)\);\s*$/.exec(text);
    if (declaration) {
      JSON.parse(declaration[1]);
      return;
    }
    // A literal list of declarations cannot introduce a stylesheet rule or another script operation.
    const skeleton = text.replace(/^([ \t]*[\w$]+\.style\.cssText[ \t]*=[ \t]*)(['"])[a-zA-Z0-9:#%; .-]*\2;[ \t]*$/gm,'$1"";');
    if (skeleton.trim() && !/^[\w$]+\.style\.cssText\s*=\s*"";$/.test(skeleton.trim())) {
      programs.add(createHash('sha256').update(skeleton).digest('hex'));
    }
    if (!part && /createElement\s*\(\s*['"]style['"]|new\s+CSSStyleSheet\b|\.insertRule\s*\(|<style[\s>]/i.test(text)) {
      throw new ScriptGeneratedStylesheetError('script-generated stylesheet requires a condition census');
    }
  }
  let records;
  if (extension === '.css') {
    population.stylesheets++;
    records = sheet(source);
  } else if (['.js','.mjs','.cjs'].includes(extension)) {
    population.scriptFiles++;
    script(source);
  } else {
    population[extension === '.svg' ? 'svgDocuments' : 'htmlDocuments']++;
    markup(source);
  }
  return { records, population, conditions: [...conditions], stylesheetAddresses, programs: [...programs], needsContextReview };
}
