// The displayed plate follows the scene until its handover lands.
import { table } from '../../board-page.mjs';
import { seats } from '../../game-tables.mjs';
import { previousView } from './table-painting.mjs';
import { tell, word } from '../../adapters/script-words.mjs';
import { nameOf } from '../scene/seats.mjs';

  export function paintActingSeat(t,current,gold) {
    const isOutlined = Boolean(gold);
    table.toggleAttribute('data-current-seat',isOutlined);
    for (const seat of seats) {
      if (isOutlined && seat === current) seat.setAttribute('aria-current','true');
      else seat.removeAttribute('aria-current');
    }
    if (isOutlined && !t.question && current.dataset.p !== previousView?.turnSeat) {
      tell(word('announce.turn',{name:nameOf(current)}));
    }
  }

