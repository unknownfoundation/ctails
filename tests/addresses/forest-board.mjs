// The accepted Forest board's dimensions and live controls at each review address.
import { assertActionPositions, readActionPositions } from '../lib/action-positions.mjs';
const RULE_CARD_PHONE_WIDTH = 36;
const RULE_CARD_DESKTOP_WIDTH = 48;
const RULE_SHEET_DESKTOP_WIDTH = 720;

const PHONE_WIDTH = 360;
const DESKTOP_WIDTH = 1440;
const MAX_SEATS = 4;
const CROW_OUTLINE = "M8 20C13 17 22 13.5 32 12C38 10 46 9 52 9.5C56 10 58.5 12.5 59 16C60 23 63.5 30 66.5 37C71.5 46 76 55 76 65L88 89L80 93L66 79.5C62 80 57 81 54.5 83.5C53.5 85.5 52.5 86 51 86L47.5 86C45.5 86 44.5 84.5 44 83C43.5 81 42.5 79.5 41.5 78.5C35 74 30.5 65 29.5 55C28.5 45 30 37 34 31C35 29.5 35.5 28 35 27C27 26 17 23.5 8 20Z";
const CROW_FACE_SIZES = [136,96,80];
const CROW_ART_SHARE = .62;
const CROW_MARK_SIZE = {360:24,1440:32};
const FLASH_BOARD_SIZE = 20;
const OWL_LINE_WIDTH = 264;
const RULE_FACE_COUNTS = {'last-card':5,ladder:3,flash:4,collect:1};
const LEAVE_ACTIONS = 3;
const CROW_CIRCLES = 5;
const LANTERN_LIGHTS = [190,116,110,70,.22,.34,.18,.26];
const SIDE_EDGES = [24,1416,24,1416];
const SERVICE_SHARE = 0.28;
const RIM_SHARE = 0.05;
const INDEX_GAP = 3;
const ICON_LEAN_ROOM = 4;
const COLLECT_COUNT = 7;
const COLLECT_WIDTH = 96;
const PHONE_RAIL = 336;
const PHONE_STEP = 40;
const SUIT_WINDOW = 324;
const SUIT_COUNT = 4;
const SUIT_KEY = 64;
const SUIT_GAP = 12;
const RULE_PHONE_WIDTH = 328;
// the pool of light is the hand's row of cards, enlarged by half in width and in height
const SPOTLIGHT_SHARE = 1.5;
const SCORE_RAIL_HEIGHT = 32;
const OWL_WIDE = 112;
const OWL_PHONE = 88;
const OWL_CLEAR = 32;
const BOARD_WIDTHS = [PHONE_WIDTH, DESKTOP_WIDTH];

const REQUIRED_BOARD_OBSERVATIONS = {
  'cloudforest/deck.html': ['T.10','T.23'],
  'cloudforest/index.html?state=choose': ['F05 T.01','T.08','F03 T.12'],
  'cloudforest/index.html?state=choose&seats=2': ['F05 T.01','T.08'],
  'cloudforest/index.html?state=choose&seats=3': ['F05 T.01','T.08'],
  'cloudforest/index.html?state=joker-ready': ['F03 T.12'],
  'cloudforest/index.html?game=ladder&state=choose': ['F03 T.12'],
  'cloudforest/index.html?state=suit': ['T.10','T.11','T.12'],
  'cloudforest/index.html?state=played': ['T.27'],
  'cloudforest/index.html?screen=rules': ['F06 T.14'],
  'cloudforest/index.html?rules=flash': ['F06 T.14'],
  'cloudforest/index.html?rules=ladder': ['F06 T.14'],
  'cloudforest/index.html?rules=collect': ['F06 T.14'],
  'cloudforest/index.html?state=abandon': ['F04 F08 T.22'],
  'cloudforest/index.html?screen=end&ceremony=1': ['T.13'],
  'cloudforest/index.html?state=paused': ['T.15','T.18','T.19','T.21'],
};

