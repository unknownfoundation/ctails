// Serialize accepted table actions and apply each store's event at the live entry point.
import { RIGHT } from '../../engine/table.mjs';

const ANSWER_PRESSES = new Set(['pick','confirm','show','mark']);

export function playSession({engine,keeper,preferences,history,areaOf,now,opening,paint}) {
  let position=null;
  let pending=Promise.resolve();
  let answerStartsAt;
  let actionRevision;

  function run(operation) {
    const result=pending.then(operation);
    pending=result.catch(()=>{});
    return result;
  }

  async function show(result,action) {
    position=result.table;
    if (action!=='clock' || result.events.some(event=>event.type==='timeUp' || event.type==='newerTableFound')) {
      actionRevision=position?.revision;
    }
    if (!position?.question || position.question.revealed || position.covers.length) answerStartsAt=undefined;
    await paint(position,result.events,action);
    return result;
  }

  function start(draft) {
    return run(async ()=>{
      const areas=engine.areas.filter(id=>draft.areas===undefined || draft.areas.includes(id));
      const inputs={...opening(),get now(){return now();},get histories(){return history?.histories(areas);}};
      const keepSettings=table=>preferences?.commit({...draft,areas:table.areas},table.tableId);
      const result=await keeper.start(engine,draft,inputs,keepSettings);
      return show(result);
    });
  }

  function restore(check,expected) {
    return run(async ()=>{
      const result=await keeper.restore(check,expected);
      return result.changed ? result : show(result);
    });
  }

  function dispatch(action,token,requiresRevision) {
    if(action.type==='clock' && position?.question && !position.question.revealed && answerStartsAt===undefined) return Promise.resolve();
    const instant=now();
    return run(async ()=>{
      if (!token || token.tableId!==position?.tableId) return;
      if (requiresRevision && token.revision!==position.revision &&
          !(ANSWER_PRESSES.has(action.type) && token.revision>=actionRevision && token.revision<position.revision)) return;
      const result=await keeper.commit(position,()=>{
        const next=engine.step(position,{...action,tableId:position.tableId,revision:position.revision,now:instant},answerStartsAt ?? instant);
        for (const event of next.events) {
          if (event.type==='verdict' && event.seatOutcomes.some(row=>row.outcome===RIGHT)) {
            history?.add(areaOf(event.id),event.id);
          }
          if (event.type==='abandoned') preferences?.reset(position.tableId);
        }
        return next;
      });
      if (result.table===position) return;
      return show(result,action.type);
    });
  }

  function send(action,token=position) {
    return dispatch(action,token,true);
  }

  function visibility(hidden) {
    // An external edge applies to the table even if a queued move has advanced it.
    return dispatch({type:hidden?'hide':'visible'},position,false);
  }

  function home() {
    return run(()=>keeper.home(position?.endReason ? null : position,()=>preferences?.reset(position?.tableId)));
  }

  function questionShown(shown) {
    if(position?.tableId===shown.tableId && position.question?.id===shown.question?.id &&
        position.question && !position.question.revealed && !position.covers.length) answerStartsAt ??= now();
  }

  return {questionShown,start,restore,send,visibility,home,get table() {return position;},actions:()=>engine.legalActions(position)};
}
