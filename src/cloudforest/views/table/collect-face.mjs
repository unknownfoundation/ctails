// Collect keeps the full service name with the face even when only its icon is visible.
export const COLLECT_JOKER_KIND='joker';
export function collectFace(place,{service,word,suitWord,escape,markRank=()=>''}) {
  const {id,kind,rank,suit,artId}=place;
  const joker=kind===COLLECT_JOKER_KIND;
  if (!joker && place.service && !service?.tile) throw new Error('Collect card '+id+' has no icon for '+place.service);
  const sign=suit ? '<svg class="sign" aria-hidden="true"><use href="#s-'+escape(suit)+'"></use></svg>' : '';
  const portrait=artId ?? suit;
  const art='<svg class="art" aria-hidden="true"><use href="#'+(joker?'gi-':'s-')+escape(portrait)+'"></use></svg>';
  const icon=!service ? '' : '<span class="caption" data-caption="service">'+service.tile+'</span>';
  const label=joker ? word('card.jokerMark') : rank;
  const name=joker ? word('card.jokerArt.'+artId.replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase())) : service ? word('collect.cardName',{service:service.service,rank,suit:word(suitWord(suit))}) : rank+' '+word(suitWord(suit));
  return '<span class="card collect-face" data-id="'+escape(id)+'" data-kind="'+escape(kind)+'" data-suit="'+
    escape(suit ?? COLLECT_JOKER_KIND)+'" role="img" aria-label="'+escape(name)+'"><span class="corner"><b class="rk"'+(joker?' data-label="card.jokerMark"':markRank(rank))+'>'+escape(label)+
    '</b>'+sign+'</span><span class="field">'+art+'</span>'+icon+'</span>';
}

export function collectAim(entries,matched,{service,word,escape}) {
  return entries.map((id,index)=>{
    const entry=service(id);
    if (!entry?.tile) throw new Error('Collect list has no icon for '+id);
    const {tile,service:name}=entry;
    const label=word(matched[index]?'collect.matched':'collect.unmatched',{service:name});
    return '<li'+(matched[index]?' data-matched':'')+'>'+tile+'<span class="vh">'+escape(label)+'</span></li>';
  }).join('');
}