export const FOREST_BOARD = Object.freeze({
  phone: PHONE_WIDTH, maxSeats: MAX_SEATS, crowCircles: CROW_CIRCLES, crowOutline: CROW_OUTLINE, crowFaceSizes: CROW_FACE_SIZES, crowArtShare: CROW_ART_SHARE, lights: LANTERN_LIGHTS, sideEdges: SIDE_EDGES,
  serviceShare: SERVICE_SHARE, rimShare: RIM_SHARE, indexGap: INDEX_GAP, iconLeanRoom: ICON_LEAN_ROOM,
  collectCount: COLLECT_COUNT, collectWidth: COLLECT_WIDTH, phoneRail: PHONE_RAIL, phoneStep: PHONE_STEP,
  crowMarks:CROW_MARK_SIZE, flashSlots:FLASH_BOARD_SIZE, lineWidth:OWL_LINE_WIDTH, ruleFaces:RULE_FACE_COUNTS, leaveActions:LEAVE_ACTIONS,
  suitWindow: SUIT_WINDOW, suitCount: SUIT_COUNT, suitKey: SUIT_KEY, suitGap: SUIT_GAP,
  rulesPhone: RULE_PHONE_WIDTH, rulesDesktop: RULE_SHEET_DESKTOP_WIDTH,
  ruleCardPhone: RULE_CARD_PHONE_WIDTH, ruleCardDesktop: RULE_CARD_DESKTOP_WIDTH,
  spotlightShare: SPOTLIGHT_SHARE, scoreRailHeight: SCORE_RAIL_HEIGHT, owlWide: OWL_WIDE, owlPhone: OWL_PHONE, owlClear: OWL_CLEAR,
});

