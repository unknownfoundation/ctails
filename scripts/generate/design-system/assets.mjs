// Inline the same repository resources that the rendered specimens request.
import { openSourceFiles } from '../../repository/source-files.mjs';
import { join, posix } from 'node:path';
import { renderScreenStyles, renderStyles } from '../../build/css.mjs';
import { escapeHtml as escape } from '../../build/escape.mjs';

const mediaTypes = { '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const dataAddress = (path, bytes) => {
  const type = mediaTypes[posix.extname(path)];
  if (!type) throw new Error(`Unknown asset format ${path}`);
  return `data:${type};base64,${bytes.toString('base64')}`;
};
const assetPath = (at, base) => {
  const path = posix.normalize(posix.join(posix.dirname(base), at));
  if (path.startsWith('family/animals/')) return path.replace('family/animals/', 'src/family/assets/animals/portraits/');
  if (/^family\/(icons|fonts|logos)\//.test(path)) return path.replace('family/', 'src/family/assets/');
  if (/^cloud[a-z]+\//.test(path)) return `src/apps/${path}`;
  throw new Error(`Unknown specimen asset ${at} from ${base}`);
};

function embeddedAssets(root) {
  const addresses = new Map();
  const fontsPath = 'src/family/assets/fonts';
  const fonts = openSourceFiles(root).readFile(join(root, fontsPath, 'fonts.css'), 'utf8').replace(/url\(([^)]+)\)/g, (_, file) =>
    `url(${dataAddress(file, openSourceFiles(root).readFile(join(root, fontsPath, file)))})`);
  const embed = (at, base) => {
    if (/^(?:data:|#)/i.test(at)) return at;
    const [file, fragment] = at.split('#');
    const path = assetPath(file, base);
    if (!addresses.has(path)) addresses.set(path, dataAddress(path, openSourceFiles(root).readFile(join(root, path))));
    return escape(`@asset:${path}${fragment ? '#' + fragment : ''}`);
  };
  const markup = (html, base) => html
    .replace(/\b(src)="([^"]+)"/g, (_, attr, at) => `${attr}="${embed(at, base)}"`)
    .replace(/(<use\b[^>]*\b(?:href|xlink:href)=)"([^"]+)"/g, (_, start, at) => `${start}"${embed(at, base)}"`);
  const styles = new Map();
  const stylesheet = site => {
    if (!styles.has(site)) {
      const { css, faults } = renderStyles(site, root);
      const manifest = JSON.parse(openSourceFiles(root).readFile(join(root, 'src/apps', site, 'build.json'), 'utf8'));
      const screens = renderScreenStyles(manifest, root).map(([, sheet]) => sheet);
      const complete = [css, ...screens].join('\n');
      if (faults.length) throw new Error(faults.join('\n'));
      const urls = [...complete.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)];
      const outside = urls.find(([, , url]) => !/^(?:data:|#)/i.test(url));
      if (outside) throw new Error(`The stylesheet for ${site} requests ${outside[2]}. Inline the repository asset before rendering`);
      styles.set(site, complete);
    }
    return styles.get(site);
  };
  const fontLicence = openSourceFiles(root).readFile(join(root, fontsPath, 'ofl.txt'), 'utf8');
  return { fonts, fontLicence, addresses, markup, stylesheet, styles };
}

export { embeddedAssets };
