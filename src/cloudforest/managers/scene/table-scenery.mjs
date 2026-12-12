// Scenery projects the fitted table into CSS coordinates.
import { TENTHS, PX, LAYOUT_PROPERTY_PREFIX, PLATE_BOX, handsOnPhone, positionHands, mover } from './seats.mjs';
import { $$, pageDocument, $, table, root } from '../../board-page.mjs';
import { REAR_CLOUD, TABLE_TITLE, PLATE, TABLE_CENTRE, TABLE_OWL_GROUP, CRITTER, HAND, HAND_CARD_ITEM, RETIRED_HAND_CARDS, OPENING_DEAL } from '../table/dom-hooks.mjs';
import { gameData, seats, narrow } from '../../game-tables.mjs';
import { readToken } from './token-reads.mjs';
import { CREATURE_OWL, CREATURE_HEDGEHOG, CREATURE_MUSHROOM } from '../../engine/game-vocabulary.mjs';
import { playing, playSeat, reviewing } from '../table/table-opening.mjs';
import { GAME } from '../../engine/offer.mjs';
import { reviewSetup } from '../setup/areas.mjs';

let light;
let orderSeatLights;

export function connectTableScenery({light: lightInput, orderSeatLights: orderSeatLightsInput}) {
  light = lightInput;
  orderSeatLights = orderSeatLightsInput;
}

  export let tableLayout;
  export function inPixels(value) { return Math.round(value * TENTHS) / TENTHS + PX; }
  function setLengths(el, lengths) {
    for (const [name, value] of Object.entries(lengths)) el.style.setProperty(LAYOUT_PROPERTY_PREFIX + name, inPixels(value));
  }
  function setBox(el, name, rect) {
    setLengths(el, { [name + '-x']: rect.x, [name + '-y']: rect.y, [name + '-w']: rect.width, [name + '-h']: rect.height });
  }
  // Keep the cloud drawings at their own proportions as the stump stretches.
  function fitStumpClouds(stump) {
    const matrix = stump.getScreenCTM();
    if (!matrix) return;
    const horizontal = Math.hypot(matrix.a, matrix.b), vertical = Math.hypot(matrix.c, matrix.d);
    if (horizontal <= 0 || vertical <= 0) return;
    const scale = horizontal / vertical;
    // Keep the correction outside the use element so its authored placement and the shadow move with it.
    for (const cloud of $$('.moss > g', stump)) {
      const {y, height} = cloud.getBBox();
      const centre = y + height / 2;
      const lift = 'translate(0 ' + centre * (1 - scale) + ') scale(1 ' + scale + ')';
      cloud.setAttribute('transform', lift);
      cloud.style.removeProperty('visibility');
      if (!cloud.querySelector(REAR_CLOUD)) continue;
      const across = clearCloudShift(cloud.getBoundingClientRect());
      if (across === null) cloud.style.visibility = 'hidden';
      else if (across) cloud.setAttribute('transform', 'translate(' + across / horizontal + ' 0) ' + lift);
    }
  }
  // the rear cloud sits midway between the title and the top plate, or is left out (null) where there is no room
  function clearCloudShift(cloud) {
    const words = [];
    const walk = pageDocument.createTreeWalker($(TABLE_TITLE, table), NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      if (!walk.currentNode.textContent.trim() || !walk.currentNode.parentElement.checkVisibility()) continue;
      const range = pageDocument.createRange();
      range.selectNodeContents(walk.currentNode);
      words.push(range.getBoundingClientRect());
    }
    const plate = $('.seat[data-place="top"]:not([hidden]) ' + PLATE, table)?.getBoundingClientRect();
    return findCloudShift(cloud,words,plate,gameData.layout.air);
  }
  function findCloudShift(cloud,words,plate,air) {
    const meets=box=>box.top<cloud.bottom && box.bottom>cloud.top;
    const start = Math.max(-Infinity, ...words.filter(meets).map(box => box.right + air));
    const end = plate && meets(plate) ? plate.left - air : Infinity;
    if (cloud.left >= start && cloud.right <= end) return 0;
    if (!Number.isFinite(start + end) || end - start < cloud.width) return null;
    return (start + end - cloud.left - cloud.right) / 2;
  }
  function clearTableLayout() {
    for (const el of [table, ...seats, $(TABLE_CENTRE, table), $(TABLE_OWL_GROUP,table), ...$$(CRITTER, table)]) {
      for (const name of [...el.style]) if (name.startsWith(LAYOUT_PROPERTY_PREFIX)) el.style.removeProperty(name);
    }
    for (const el of seats) {
      el.removeAttribute('data-place');
      const hand = $(HAND, el);
      hand.removeAttribute('data-hand-scroll');
      hand.tabIndex = 0;
    }
    for (const el of $$(CRITTER, table)) el.removeAttribute('data-left-out');
  }
  function applySeatPlace(el, seat) {
    el.dataset.place = seat.at;
    setBox(el, PLATE_BOX, seat.plate);
    if (!seat.row) return;
    const { x, y, width, cardWidth, step, exposedWidth, isScrolling } = seat.row;
    setLengths(el, { 'row-x': x, 'row-y': y, 'row-w': width, 'row-step': step,
      'hand-card-width': cardWidth, 'hand-exposed-width': exposedWidth });
    const hand = $(HAND, el);
    hand.toggleAttribute('data-hand-scroll', isScrolling);
    // a row that scrolls is a region a keyboard reaches; one that does not is only its cards
    hand.tabIndex = isScrolling ? 0 : -1;
  }
  export function measureStackedHand(hand) {
    const scrolls = hand.clientWidth > 0 && hand.scrollWidth > hand.clientWidth;
    hand.toggleAttribute('data-hand-scroll',scrolls);
    hand.tabIndex = scrolls ? 0 : -1;
  }
  export function bindHandRail(hand) {
    let pointer, pressX, pressLeft;
    hand.addEventListener('pointerdown',event=>{
      if (event.pointerType!=='mouse' || event.button!==0 || !hand.hasAttribute('data-hand-scroll')) return;
      pointer=event.pointerId;
      pressX=event.clientX;
      pressLeft=hand.scrollLeft;
    });
    hand.addEventListener('pointermove',event=>{
      if (pointer!==event.pointerId || !event.buttons) return;
      const distance=event.clientX-pressX;
      if (!hand.hasPointerCapture(pointer)) {
        const threshold=parseFloat(getComputedStyle(root).fontSize)*parseFloat(readToken('--s-2'));
        if (Math.abs(distance)<threshold) return;
        hand.setPointerCapture(pointer);
        hand.setAttribute('data-hand-drag','');
      }
      hand.scrollLeft=pressLeft-distance;
    });
    const release=()=>{
      pointer=undefined;
      hand.removeAttribute('data-hand-drag');
    };
    hand.addEventListener('pointerup',release);
    hand.addEventListener('pointercancel',release);
    hand.addEventListener('lostpointercapture',release);
    hand.addEventListener('dragstart',event=>{
      if (hand.hasAttribute('data-hand-scroll')) event.preventDefault();
    });
  }
  function applyCentre(layout) {
    const centre = $(TABLE_CENTRE, table);
    const objects = layout.centre;
    if (objects) {
      setBox(centre, 'deck', objects.deck);
      setBox(centre, 'lantern', objects.lantern);
      setBox(centre, 'pile', objects.pile);
      setLengths(centre, { 'label-h': gameData.layout.centre.labelHeight });
    }
    if (layout.board) {
      setBox(centre, 'board', layout.board);
      // the page lays the board's row from its rounded card and gap, so the row's width is summed from the same rounded parts:
      // a board rounded on its own can fall a tenth short of its cards and wrap the last of a row
      const rounded = value => Math.round(value * TENTHS) / TENTHS;
      const {columns, gap} = layout.board;
      setLengths(centre, { 'board-gap': gap, 'board-w': rounded(layout.cardWidth) * columns + rounded(gap) * (columns - 1) });
      table.style.setProperty('--flash-columns',layout.board.columns);
    }
  }
  function applyCreatures(layout) {
    for (const name of [CREATURE_OWL, CREATURE_HEDGEHOG, CREATURE_MUSHROOM]) {
      const el = $('.c-' + name, table), rect = layout.creatures[name];
      if (el.closest(TABLE_OWL_GROUP)) {
        el.toggleAttribute('data-left-out',!rect);
        if (rect) setLengths(el.closest(TABLE_OWL_GROUP), { 'critter-x': rect.x, 'critter-y': rect.y, 'critter-w': rect.width });
        continue;
      }
      el.toggleAttribute('data-left-out', !rect);
      if (rect) setLengths(el, { 'critter-x': rect.x, 'critter-y': rect.y, 'critter-w': rect.width });
    }
  }
  // the table's box also changes where its content grows (a phone), so the places follow the box and not the window alone
  let tableObserver;
  let measuredWidth;
  let measuredHeight;
  export function layOutTable() {
    const t = playing?.table;
    const box = table.getBoundingClientRect();
    if (!t || !t.rules.game.handSize && t.game !== GAME.flash || !box.width) return;
    measuredWidth=box.width;
    measuredHeight=box.height;
    const stump = $('.stump', table);
    if (!tableObserver && typeof ResizeObserver === 'function') {
      tableObserver = new ResizeObserver(() => {
        const current=table.getBoundingClientRect();
        if (current.width!==measuredWidth || current.height!==measuredHeight) layOutTable();
        else fitStumpClouds(stump);
      });
      tableObserver.observe(table);
      tableObserver.observe(stump);
    }
    if (handsOnPhone!==narrow.matches) positionHands(t,narrow.matches);
    const active = t.seats.map(row => row.id);
    const {findSeatsKey,layoutTable,seatMeasurements}=window.CTales.forestBoards.layout;
    const isStacked = narrow.matches || !gameData.layout.seatPlaces[findSeatsKey(active.length)];
    if (isStacked) {
      tableLayout = null;
      clearTableLayout();
    }
    // the seats' lengths below change the stump's size, so its clouds are fitted once the page has laid it out again
    requestAnimationFrame(() => fitStumpClouds(stump));
    if (t.game===GAME.flash) {
      const {phoneColumns,columns,phoneGap,gap}=gameData.layout.games.flash.board;
      table.style.setProperty('--flash-columns',isStacked ? phoneColumns : columns);
      table.style.setProperty('--flash-gap',inPixels(isStacked ? phoneGap : gap));
    }
    if (isStacked) {
      table.style.setProperty('--table-title-bottom',inPixels($(TABLE_TITLE,table).getBoundingClientRect().bottom+window.scrollY));
      const gameLayout=gameData.layout.games[t.game];
      const width=gameLayout?.board?.phoneCardWidth ?? gameLayout?.phoneCardWidth ?? gameData.layout.hand.phoneWidth;
      table.style.setProperty('--table-hand-width', inPixels(width));
      seats.filter(seat=>!seat.hidden).forEach(seat=>{ measureStackedHand($(HAND,seat)); });
      light();
      return;
    }
    const hands=active.map(id=>$$(HAND_CARD_ITEM,playSeat(id)).filter(li=>!li.matches(RETIRED_HAND_CARDS)));
    orderSeatLights(active);
    const options={game:t.game,seatCount:active.length,box:{width:box.width,height:box.height},
      // the opening deal lays every hand at the waiting size; the hand in turn grows when the lights come up after it
      turn:table.hasAttribute(OPENING_DEAL) ? -1 : active.indexOf(mover().dataset.p),counts:hands.map(hand=>hand.length),hands:hands.map(hand=>hand.map(li=>li.dataset.card)),screenClass:root.dataset.screenClass,
      boardPlaces:t.game===GAME.flash?t.zones.laid.length:undefined};
    tableLayout=layoutTable(gameData.layout,options);
    table.style.setProperty('--table-hand-width', inPixels(tableLayout.cardWidth));
    const placeSeats=()=>active.forEach((id,index)=>{ applySeatPlace(playSeat(id),tableLayout.seats[index]); });
    placeSeats();
    if (t.game!==GAME.flash && options.screenClass!==gameData.layout.screenBounds.tablet.name) {
      tableLayout=layoutTable(gameData.layout,{...options,...seatMeasurements(active.map(playSeat),hands)});
      placeSeats();
    }
    if ((reviewing || reviewSetup) && tableLayout.problems.length) console.warn('Table layout',tableLayout.problems);
    hands.forEach((hand,index)=>{ hand.forEach((li,i)=>{
      const pose=tableLayout.seats[index].row.poses[i];
      li.style.setProperty('--hand-turn',pose.rotate+'deg');
      setLengths(li,{'hand-shift':pose.dx,'hand-drop':pose.dy});
    }); });
    applyCentre(tableLayout);
    applyCreatures(tableLayout);
    light();
  }

export function initializeTableScenery() {
  tableLayout = null;
  tableObserver = null;
}

