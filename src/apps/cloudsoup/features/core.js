  // ---------- the core: what the other parts use (the page's elements, the tokens read as px and ms) ----------
  // the hooks more than one part of the script queries: the script is one bundle, and its core holds what the parts share
  var RESULTS = '#results';
  var ABOUT_OPEN = '.about-open';
  var INERT = '[inert]';
  var GO_AA = '.go-aa';
  var GROUP_SQUARE = '.ov-grp';
  var LINK = 'a[href]';
  var OV_SVC = '.ov-svc';
  var VIEWS_SEL = '.overview, article.soup-svc';
  var MARKS = '.marks', ROW_BUTTON = '.row-btn';
  var PANEL = '.panel, .source-list li[data-kind="cost"]';
  var ROW_HEADS = '.row-btn, h2, h3, h4';
  var TFRAME = '.tframe';
  var A_OV_NAME = 'a.ov-name';
  // the view's name: a card's page's h1, an area's plate's h2
  var VIEW_NAME = 'h1, h2';
  var d = document, root = d.documentElement;
  // A page the reader comes back to (Back, Forward, a reload) stands where the browser restores it; landing at the top
  // or at the target of the address is for a page opened anew, and would undo the restoring.
  var RETURNING_TYPES = ['back_forward', 'reload'];
  var navigation = performance.getEntriesByType('navigation')[0];
  var returning = !!navigation && RETURNING_TYPES.indexOf(navigation.type) !== -1;
  var $ = function (s, el) { return (el || d).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || d).querySelectorAll(s)); };

  // a token, read as px or ms
  var css = function (name) { return getComputedStyle(root).getPropertyValue(name).trim(); };
  var px = function (name) {
    var v = css(name), n = parseFloat(v);
    return /rem$/.test(v) ? n * parseFloat(getComputedStyle(root).fontSize) : n;
  };
  var familyBar = $('.fam');
  var main = $('#main'), side = $('#side'), bar = $('#bar'), topbar = $('#topbar'), foot = $('#foot');
  var servB = $('#services');
  var search = $('#search'), find = $('#find'), results = $(RESULTS), searchOpenB = $('#search-open'), closeB = $('#search-close');
  var drop = $('#drop'), found = $('#found'), searchStatus = $('#search-status'), empty = $('#empty'), emptyWord = $('#empty-word'), clearB = $('#find-clear'), noCards = $('#no-cards');
  // An area, a card or the Terms page supplies the current view.
  var view = $(VIEWS_SEL, main);
  var narrow = window.matchMedia(getComputedStyle(d.documentElement).getPropertyValue('--q-narrow').trim());
  var drawerOpen = false, searchOpen = false;

  var mast = $('#mast'), mastSide = $('.side-top'), mastTop = $('.top-mast'), slot = $('.search-slot'), app = $('.app');
  var selecting = function () { var s = window.getSelection && window.getSelection(); return !!(s && s.toString()); };

  // the element of the view an anchor names: a thing inside the view; none for no anchor, the view itself or a thing
  // the view does not hold
  function resolve(hash) {
    var id = fragmentId(hash);
    var el = id ? d.getElementById(id) : null;
    return el && el !== view && view.contains(el) ? el : null;
  }
  // focus moved by the script: no ring ([data-quiet] in the stylesheet) until the element loses it
  function focusQuiet(el) {
    if (!el) return;
    if (!el.hasAttribute('tabindex') && !el.matches('a[href], button, summary, input')) el.setAttribute('tabindex', '-1');
    el.setAttribute('data-quiet', '');
    el.addEventListener('blur', function off() { el.removeAttribute('data-quiet'); el.removeEventListener('blur', off); });
    el.focus({ preventScroll: true });
  }
  function jumpFocus(target) {
    var section = target.classList.contains('section-alias') ? target.parentElement : target;
    focusQuiet($(ROW_HEADS, section) || section);
  }
  var inField = function (el) { return !!(el && el.closest && el.closest('input, textarea, select, [contenteditable]')); };
