// Collect, from its rules: a seat plays a card it does not need from its hand and answers it. A right answer sends the card
// to the pile and the seat presses the deck for its top card; a wrong or late answer keeps the card for another question.
// A seat finishes when its hand fills its list of different services; a joker fills any one missing place.
// RULE SCOPE EARN FILE ASSERT TWIN DOUBLE DETERMINISM HONEST RUN
import assert from 'node:assert/strict';
import {describe,it} from 'node:test';
import {collect,collectProgress,collectStandings} from '../../../src/apps/cloudforest/lib/game-collect.mjs';
import {tableEngine} from '../../../src/apps/cloudforest/lib/table.mjs';
import {seeded} from '../../../src/family/lib/random.mjs';
import {tableSceneFor} from './scene-fixture.mjs';
import {card,makeSeats} from './fixtures.mjs';
import {hand,rule,shared} from './sheet-table.mjs';

const SEED=17;
const CLOCK_START=101;
const ANSWER_SECONDS=120;
const SERVICES=['birch','oak','fir','cedar','larch','alder','elm','ash','beech','maple','pine','yew'];
const AREAS=['one','two'];
const BANDS={simple:'low',middle:'court',hard:'ace'};
const QUESTIONS_PER_SERVICE=8;
const records=SERVICES.flatMap((service,index)=>Object.entries(BANDS).flatMap(([type,band])=>
  Array.from({length:QUESTIONS_PER_SERVICE},(_,question)=>card(service+'-'+type+'-'+question,{
    service,band,area:AREAS[index%AREAS.length],hasServiceIcon:true
  }))));
const settings=rule('collect');

function game({size=2,cards=records,seed=SEED}={}) {
  const engine=tableEngine({cards,areaOrder:AREAS,game:collect,rule:settings,shared,seeded,fingerprint:'collect'});
  const input={seed,tableId:'collect-test',now:CLOCK_START};
  let position=engine.start({game:'collect',seats:makeSeats(size),way:'aloud',answerSeconds:ANSWER_SECONDS,areas:AREAS},input);
  assert.ok(position.table,'the deal is admitted');
  const actions=type=>engine.legalActions(position.table).filter(action=>!type || action.type===type);
  function move(type,fields={},now=position.table.runningSince ?? CLOCK_START) {
    const action=actions(type).find(row=>Object.entries(fields).every(([key,value])=>row[key]===value));
    assert.ok(action,'expected legal '+type+' '+JSON.stringify(fields));
    position=engine.step(position.table,{...action,tableId:input.tableId,revision:position.table.revision,now});
    return position.table;
  }
  function answer(outcome) {
    if (outcome==='late') return move('clock',{},position.table.runningSince+position.table.answerLeftMs);
    move('show');
    return move('mark',{outcome});
  }
  return {engine,actions,move,answer,get table(){return position.table;},get events(){return position.events;}};
}

// plays the mover's first card and answers it, and returns the card played
function playAndAnswer(match,outcome) {
  const [first]=match.actions('play');
  match.move('play',{id:first.id});
  match.answer(outcome);
  match.move('next');
  return first.id;
}

