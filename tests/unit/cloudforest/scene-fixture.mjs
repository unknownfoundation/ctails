// Exercise the table as it is presented to a player.
import {sceneOf} from '../../../src/cloudforest/managers/table/table-scene.mjs';
import {ruleBook} from '../../../src/cloudforest/build/page-data.mjs';
import {collect} from '../../../src/cloudforest/engine/games/game-collect.mjs';
import {flash} from '../../../src/cloudforest/engine/games/game-flash.mjs';
import {ladder} from '../../../src/cloudforest/engine/games/game-ladder.mjs';
import {lastCardGame} from '../../../src/cloudforest/engine/games/game-last-card.mjs';

export function tableSceneFor(table,actions=[],events=[]){
  const rule=[lastCardGame,ladder,collect,flash].find(game=>game.id===table.game);
  return sceneOf(table,events,{actions,rule,variants:ruleBook.shared.owlVariants});
}
