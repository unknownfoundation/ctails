// Exercise the table as it is presented to a player.
import {sceneOf} from '../../../src/apps/cloudforest/lib/table-scene.mjs';
import {ruleBook} from '../../../src/apps/cloudforest/build/page-data.mjs';
import {collect} from '../../../src/apps/cloudforest/lib/game-collect.mjs';
import {flash} from '../../../src/apps/cloudforest/lib/game-flash.mjs';
import {ladder} from '../../../src/apps/cloudforest/lib/game-ladder.mjs';
import {lastCardGame} from '../../../src/apps/cloudforest/lib/game-last-card.mjs';

export function tableSceneFor(table,actions=[],events=[]){
  const rule=[lastCardGame,ladder,collect,flash].find(game=>game.id===table.game);
  return sceneOf(table,events,{actions,rule,variants:ruleBook.shared.owlVariants});
}
