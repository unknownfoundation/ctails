// The product tests supply a notice receiver at the browser presentation boundary.
export function withNoticeBinding(script) {
  return script.replace('const familyNotices = bindNotices(document);', 'const familyNotices = window.notices;');
}
