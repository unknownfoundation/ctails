// The product tests supply a notice receiver at the browser presentation boundary.
export function withNoticeBinding(script) {
  return script.replace('const pageNotices = bindNotices(document);', 'const pageNotices = window.notices;');
}
