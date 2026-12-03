// Settles active play and answer durations against supplied monotonic instants.

const SECOND_MS = 1000;
const MINUTE_SECONDS = 60;
const HOUR_SECONDS = MINUTE_SECONDS*MINUTE_SECONDS;
export const CHECKPOINT_MS = 5000;

const OPEN_COVERS = { pause:'pause', hide:'away', sleep:'sleep', leave:'leave' };
const CLOSE_COVERS = { visible:'away', wake:'sleep', 'close-leave':'leave' };

export function tableClock(milliseconds) {
  const seconds=Math.floor(milliseconds/SECOND_MS);
  const hours=Math.floor(seconds/HOUR_SECONDS);
  const minutes=Math.floor(seconds/MINUTE_SECONDS)%MINUTE_SECONDS;
  const digits=value=>String(value).padStart(2,'0');
  return hours ? hours+':'+digits(minutes)+':'+digits(seconds%MINUTE_SECONDS) :
    minutes+':'+digits(seconds%MINUTE_SECONDS);
}

export function initialTime(now,seats=[]) {
  if (!Number.isFinite(now)) throw new Error('Invalid monotonic instant');
  return { activeMs:0, seatTimes:Object.fromEntries(seats.map(({id})=>[id,0])), answerLeftMs:null, signalsSent:[], covers:[], visible:true, runningSince:now, checkpointMs:0 };
}

export function settleTime(table,now,answerStartsAt=table.runningSince) {
  if (!Number.isFinite(now) || (table.runningSince!==null && now<table.runningSince)) throw new Error('Invalid monotonic instant');
  if (table.runningSince===null) return [];
  if (!Number.isFinite(answerStartsAt)) throw new Error('Invalid answer start');
  const elapsed = now-table.runningSince;
  const answerStart = Math.max(table.runningSince,answerStartsAt);
  table.runningSince = now;
  if (Object.hasOwn(table.seatTimes,table.turnSeat)) {
    table.seatTimes[table.turnSeat]+=elapsed;
    table.activeMs=Object.values(table.seatTimes).reduce((total,ms)=>total+ms,0);
  } else table.activeMs+=elapsed;
  const events = [];
  if (table.answerLeftMs>0) {
    const before = table.answerLeftMs;
    // Keep one deadline per running interval so intermediate ticks cannot shift it.
    table.answerDeadline ??= answerStart+before;
    table.answerLeftMs = Math.min(before,Math.max(0,table.answerDeadline-now));
    const ticks = table.rules.shared.timer.lastTicks;
    const thresholds = [...new Set([...table.signalSeconds,...ticks,0])].sort((a,b)=>b-a);
    for (const seconds of thresholds) {
      const threshold = seconds*SECOND_MS;
      if (before<=threshold || table.answerLeftMs>threshold || table.signalsSent.includes(seconds)) continue;
      table.signalsSent.push(seconds);
      if (table.signalSeconds.includes(seconds)) events.push({type:'signal',seconds});
      if (ticks.includes(seconds)) events.push({type:'tick',seconds});
      if (seconds===0) events.push({type:'timeUp',id:table.question.id});
    }
  }
  return events;
}

export function changeCover(table,type,now) {
  const wasStopped = table.runningSince === null;
  if (Object.hasOwn(OPEN_COVERS,type)) {
    const reason = OPEN_COVERS[type];
    if (table.covers.includes(reason)) return false;
    table.covers.push(reason);
    if (type==='hide') table.visible=false;
    table.runningSince=null;
    delete table.answerDeadline;
  } else if (Object.hasOwn(CLOSE_COVERS,type)) {
    const reason = CLOSE_COVERS[type];
    if (!table.covers.includes(reason)) return false;
    table.covers=table.covers.filter(r=>r!==reason);
    const interruption = type === 'visible' || type === 'wake';
    if (interruption && !table.covers.includes('pause')) table.covers.push('pause');
    if (type==='visible') table.visible=true;
    if (!table.covers.length && table.visible) table.runningSince=now;
  } else if (type==='resume') {
    if (!table.visible || table.covers.length!==1 || table.covers[0]!=='pause') return false;
    table.covers=[];
    table.runningSince=now;
  } else return false;
  if (wasStopped && table.runningSince !== null) delete table.answerDeadline;
  return true;
}

export function restoreTime(table) {
  table.runningSince=null;
  table.visible=true;
  table.covers=['pause'];
  delete table.answerDeadline;
}