export function forestBoardMeasures(address, board) {
  const query = new URL(address, location.href).searchParams;
  const state = query.get('state');
  const game = query.get('game') ?? query.get('rules') ?? 'last-card';
  const screen = query.get('screen');
  const phone = innerWidth === board.phone;
  const seatCount = Number(query.get('seats') ?? board.maxSeats);
  const rows = [];
  const check = (id, holds, measured) => rows.push({id, holds: Boolean(holds), measured});
  const find = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const box = element => element.getBoundingClientRect();
  const rect = selector => box(find(selector));
  const style = (selector, pseudo) => getComputedStyle(find(selector), pseudo);
  const near = (first, second) => Math.abs(first-second) <= 1;
  const alpha = color => Number(/(?:\/|,)\s*([.\d]+)\s*\)$/.exec(color)?.[1]);
  const visible = node => node.checkVisibility({visibilityProperty:true});
  const centreX = bounds => bounds.left + bounds.width/2;
  const centreY = bounds => bounds.top + bounds.height/2;

  if (address.endsWith('deck.html')) {
    const crow = find('#gi-crow');
    const mark = rect('.joker-picture:has(use[href="#gi-crow"])');
    const outline = crow?.querySelector('path[fill="currentColor"]')?.getAttribute('d');
    check('T.10', outline === board.crowOutline && crow.getAttribute('viewBox') === '0 0 100 100' &&
      crow.querySelectorAll('circle').length === board.crowCircles && mark.width === board.crowMarks[innerWidth] && mark.width === mark.height,
    {outline,mark:[mark.width,mark.height]});
    check('T.23', crow && !document.documentElement.innerHTML.includes('bird'+'-profile'),
      [...document.querySelectorAll('[id^="gi-"]')].map(symbol => symbol.id).filter(id => /crow|bird/.test(id)));
    return rows;
  }
  if (game === 'last-card' && state === 'choose' && !query.has('turn')) {
    const outer = rect('.glow');
    const inner = style('.glow','::before');
    const shade = find('.shade-ground') ? style('.shade-ground').fill : style('.table','::before').backgroundColor;
    const spot = style('.turn-light');
    const light = [outer.width,outer.height,parseFloat(inner.width),parseFloat(inner.height),
      alpha(style('.glow').backgroundColor),alpha(inner.backgroundColor),alpha(spot.backgroundColor),alpha(shade)];
    const spotlight = rect('.turn-light');
    const cards = all('.seat.is-turn .hand .card').filter(visible).map(box);
    const hand = rect('.seat.is-turn .hand');
    const handCentre = cards.length && (Math.min(...cards.map(card=>card.top)) + Math.max(...cards.map(card=>card.bottom)))/2;
    const cardHeight = find('.seat.is-turn .hand .card').offsetHeight;
    check('F05 T.01', cards.length > 1 && near(spotlight.width,hand.width * board.spotlightShare) &&
      near(spotlight.height,cardHeight * board.spotlightShare) && near(centreY(spotlight),handCentre),
    {seatCount, spot:[spotlight.width,spotlight.height,centreY(spotlight)], hand:[hand.width,cardHeight], handCentre});
    check('T.01', light.every((value,index) => Math.abs(value-board.lights[index]) < .02), light);
    const dim = find('.seat.is-turn .pick:not(:has([data-playable])) .card:has(.caption)');
    const layers = dim && [getComputedStyle(dim,'::after').opacity,getComputedStyle(dim,'::after').zIndex,
      getComputedStyle(dim.querySelector('.caption')).zIndex];
    check('T.02', layers && layers[0]==='1' && Number(layers[1]) < Number(layers[2]), layers);
    const hedgehog = find('.c-hedgehog');
    const cloud = hedgehog.querySelector('.hog-cloud');
    const hog = hedgehog.querySelector('.hog-drawing');
    const cloudOffset = cloud && hog ? centreX(box(cloud))-centreX(box(hog)) : null;
    check('T.03', cloudOffset !== null && near(cloudOffset,0) && !hedgehog.querySelector('.c-ground') &&
      getComputedStyle(hog).filter.includes('drop-shadow'), cloudOffset);
    if (!phone && seatCount === board.maxSeats) {
      const left = rect('.seat[data-place="left"] .hand');
      const right = rect('.seat[data-place="right"] .hand');
      const edges = [left.left,right.right,rect('.seat[data-place="left"] .plate').left,rect('.seat[data-place="right"] .plate').right];
      check('T.07', edges.every((edge,index) => near(edge,board.sideEdges[index])), edges);
    }
    const mark = find('.pile .follow-mark')?.getBoundingClientRect();
    const pile = rect('.pile-stack');
    const left = rect('.deck .deck-left');
    const front = rect('.deck .stack .cb:nth-child(3)');
    check('T.08', !find('.deck .sp-suit') && (!mark || mark.left>=pile.left && mark.top>=pile.top && mark.right<=pile.right && mark.bottom<=pile.bottom) &&
      left.left>=front.left && left.right<=front.right && left.top>=front.top && left.bottom<=front.bottom, {mark,pile,left,front});
  }
  if (game === 'collect' && ['ready','exchanged'].includes(state)) {
    const aim = find('.collect-aim > li .ib');
    const matched = find('.collect-aim [data-matched]');
    const open = find('.collect-aim > li:not([data-matched])');
    const bar = matched && getComputedStyle(matched,'::after');
    const aimMeasure = [box(aim).width,getComputedStyle(aim).backgroundColor,bar?.height,bar?.marginTop,bar?.marginLeft,bar?.marginRight,
      open && getComputedStyle(open,'::after').content];
    if (state==='exchanged') check('T.04', aimMeasure.join('|') === '24|rgba(0, 0, 0, 0)|3px|7px|2px|2px|none', aimMeasure);
    const faces = all('.seat .collect-face:has([data-caption="service"])').filter(visible);
    const icons = faces.map(face => {
      const caption = face.querySelector('.caption');
      const icon = caption.querySelector('.ib');
      const {left,bottom} = getComputedStyle(caption);
      const slot = face.closest('.hand > li');
      const covered = Boolean(slot?.matches(':not(:nth-last-child(1 of :not(.gone,.drawn)))'));
      const step = covered ? parseFloat(getComputedStyle(slot.parentElement).getPropertyValue('--row-step')) : null;
      return [face.offsetWidth,icon.offsetWidth,parseFloat(left),parseFloat(bottom),face.querySelectorAll('.ib').length,step];
    });
    check('T.05', icons.length && icons.every(([width,icon,left,bottom,count,step]) => {
      const inset = width*board.rimShare+board.indexGap;
      const expectedIcon = step === null ? width*board.serviceShare : Math.min(width*board.serviceShare,step-inset-board.iconLeanRoom);
      return near(icon,expectedIcon) && near(left,inset) && near(bottom,inset) && count===1;
    }), icons.slice(0,board.collectCount));
    if (phone && state==='ready') {
      const hand = find('.seat.is-turn .hand');
      const cards = [...hand.children].map(box);
      const steps = cards.slice(1).map((card,index)=>card.left-cards[index].left);
      check('T.06', cards.length===board.collectCount && cards.every(card=>near(card.width,board.collectWidth) && near(card.top,cards[0].top)) &&
        steps.every(step=>near(step,board.phoneStep)) && hand.clientWidth===board.phoneRail && hand.scrollWidth===board.phoneRail,
      {count:cards.length,width:cards[0]?.width,steps,lane:hand.clientWidth,scroll:hand.scrollWidth});
    }
  }
  if (phone && game==='flash' && state==='pick') {
    const slots = all('.flash-board > li').filter(visible);
    check('Z.01', slots.length>=board.flashSlots && !all('.seat .hand').some(visible),{slots:slots.length});
  }
  if (phone && (state==='choose' || game==='collect' && state==='ready')) {
    const hand = find('.seat.is-turn .hand');
    const cards = [...hand.children].filter(visible).map(box);
    const step = style('.hand').getPropertyValue('--phone-hand-step').trim();
    check('Z.01', step==='2.5rem' && cards.length>=2 && cards.slice(1).every((card,index)=>near(card.left-cards[index].left,board.phoneStep)), [step,cards.length]);
  }
  if ((['choose','draw','suit','joker-ready'].includes(state) && game==='last-card') ||
      game==='ladder' && state==='choose') {
    const line = find('.owl-line');
    const portrait = line?.querySelector('img');
    const actor = find('.seat[aria-current="true"] .plate img');
    const lineBox = box(line);
    const prompt = find('.owl-prompt')?.textContent;
    const cue = line?.querySelector('.suit-sign');
    const pileCue = find('.top-card .follow-mark .suit-sign, .top-card .corner .sign');
    const rung = line?.querySelector('.owl-rung');
    const joker = line?.querySelector('.owl-joker use')?.getAttribute('href');
    const playableJokers = all('.seat.is-turn .hand [data-playable][data-kind="joker"] use[href^="#gi-"]').map(use=>use.getAttribute('href'));
    const wantsSuit = state!=='suit' && game==='last-card' && pileCue?.checkVisibility({visibilityProperty:true});
    const words = line?.querySelector('.owl-words');
    const inside = words && box(words).right<=lineBox.right && box(words).height<board.scoreRailHeight;
    check('F03 T.12', lineBox.width>0 && lineBox.width<=board.lineWidth && portrait?.getAttribute('src')===actor?.getAttribute('src') &&
      portrait?.checkVisibility() && inside && (game==='ladder' ? !rung && !/Rung \d/.test(line.textContent) :
        (!wantsSuit || cue?.dataset.suit && cue.dataset.suit===pileCue.dataset.suit)) &&
      (!playableJokers.length || !wantsSuit || playableJokers.includes(joker)) &&
      (state!=='joker-ready' || playableJokers.length>0 && Boolean(joker)) && Boolean(prompt),
    {line:line?.textContent, portrait:portrait?.getAttribute('src'), actor:actor?.getAttribute('src'), prompt,width:lineBox.width,joker,playableJokers});
  }
  if (state === 'suit') {
    const face = find('.card:has(use[href="#gi-crow"])');
    const sizes = board.crowFaceSizes.map(width=>{
      const clone = face.cloneNode(true);
      clone.style.cssText = '--cw:'+width+'px; width:'+width+'px; position:absolute;';
      document.body.append(clone);
      const art = clone.querySelector('.art');
      const bounds = [box(clone).width,box(art).width,box(art).height];
      clone.remove();
      return bounds;
    });
    check('T.10',sizes.every(([card,width,height],index)=>near(card,board.crowFaceSizes[index]) &&
      near(width,card*board.crowArtShare) && near(width,height)),sizes);
    const window = rect('.name-suit');
    const keys = all('.suits button').map(box);
    const colors = all('.suits button > span').map(node=>getComputedStyle(node).backgroundColor);
    check('T.11', near(window.width,board.suitWindow) && near(centreX(window),innerWidth/2) && near(centreY(window),innerHeight/2) &&
      keys.length===board.suitCount && keys.every((key,index)=>near(key.width,board.suitKey) && near(key.height,board.suitKey) && (!index || near(key.left-keys[index-1].right,board.suitGap))) &&
      new Set(colors).size===board.suitCount && !find('.name-suit footer'),
    {window:[window.width,centreX(window),centreY(window)],keys:keys.map(key=>[key.width,key.height]),colors});
    const line = find('.owl-line') ?? find('.owl-prompt');
    check('T.12', ['Your call, pick a suit','Pick the next suit'].includes(line.querySelector('.owl-words')?.textContent.trim() ?? line.textContent.trim()),line.textContent.trim());
  }
  if (state === 'played') {
    const overlay = style('.table','::after');
    const shadow = style('.question-window').boxShadow;
    check('T.27', overlay.content==='none' && shadow.includes('12px 12px'),[overlay.content,shadow]);
  }
  if (screen === 'end' && game==='last-card') {
    const first = rect('.end-seat[data-place="1"]');
    const places = rect('.end-places');
    const actions = all('.end .family-sheet-actions .btn');
    const labels = actions.map(action=>action.textContent.trim());
    const tops = actions.map(action=>box(action).top);
    const order = all('.end-seat').sort((left,right) => phone ? box(left).top-box(right).top : box(left).left-box(right).left);
    const firstIndex = order.findIndex(seat=>seat.dataset.place==='1');
    if (phone) {
      const stump = rect('.end-seat[data-place="1"] .end-figure');
      check('F07 T.13', near(places.width,board.rulesPhone) && stump.width > 0 && stump.bottom <= rect('.end-seat-name').top,
        {listWidth:places.width,stump:[stump.width,stump.height,stump.bottom]});
    }
    check('T.13', (phone ? firstIndex===0 : firstIndex===Math.floor(order.length/2)) &&
      labels.join('|')==='New game|Play again' && near(...tops) && actions[0].classList.contains('btn-leave'),
    {winner:[centreX(first),first.top],places:[centreX(places),places.top],labels,tops,order:order.map(seat=>seat.dataset.place)});
  }
  if ((screen === 'rules' || query.has('rules')) && find('#rules[open]')) {
    const body = find('.r-body');
    const faces = all('.r-body .rule-picture .card');
    const footer = rect('.r-foot');
    const scroll = body.scrollHeight-body.clientHeight;
    body.scrollTop = body.scrollHeight;
    const still = near(footer.top,rect('.r-foot').top);
    body.scrollTop = 0;
    const cardWidth = phone ? board.ruleCardPhone : board.ruleCardDesktop;
    check('F06 T.14', faces.length >= board.ruleFaces[game] && faces.every(face=>near(box(face).width,cardWidth)) &&
      near(rect('#rules').width,phone ? board.rulesPhone : board.rulesDesktop) && scroll>0 && still,
    {width:rect('#rules').width,faces:faces.length,scroll,still});
  }
  if (state === 'paused') {
    const owl = find('.pause-owl');
    const clock = find('#cover .game-elapsed');
    const clear = owl?.closest('.pause-art');
    const bubble = find('.pause-bubble');
    const expected = phone ? board.owlPhone : board.owlWide;
    const dimensions = [owl && box(owl).width,clear && box(clear).width,clock?.textContent];
    check('T.15', owl && near(dimensions[0],expected) && near(dimensions[1],expected+2*board.owlClear) &&
      clock?.textContent && !clock.hasAttribute('data-running'), dimensions);
    check('T.18', bubble && style('.pause-bubble').position==='absolute' && bubble.parentElement===clear,
      bubble && style('.pause-bubble').position);
    const actions = all('#cover .pause-actions button').map(button=>button.textContent.trim());
    check('T.19', owl && all('#cover button').length===actions.length+1 && all('#cover button').includes(owl) &&
      actions.join('|')==='Play on|Rules|End game',actions);
    const line = find('.cover-owl')?.textContent.trim();
    check('T.21', line?.includes('Play on') && find('#pause .w-play').textContent.trim()==='Play on',line);
  }
  if (state === 'abandon') {
    const actions = all('#leave .family-sheet-actions > *').filter(visible);
    const boxes = actions.map(box);
    const labels = actions.map(action=>action.textContent.trim());
    const oneLine = actions.every(action=>{
      const text = document.createRange();
      const bounds = box(action);
      const walker = document.createTreeWalker(action,NodeFilter.SHOW_TEXT);
      const lines = [];
      while (walker.nextNode()) {
        if (!walker.currentNode.textContent.trim()) continue;
        text.selectNodeContents(walker.currentNode);
        lines.push(...[...text.getClientRects()].filter(rect=>rect.width));
      }
      return lines.length>0 && lines.every(rect=>near(rect.top,lines[0].top) &&
        rect.left>=bounds.left-1 && rect.right<=bounds.right+1);
    });
    check('F04 F08 T.22', labels.join('|')==='Keep playing|Restart game|Leave' && oneLine,
      {labels,oneLine,boxes:boxes.map(bound=>[bound.left,bound.top,bound.width])});
  }
  return rows;
}

export async function forestBoardObservations(page, address, width) {
  if (!BOARD_WIDTHS.includes(width)) throw new Error('Unplanned Forest board width '+width);
  const rows = await page.read(forestBoardMeasures, address, FOREST_BOARD);
  const leave = rows.find(row=>row.id==='F04 F08 T.22');
  if (leave) {
    const positions = await page.read(readActionPositions, '#leave');
    try {
      assertActionPositions(positions, address, ['Keep playing','Restart game','Leave']);
    } catch (error) {
      leave.holds = false;
      leave.measured.positions = positions;
      leave.measured.message = error.message;
    }
  }
  const expected = [...(REQUIRED_BOARD_OBSERVATIONS[address] ?? [])];
  if (width===PHONE_WIDTH && address==='cloudforest/index.html?screen=end&ceremony=1') expected.push('F07 T.13');
  if (width===PHONE_WIDTH && address==='cloudforest/index.html?game=flash&state=pick&seats=4') expected.push('Z.01');
  for (const id of expected) {
    if (rows.filter(row=>row.id===id).length!==1) rows.push({id,holds:false,measured:'Required observation missing or repeated'});
  }
  return rows;
}