describe('Collect',()=>{
  it('deals every seat a list of five different services and a hand at random from one shuffled deck of every list\'s cards and the jokers',()=>{
    const match=game({size:2});
    const {table}=match;
    const {fixedListEntries,handSize,entryCopies,spareCardsPerSeat,jokerCount}=table.rules.game;
    const all=Object.keys(table.cardPlaces).map(id=>table.cardPlaces[id]);
    assert.equal(all.length,table.seats.length*(fixedListEntries*entryCopies+spareCardsPerSeat)+jokerCount);
    const listed=new Set(table.seats.flatMap(({id})=>table.collect.aims[id]));
    assert.equal(all.filter(place=>place.kind!=='joker' && !listed.has(place.service)).length,table.seats.length*spareCardsPerSeat,'every seat brings its spare cards');
    assert.equal(all.filter(place=>place.kind==='joker').length,jokerCount);
    for (const {id} of table.seats) {
      const list=table.collect.aims[id];
      assert.equal(list.length,fixedListEntries);
      assert.equal(new Set(list).size,fixedListEntries,'a list holds different services');
      assert.equal(hand(table,id).length,handSize);
      assert.equal(match.engine.validate(table),true);
      for (const service of list) assert.equal(all.filter(place=>place.service===service).length,entryCopies,service);
    }
    // the hands are dealt at random: across seeds, a seat's opening holds different counts of its own list's services
    const counts=new Set();
    for (let seed=1;seed<=12;seed++) {
      const other=game({size:2,seed}).table;
      const [seat]=other.seats.map(({id})=>id);
      counts.add(hand(other,seat).filter(card=>other.collect.aims[seat].includes(other.cardPlaces[card].service)).length);
    }
    assert.ok(counts.size>1,'every opening hand held the same number of its own services: '+[...counts]);
  });

  it('offers the mover every card of its own hand to play, and no other source',()=>{
    const match=game();
    const {table}=match;
    // the covers and the clock are the table's own; of the game's actions, only plays are offered
    const covers=new Set(['pause','hide','sleep','leave','clock']);
    assert.deepEqual(match.actions().map(action=>action.type).filter(type=>!covers.has(type)),Array(table.rules.game.handSize).fill('play'));
    assert.deepEqual(match.actions('play').map(action=>action.id).sort(),[...hand(table,table.turnSeat)].sort());
  });

  it('keeps a played card in the hand while its question about another service is open',()=>{
    const match=game();
    const mover=match.table.turnSeat;
    const [first]=match.actions('play');
    match.move('play',{id:first.id});
    const {table}=match;
    assert.ok(hand(table,mover).includes(first.id));
    assert.equal(table.question.placeId,first.id);
    const asked=table.ledger.questions[table.question.id];
    assert.notEqual(asked.service,table.cardPlaces[first.id].service);
  });

  it('sends a card answered right to the pile, owes the deck\'s top with the arrow and the light on the deck, then passes the turn',()=>{
    const match=game();
    const mover=match.table.turnSeat;
    const top=match.table.zones.deck[0];
    const played=playAndAnswer(match,'right');
    let {table}=match;
    assert.equal(table.phase,'owing');
    assert.ok(!hand(table,mover).includes(played));
    assert.equal(table.zones.pile.at(-1),played);
    assert.equal(hand(table,mover).length,table.rules.game.handSize-1);
    assert.deepEqual(match.actions().filter(action=>action.type==='draw').length,1);
    const scene=tableSceneFor(table,match.engine.legalActions(table),match.events);
    assert.equal(scene.deckArrow,true);
    assert.equal(scene.lights.deck,true);
    match.move('draw');
    table=match.table;
    assert.ok(hand(table,mover).includes(top));
    assert.equal(hand(table,mover).length,table.rules.game.handSize);
    assert.notEqual(table.turnSeat,mover);
  });

  for (const outcome of ['wrong','late']) {
    it('keeps a card answered '+outcome+' in the hand, burns the deck\'s top so the decks still run out, and passes the turn',()=>{
      const match=game();
      const mover=match.table.turnSeat;
      const [top,...rest]=match.table.zones.deck;
      const held=[...hand(match.table,mover)];
      const played=playAndAnswer(match,outcome);
      const {table}=match;
      assert.ok(hand(table,mover).includes(played));
      assert.deepEqual(hand(table,mover),held);
      assert.deepEqual(table.zones.deck,rest);
      assert.deepEqual(table.zones.pile,[top]);
      assert.notEqual(table.turnSeat,mover);
    });
  }

  it('asks another question when a missed card is played again',()=>{
    const match=game({size:2});
    const mover=match.table.turnSeat;
    const [first]=match.actions('play');
    match.move('play',{id:first.id});
    const asked=match.table.question.id;
    match.answer('wrong');
    match.move('next');
    const other=match.actions('play')[0];
    match.move('play',{id:other.id});
    match.answer('wrong');
    match.move('next');
    assert.equal(match.table.turnSeat,mover);
    match.move('play',{id:first.id});
    assert.notEqual(match.table.question.id,asked);
  });

  it('lets a joker fill any one missing place, and only one',()=>{
    const joker={kind:'joker'};
    assert.deepEqual(collectProgress(['a','b','c'],[{service:'a'},joker]),[true,true,false]);
    assert.deepEqual(collectProgress(['a','b','c'],[joker,joker,{service:'c'}]),[true,true,true]);
    assert.deepEqual(collectProgress(['a','b','c'],[{service:'x'}]),[false,false,false]);
  });

  it('finishes the seat whose drawn card fills its list, lets the seats before the starter\'s next turn play, then ranks by places filled and right answers',()=>{
    const match=game({size:3});
    const {table}=match;
    const mover=table.turnSeat;
    const list=table.collect.aims[mover];
    // the mover holds four of its five services and the deck's top is the fifth
    const held=hand(table,mover);
    const missing=list[4];
    held.slice(0,4).forEach((id,index)=>{ table.cardPlaces[id]={...table.cardPlaces[id],service:list[index],kind:'number'}; });
    held.slice(4).forEach(id=>{ table.cardPlaces[id]={...table.cardPlaces[id],service:'pine',kind:'number'}; });
    const top=table.zones.deck[0];
    table.cardPlaces[top]={...table.cardPlaces[top],service:missing,kind:'number'};
    match.move('play',{id:held[4]});
    match.answer('right');
    match.move('next');
    match.move('draw');
    assert.deepEqual(match.table.finishingRound.reached,[mover]);
    while (!match.table.endReason) playAndAnswer(match,'wrong');
    assert.equal(match.table.endReason,'list-met');
    const report=match.table.report.places;
    assert.equal(report.find(row=>row.seat===mover).place,1);
    const standings=collectStandings(match.table);
    assert.equal(standings.find(row=>row.seat===mover).keys[0],list.length);
  });

  for (const outcome of ['right','wrong']) {
    it('ends at a table that always answers '+outcome+', by a list met or by the last deck running out',()=>{
      const match=game({size:2});
      let turns=0;
      while (!match.table.endReason && turns<2000) {
        if (match.table.phase==='owing') match.move('draw');
        else playAndAnswer(match,outcome);
        turns++;
      }
      // a table that never answers right fills no list, so only the decks can end it
      if (outcome==='wrong') assert.equal(match.table.endReason,'decks-spent');
      else assert.ok(['list-met','decks-spent'].includes(match.table.endReason),String(match.table.endReason));
      assert.equal(match.table.report.places.length,2);
    });
  }

  it('refuses a table whose hand lost a card outside the deck\'s owed press',()=>{
    const match=game();
    const {table}=match;
    const broken=structuredClone(table);
    broken.zones.pile.push(broken.zones['hand:'+broken.turnSeat].pop());
    assert.equal(match.engine.validate(table),true);
    assert.equal(match.engine.validate(broken),false);
  });
});
