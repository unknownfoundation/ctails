// Physical faces survive a shuffle. A question belongs to one stay in a hand.
import {JOKER_KIND_ID} from './deck-vocabulary.mjs';
import {cardPlace,dealOpeningHands} from './card-places.mjs';
import {shuffleCards} from '../../../apps/cloudforest/lib/draw-cards.mjs';
import {admitQuestions,nearestBandQuestions} from '../questions/question-ledger.mjs';

export function decksLeft(table) {
  return table.rules.game.deckRebuildLimit-table.rebuilds-Number(table.zones.deck.length===0);
}

export function bindQuestion(table,id,random) {
  const {ledger,cardQuestions,previouslyAnswered}=table;
  const questions=Object.values(ledger.questions);
  const uses=new Map(questions.map(({id})=>[id,0]));
  for(const attempt of ledger.attempts) uses.set(attempt.questionId,uses.get(attempt.questionId)+1);
  for(const bound of Object.values(cardQuestions)) uses.set(bound,uses.get(bound)+1);
  const minimum=Math.min(...uses.values());
  const available=questions.filter(question=>uses.get(question.id)===minimum);
  const nearest=nearestBandQuestions(available,table.cardPlaces[id],table.rules.game.answerBandsByType);
  const fresh=nearest.filter(question=>!previouslyAnswered.includes(question.id));
  const pool=fresh.length?fresh:nearest;
  cardQuestions[id]=pool[Math.floor(random()*pool.length)].id;
}

export function dealRankedDeck(table,play,{questions}) {
  const {shared,game}=table.rules;
  const deck=shared.deck;
  const ranks=Object.entries(deck.rankKinds).filter(([kind])=>kind!==JOKER_KIND_ID).flatMap(([,ranks])=>ranks);
  const faces=deck.playSuits.flatMap(suit=>ranks.map(rank=>({rank,suit})));
  for(const artId of deck.jokerPictureIds.slice(0,game.jokerCount??0)) faces.push({rank:deck.rankKinds.joker[0],artId});
  const places=faces.map((face,index)=>cardPlace({id:'place-'+index,...face},deck));
  table.cardPlaces=Object.fromEntries(places.map(place=>[place.id,place]));
  table.ledger=admitQuestions(questions.map(({id,area,band,rests_on})=>({id,area,band,rests_on})));
  const seats=table.seats.map(({id})=>id);
  const opening=dealOpeningHands({stock:shuffleCards(places.map(place=>place.id),play.random),seats,
    starter:table.starter,handSize:shared.handSize,
    ...(game.restrictOpeningHand && {allows:id=>table.cardPlaces[id].kind!==JOKER_KIND_ID})});
  table.zones={deck:opening.stock,pile:[]};
  for(const seat of seats) table.zones['hand:'+seat]=opening.hands[seat];
  for(const {placeId:id,seat} of opening.receipts){
    bindQuestion(table,id,play.random);
    play.emit('cardDealt',{id,seat});
  }
  for(const seat of seats) play.emit('dealt',{seat,ids:[...opening.hands[seat]]});
}

export function ensureDeck(table,game,play) {
  if(table.zones.deck.length) return;
  const kept=new Set(game.keepsOnRebuild(table));
  const gathered=table.zones.pile.filter(id=>!kept.has(id));
  if(!decksLeft(table)||!gathered.length) return play.end(table.finishingRound?game.endReasons[0]:'decks-spent');
  table.zones.deck=shuffleCards(gathered,play.random);
  table.zones.pile=table.zones.pile.filter(id=>kept.has(id));
  table.rebuilds++;
  play.emit('rebuilt',{ids:[...table.zones.deck],decksLeft:decksLeft(table)});
}
