// Lay out the fixed furniture first. Dealing, taking a card and passing the turn only change the rows.
import {screenClassOf} from './screen-class.mjs';
import {laidTiltShare} from './laid-tilt.mjs';

const MIDDLE='middle';
const RIGHT='right';
const HALF_TURN=180;
const radians=degrees=>degrees*Math.PI/HALF_TURN;
export const findSeatsKey=count=>'forSeats'+count;
const rect=(x,y,width,height)=>({x,y,width,height});
const right=r=>r.x+r.width;
const bottom=r=>r.y+r.height;
const distance=(a,b)=>Math.hypot(Math.max(0,b.x-right(a),a.x-right(b)),Math.max(0,b.y-bottom(a),a.y-bottom(b)));
const crossSection=(radius,offset,otherRadius)=>radius*Math.sqrt(Math.max(0,1-(offset/otherRadius)**2));

function tableFrame(config,input) {
  const {box}=input;
  const share=Math.min(1,box.width/config.designWidth);
  const name=input.screenClass??screenClassOf(box.width,config.screenBounds);
  const compact=config.screenClasses.find(row=>row.name===name)?.table??{};
  const plate=Object.fromEntries(Object.entries({...config.plate,...compact.plate}).map(([key,value])=>
    [key,config.realSizeKeys.includes(key)?value:value*share]));
  const bark={x:box.width*config.bark.centreX,y:box.height*config.bark.centreY,
    radiusX:box.width*config.bark.radiusX,radiusY:box.height*config.bark.radiusY};
  const ring={...bark,radiusX:bark.radiusX-config.ring.inset,radiusY:bark.radiusY-config.ring.inset};
  const title={...config.head.title,...compact.head?.title},tools={...config.head.tools,...compact.head?.tools};
  const head={title:rect(title.left,title.top,title.width,title.height),
    tools:rect(box.width-tools.width-tools.right,tools.top,tools.width,tools.height)};
  const {size,...homes}=config.creatures;
  const creatures=Object.fromEntries(Object.entries(homes).map(([name,home])=>{
    const at={...home,...compact.creatures?.[name]};
    return [name,rect(at.left??box.width-at.right-size,at.top??box.height-at.bottom-size,size,size)];
  }));
  const owl=creatures.owl,line=config.creatures.owl.speech;
  const speech=rect(owl.x-line.gap-line.width,owl.y+line.top,line.width,line.height);
  return {box,bark,ring,plate,head,creatures,speech,share,screenClass:name,viewClass:box.height/share<config.lowTableBelow?'low':'tall'};
}

export function deckArrowBox(config,deck) {
  const {size,travel}=config.centre.deckArrow;
  const height=size+travel;
  return rect(deck.x+(deck.width-size)/2,deck.y-config.air-height,size,height);
}

function placeMiddle(config,scene,top,foot) {
  const {cardWidth,waitingWidth,bark}=scene;
  const {labelHeight,gapShare,lanternShare,lanternAspect,timeHeight,deckArrow}=config.centre;
  const height=waitingWidth*config.cardHeightShare+labelHeight;
  const gap=Math.round(cardWidth*gapShare);
  const lanternWidth=cardWidth*lanternShare,lanternHeight=lanternWidth*lanternAspect+timeHeight;
  const width=2*(waitingWidth+gap)+lanternWidth,line=Math.max(height+config.air+deckArrow.size+deckArrow.travel,lanternHeight);
  const bandMiddle=(top.outerLine+foot.outerLine)/2;
  const y=Math.max(bandMiddle-line/2,top.outerLine+scene.cardHeight+config.centre.topClearance);
  const box=rect(bark.x-width/2,y,width,line);
  const deck=rect(box.x,bottom(box)-height,waitingWidth,height);
  return {box,gap,deck,arrow:deckArrowBox(config,deck),pile:{...deck,x:right(deck)+gap},lantern:rect(right(box)-lanternWidth,bottom(box)-lanternHeight,lanternWidth,lanternHeight)};
}

function plateBlock(seat) { return {...seat.plate,height:seat.plate.height+seat.bar}; }

function shiftedPoint(scene,place) {
  const {ring,share}=scene;
  const angle=radians(place.angle),turn=radians(place.rotate??0);
  const x=Math.sin(angle)+(place.dx??0)*share/ring.radiusX;
  const y=-Math.cos(angle)+(place.dy??0)*share/ring.radiusY;
  const radius=Math.hypot(x,y);
  return {x:ring.x+ring.radiusX*(x*Math.cos(turn)-y*Math.sin(turn))/radius,
    y:ring.y+ring.radiusY*(x*Math.sin(turn)+y*Math.cos(turn))/radius};
}

function placeAxis(config,scene,place,bar,minimumBottom=0) {
  const {ring,plate,head,share}=scene;
  const {at}=place,top=at==='top';
  const x=place.rotate?shiftedPoint(scene,place).x:ring.x;
  const rim=crossSection(ring.radiusY,x-ring.x,ring.radiusX);
  const game=config.games[config.referenceGame];
  const reach=game.axisHandWidth*share/2;
  const {across,down}=scene.tilt;
  const depth=crossSection(ring.radiusY,reach+across,ring.radiusX)-down;
  // On a wide, flat stump the chord near the rim narrows: the top hand comes inward until a dealt hand in turn fits on the bark
  const turnWidth=scene.waitingWidth*config.turnCardShare;
  const dealtHalf=(turnWidth+(config.ring.dealtHand-1)*leastHandStep(config,turnWidth))/2;
  const fitsBark=scene.bark.y-crossSection(scene.bark.radiusY,dealtHalf+Math.abs(x-scene.bark.x)+across,scene.bark.radiusX)+down;
  const outerLine=top?Math.max(ring.y-depth-config.ring.topRise,fitsBark):Math.max(ring.y+depth,minimumBottom);
  // Keep the full plate where twelve ranks fit beside it. At a pinched title
  // the approved scaled plate width is the lower bound.
  const obstacle=top?head.title:scene.creatures.hedgehog;
  // the top plate leaves room for the longest hand in turn at the least step that keeps every corner tab whole
  const rankLane=scene.waitingWidth+(config.ring.longestInTurn-1)*leastHandStep(config,scene.waitingWidth);
  const beside=x-right(obstacle)-config.air-plate.gapBeside;
  const width=top?Math.min(plate.width,Math.max(plate.widthLeast,plate.width*share,beside-rankLane/2)):plate.width;
  const bark=scene.bark;
  const outerReach=crossSection(bark.radiusX,Math.abs(outerLine-bark.y)+down,bark.radiusY);
  const half=Math.max(0,Math.min(outerReach-Math.abs(x-bark.x)-across,reach,beside-width,top?scene.speech.x-config.air-across-x:Infinity));
  const lane=[x-half,x+half];
  const y=top?outerLine:outerLine-plate.height-bar;
  return {at,anchor:{x,y:ring.y+(top?-rim:rim)},outerLine,lane,bar,plate:rect(lane[0]-plate.gapBeside-width,y,width,plate.height)};
}

function sideRowTop(config,scene,place,top,barRoom) {
  const {ring,plate,cardHeight}=scene;
  const obstacles=[scene.head.title,scene.speech,scene.creatures.owl,{...top.plate,height:top.plate.height+barRoom}];
  const referenceTop=place.rotate?shiftedPoint(scene,place).y-cardHeight/2:ring.y-cardHeight/2;
  const restTop=Math.max(referenceTop,...obstacles.map(box=>bottom(box)+config.air+plate.height+barRoom+config.air+scene.tilt.down));
  const above=plate.height+config.air+scene.tilt.down;
  // The left and right hands share a height across games. A wider chord helps
  // both plate shapes only up to the first one whose top balances the card bottom.
  const plainBalance=ring.y+(above-cardHeight)/2;
  const target=restTop<plainBalance?plainBalance:Math.min(restTop,plainBalance+barRoom/2);
  return restTop+(target-restTop)*config.ring.sideApproach;
}

function placeSide(config,scene,place,axes,bar,rowTop) {
  const {ring,plate,cardHeight}=scene,{at}=place,left=at==='left';
  const plateTop=rowTop-plate.height-config.air-scene.tilt.down-bar;
  const reach=Math.max(Math.abs(plateTop-ring.y),Math.abs(rowTop+cardHeight-ring.y));
  const half=crossSection(ring.radiusX,reach,ring.radiusY);
  const edge=ring.x+(left?-half:half);
  const middleGap=config.airToMiddle+scene.tilt.across;
  let inner=left?scene.centre.box.x-middleGap:right(scene.centre.box)+middleGap;
  for (const axis of axes) {
    const y=axis.at==='top'?axis.outerLine:axis.outerLine-cardHeight;
    const dy=Math.max(y-rowTop-cardHeight-2*scene.tilt.down,rowTop-y-cardHeight-2*scene.tilt.down,0);
    if (dy>=config.air) continue;
    const dx=Math.sqrt(config.air**2-dy**2);
    inner=left?Math.min(inner,axis.lane[0]-dx-2*scene.tilt.across):Math.max(inner,axis.lane[1]+dx+2*scene.tilt.across);
  }
  const y=place.rotate?rowTop+cardHeight/2:ring.y;
  const anchorX=ring.x+(left?-1:1)*crossSection(ring.radiusX,y-ring.y,ring.radiusY);
  return {at,side:at,anchor:{x:anchorX,y},outerLine:rowTop,bar,lane:left?[edge,inner]:[inner,edge],
    plate:rect(left?edge:edge-plate.sideWidth,plateTop,plate.sideWidth,plate.height)};
}

// The band is the height left between the top and foot plates less their air: the board stands midway in it. With no band
// the board stands at the ring's centre.
function flashBoard(config,frame,input,cardWidth,band=null,wideColumns=null) {
  const {ring}=frame,rule=config.games.flash.board;
  const large=input.boardPlaces>rule.rows*rule.columns;
  const boardRule=large?rule.large:rule;
  const columns=large && wideColumns!==null?wideColumns:boardRule.columns;
  const rows=Math.ceil(input.boardPlaces/columns),gap=boardRule.gap;
  const cardHeight=cardWidth*config.cardHeightShare;
  const width=columns*cardWidth+(columns-1)*gap,height=rows*cardHeight+(rows-1)*gap;
  const middle=band && band.top!==null && band.bottom!==null ? (band.top+band.bottom)/2 : ring.y;
  const board={...rect(ring.x-width/2,middle-height/2,width,height),columns,gap};
  return {...frame,cardWidth,cardHeight,waitingWidth:cardWidth*config.games[config.referenceGame].waitingShare,board,centre:null,seats:[]};
}

// The room a Flash board may take at the fullest seated table: below the top plate and above the foot plate, each with the
// board's own air, and clear of the side plates by the common air. A table with both end plates stands the board midway.
function flashBand(config,seated) {
  const air=config.games.flash.endPlateAir;
  const plateOf=at=>seated.seats.find(seat=>seat.at===at)?.plate;
  const top=plateOf('top'),foot=plateOf('foot');
  const sides=seated.seats.filter(seat=>seat.at!=='top'&&seat.at!=='foot').map(seat=>seat.plate);
  return {top:top ? bottom(top)+air : null,bottom:foot ? foot.y-air : null,sides};
}

function flashBandProblems(config,board,band) {
  const slack=Number.EPSILON*Math.max(Math.abs(board.y),bottom(board));
  const crowdsTop=band.top!==null && board.y+slack<band.top;
  const crowdsFoot=band.bottom!==null && bottom(board)>band.bottom+slack;
  const crowdsSide=band.sides.some(plate=>distance(board,plate)+slack<config.air);
  return crowdsTop || crowdsFoot || crowdsSide ? ['flash-board-crowds-plates'] : [];
}

function flashPlateFits(scene,plate,obstacles,air) {
  return plate.x>=0 && plate.y>=0 && right(plate)<=scene.box.width && bottom(plate)<=scene.box.height &&
    obstacles.every(other=>distance(plate,other)+Number.EPSILON*scene.box.width>=air);
}

function flashSidePlate(config,scene,at,obstacles) {
  const {board,ring}=scene;
  const w=scene.plate.sideWidth,h=scene.plate.height;
  const onRing=y=>{
    const reach=Math.max(Math.abs(y-ring.y),Math.abs(y+h-ring.y));
    const half=crossSection(ring.radiusX,reach,ring.radiusY);
    return rect(at==='left'?ring.x-half:ring.x+half-w,y,w,h);
  };
  const middle=onRing(ring.y-h/2);
  // A wide board can occupy the whole middle chord. The next chords are at its upper and lower edges.
  const above=onRing(board.y-config.air-h),below=onRing(bottom(board)+config.air);
  return (at==='left'?[middle,above,below]:[middle,below,above])
    .find(plate=>flashPlateFits(scene,plate,obstacles,config.air))??middle;
}

function flashAxisPlate(config,scene,at,obstacles) {
  const {air}=config,{ring,board}=scene;
  const w=scene.plate.width,h=scene.plate.height,top=at==='top';
  const rim=crossSection(ring.radiusY,w/2,ring.radiusX);
  const x=ring.x-w/2;
  const y=top?Math.max(0,Math.min(ring.y-rim,board.y-air-h))
    :Math.min(scene.box.height-h,Math.max(ring.y+rim-h,bottom(board)+air));
  const home=rect(x,y,w,h);
  if (flashPlateFits(scene,home,obstacles,air)) return home;

  // If the board reaches the end of the table, slide the plate beside its nearest clear corner.
  const levels=[y,top?0:scene.box.height-h,...obstacles.map(box=>top?bottom(box)+air:box.y-air-h)];
  let nearest=home,travel=Infinity;
  for (const level of levels) {
    if (top?level+h>ring.y:level<ring.y) continue;
    const edges=[x];
    for (const obstacle of obstacles) {
      const dy=Math.max(0,obstacle.y-level-h,level-bottom(obstacle));
      if (dy>=air) continue;
      const dx=crossSection(air,dy,air);
      edges.push(obstacle.x-w-dx,right(obstacle)+dx);
    }
    for (const edge of edges) {
      const plate=rect(edge,level,w,h);
      const move=Math.hypot(edge-x,level-y);
      if (move+Number.EPSILON*scene.box.width<travel && flashPlateFits(scene,plate,obstacles,air)) {
        nearest=plate;
        travel=move;
      }
    }
  }
  return nearest;
}

function placeFlashSeats(config,scene,input) {
  const {ring}=scene,places=config.seatPlaces[findSeatsKey(input.seatCount)];
  const obstacles=objectsOf(scene).map(([,box])=>box);
  const plates=new Map();
  // Side plates must stay on the bark. The two end plates can use the space across the rim.
  for (const at of places.filter(at=>at==='left'||at===RIGHT)) {
    const plate=flashSidePlate(config,scene,at,obstacles);
    plates.set(at,plate);
    obstacles.push(plate);
  }
  const seats=places.map((at,index)=>{
    const side=plates.has(at);
    const plate=plates.get(at)??flashAxisPlate(config,scene,at,obstacles);
    if (!side) obstacles.push(plate);
    const anchor=side?{x:ring.x+(at==='left'?-1:1)*ring.radiusX,y:ring.y}:
      {x:ring.x,y:ring.y+(at==='top'?-1:1)*ring.radiusY};
    return {index,at,bar:0,angle:config.places[at].angle,anchor,plate};
  });
  return {...scene,seats};
}

function fixedTable(config,frame,input,cardWidth,{isLaneShared=true}={}) {
  const reference=config.games[config.referenceGame],rule=config.games[input.game];
  const scene={...frame,cardWidth,waitingWidth:cardWidth*reference.waitingShare,cardHeight:cardWidth*config.cardHeightShare};
  const sin=Math.sin(radians(config.cardTilt.turn));
  scene.tilt={across:scene.cardHeight*sin/2+config.cardTilt.shiftAcross,down:cardWidth*sin/2+config.cardTilt.shift};
  const barRoom=Object.values(config.plateBar).reduce((a,b)=>a+b,0);
  const bar=rule.plateBar?barRoom:0;
  const key=findSeatsKey(input.seatCount);
  const places=config.seatPlaces[key].map(at=>({at,angle:config.places[at].angle,...config.seatShifts[key]?.[at]}));
  const topPlace=places.find(place=>place.at==='top');
  const top=placeAxis(config,scene,topPlace??{at:'top'},bar);
  const sideTops=new Map(places.filter(place=>place.at==='left'||place.at===RIGHT)
    .map(place=>[place.at,sideRowTop(config,scene,place,top,barRoom)]));
  // The foot plate and its bar sit to the left of the foot hand, below the left hand's tilted edge.
  const minimumBottom=sideTops.has('left')
    ?sideTops.get('left')+scene.cardHeight+scene.tilt.down+config.air+frame.plate.height+barRoom:0;
  const foot=placeAxis(config,scene,places.find(place=>place.at==='foot'),bar,minimumBottom);
  const axes=topPlace?[top,foot]:[foot];
  scene.centre=placeMiddle(config,scene,top,foot);
  const seats=places.map((place,index)=>{
    const seat=axes.find(axis=>axis.at===place.at)??placeSide(config,scene,place,axes,bar,sideTops.get(place.at));
    const angle=(Math.atan2((seat.anchor.x-scene.ring.x)/scene.ring.radiusX,(scene.ring.y-seat.anchor.y)/scene.ring.radiusY)*HALF_TURN/Math.PI+2*HALF_TURN)%(2*HALF_TURN);
    return {...seat,index,angle,rotate:0};
  });
  if (!isLaneShared) return {...scene,board:null,seats};
  const lane=sharedLaneWidth(config,frame,input,cardWidth);
  return {...scene,board:null,seats:seats.map(seat=>({...seat,lane:sharedLane(seat,lane)}))};
}

// Every hand lies in a lane of one width on a screen, the narrowest any seat has at the fullest table of either plate shape,
// so a hand of a given length closes, shrinks and scrolls alike at every seat, in every game and at every count of seats.
const sharedLanes=new WeakMap();

function sharedLaneWidth(config,frame,input,cardWidth) {
  let byScreen=sharedLanes.get(config);
  if (!byScreen) sharedLanes.set(config,byScreen=new Map());
  const key=[input.box.width,input.box.height,frame.viewClass,frame.screenClass,cardWidth].join();
  if (!byScreen.has(key)) {
    const fullest=Math.max(...Object.values(config.seatPlaces).map(places=>places.length));
    const shapes=[config.referenceGame,Object.keys(config.games).find(game=>config.games[game].plateBar)];
    const widths=shapes.flatMap(game=>fixedTable(config,frame,{...input,game,seatCount:fullest},cardWidth,{isLaneShared:false})
      .seats.map(seat=>seat.lane[1]-seat.lane[0]));
    byScreen.set(key,Math.min(...widths));
  }
  return byScreen.get(key);
}

// A side hand keeps its outer edge, an axis hand its centre; the plates stay where they stand.
function sharedLane(seat,width) {
  const [start,end]=seat.lane;
  if (end-start<=width) return seat.lane;
  if (seat.side==='left') return [start,start+width];
  if (seat.side===RIGHT) return [end-width,end];
  return [seat.anchor.x-width/2,seat.anchor.x+width/2];
}

// A card's corner tab grows with the card, so the least step that leaves it whole is a share of the card's width.
export function leastHandStep(config,cardWidth) {
  return cardWidth*config.leastStepShare;
}

// Every hand lies alike: its card size at the resting step; past the lane's width the step closes down to the least that
// still shows each corner whole, and past that the hand scrolls. The hand in turn is the same row a share larger, held at
// the same outer edge or centre, so the turn never moves a hand; where the larger cards would have to scroll, it keeps
// the common size.
function layRow(config,scene,seat,count,isTurn) {
  const larger=isTurn && fitRow(config,scene,seat,count,scene.waitingWidth*config.turnCardShare);
  return larger && !larger.isScrolling ? larger : fitRow(config,scene,seat,count,scene.waitingWidth);
}

// A hand lies at the resting step, closes towards the least step past its lane, then lays its cards a little smaller (down to
// leastCardShare of their size, the least step keeping every corner tab whole), and only then scrolls.
function fitRow(config,scene,seat,count,cardWidth) {
  const [start,end]=seat.lane,available=Math.max(0,end-start);
  const gaps=Math.max(0,count-1);
  const fitted=gaps ? available/(1+gaps*config.leastStepShare) : cardWidth;
  const isShrunk=fitted<cardWidth && fitted>=cardWidth*config.leastCardShare;
  if (isShrunk) cardWidth=fitted;
  const height=cardWidth*config.cardHeightShare;
  const leastStep=leastHandStep(config,cardWidth);
  const restingStep=Math.max(cardWidth*config.waitingStepShare,leastStep);
  const fittingStep=gaps?(available-cardWidth)/gaps:0;
  // a hand shrunk to fit its lane at the least step meets it exactly; a rounding error must not tip it into a scroll
  const isScrolling=gaps>0 && fittingStep<leastStep-(isShrunk ? Number.EPSILON*available*count : 0);
  const step=!gaps?0:isScrolling?restingStep:Math.min(fittingStep,restingStep);
  const width=isScrolling?available:count?cardWidth+gaps*step:0;
  const x=seat.side==='left'?start:seat.side===RIGHT?end-width:seat.anchor.x-width/2;
  const y=seat.at==='foot'?seat.outerLine-height:seat.outerLine;
  return {x,y,width,height,cardWidth,step,isScrolling};
}

// A side hand grows inward. Its edge card stays straight while the other cards keep their own turn.
function handCardPose(tilt,{id,outer}) {
  const share=outer?0:laidTiltShare(id);
  return {rotate:tilt.turn*share,dx:share*tilt.shiftAcross,dy:share*tilt.shift};
}

function paintedHand(row,poses) {
  let left=Infinity,top=Infinity,end=-Infinity,foot=-Infinity;
  for (const [index,pose] of poses.entries()) {
    const theta=radians(pose.rotate);
    const across=(Math.abs(Math.cos(theta))*row.cardWidth+Math.abs(Math.sin(theta))*row.height)/2;
    const down=(Math.abs(Math.sin(theta))*row.cardWidth+Math.abs(Math.cos(theta))*row.height)/2;
    const x=row.x+index*row.step+row.cardWidth/2+pose.dx;
    const y=row.y+row.height/2+pose.dy;
    left=Math.min(left,x-across);end=Math.max(end,x+across);
    top=Math.min(top,y-down);foot=Math.max(foot,y+down);
  }
  return rect(left,top,end-left,foot-top);
}

function handOnBark(bark,seat) {
  const {row,count}=seat;
  if (!count) return true;
  const inside=(x,y)=>((x-bark.x)/bark.radiusX)**2+((y-bark.y)/bark.radiusY)**2<=1+Number.EPSILON;
  if (row.isScrolling || !row.poses) return [row.x,right(row)].every(x=>[row.y,bottom(row)].every(y=>inside(x,y)));
  return row.poses.every((pose,index)=>{
    const angle=radians(pose.rotate),cos=Math.cos(angle),sin=Math.sin(angle);
    const x=row.x+index*row.step+row.cardWidth/2+pose.dx,y=row.y+row.height/2+pose.dy;
    return [-1,1].every(sx=>[-1,1].every(sy=>inside(x+(sx*row.cardWidth*cos-sy*row.height*sin)/2,
      y+(sx*row.cardWidth*sin+sy*row.height*cos)/2)));
  });
}

function plateOnBark(bark,seat) {
  if (seat.at!=='left' && seat.at!==RIGHT) return true;
  const plate=plateBlock(seat);
  return [plate.x,right(plate)].every(x=>[plate.y,bottom(plate)].every(y=>
    ((x-bark.x)/bark.radiusX)**2+((y-bark.y)/bark.radiusY)**2<=1));
}

function objectsOf(scene) {
  const objects=Object.entries({...scene.head,...scene.creatures,speech:scene.speech});
  if (scene.centre) objects.push([MIDDLE,scene.centre.box],['arrow',scene.centre.arrow]);
  if (scene.board) objects.push(['board',scene.board]);
  for (const seat of scene.seats) {
    objects.push(['plate '+seat.index,plateBlock(seat)]);
    if (seat.count) objects.push(['hand '+seat.index,seat.row.painted??seat.row]);
  }
  return objects;
}

function judge(config,scene) {
  const objects=objectsOf(scene),problems=[];
  // a Flash board keeps its own, wider air to the top and foot plates
  const endPlates=new Set(scene.board ? scene.seats.filter(seat=>seat.at==='top'||seat.at==='foot').map(seat=>'plate '+seat.index) : []);
  let overlap=0;
  if (scene.board) {
    const {board,bark}=scene;
    if ([board.x,right(board)].some(x=>[board.y,bottom(board)].some(y=>Math.hypot((x-bark.x)/bark.radiusX,(y-bark.y)/bark.radiusY)>1))) {
      problems.push('board leaves the bark');
    }
  }
  for (const seat of scene.seats) {
    if (seat.lane && seat.lane[1]-seat.lane[0]<scene.waitingWidth) problems.push('narrow lane '+seat.at);
    if (seat.count>1 && !seat.row.isScrolling && seat.row.step+Number.EPSILON*scene.box.width<leastHandStep(config,seat.row.cardWidth)) problems.push('covered rank '+seat.at);
    if (!handOnBark(scene.bark,seat)) problems.push('hand '+seat.index+' leaves the bark');
    if (!plateOnBark(scene.bark,seat)) problems.push('plate '+seat.index+' leaves the bark');
  }
  for (let i=0;i<objects.length;i++) {
    const [name,a]=objects[i];
    if (a.x<0 || a.y<0 || right(a)>scene.box.width || bottom(a)>scene.box.height) problems.push(name+' leaves the table');
    for (let j=i+1;j<objects.length;j++) {
      const [other,b]=objects[j];
      if (name==='owl' && other==='speech' || name===MIDDLE && other==='arrow') continue;
      const required=name===MIDDLE && other.startsWith('hand ')?config.airToMiddle:
        name==='board' && endPlates.has(other)?config.games.flash.endPlateAir:config.air;
      const gap=distance(a,b);
      if (gap+Number.EPSILON*scene.box.width>=required) continue;
      problems.push(name+' too close to '+other);
      overlap+=(required-gap)**2+Math.max(0,Math.min(right(a),right(b))-Math.max(a.x,b.x))*Math.max(0,Math.min(bottom(a),bottom(b))-Math.max(a.y,b.y));
    }
  }
  return {problems,overlap};
}

export function findLayoutProblems(config,scene) { return judge(config,scene).problems; }

// The hand in turn lies a share larger in every game: a card size passes only where a dealt hand in turn, at any seat,
// lies at that larger size, neither shrunk nor scrolled.
function turnSizeProblems(config,scene,turn) {
  const laid=withHands(config,scene,{turn,counts:scene.seats.map(()=>config.ring.dealtHand)});
  const seat=laid.seats.find(row=>row.index===turn);
  if (!seat?.lane) return [];
  return Math.abs(seat.row.cardWidth-scene.waitingWidth*config.turnCardShare)>scene.waitingWidth*Number.EPSILON*scene.box.width ||
    seat.row.isScrolling ? ['small hand in turn '+seat.at] : [];
}

function withHands(config,table,{turn,counts,hands},reserveTilt=false) {
  const seats=table.seats.map(seat=>{
    const isTurn=turn===seat.index,count=counts[seat.index]??0;
    if (!seat.lane) return {...seat,isTurn};
    const row=layRow(config,table,seat,count,isTurn);
    if (reserveTilt && count>1 && !row.isScrolling) {
      const {across,down}=table.tilt;
      const endReach=Math.max(0,across-row.step);
      const left=seat.side===RIGHT?across:endReach,right=seat.side===RIGHT?endReach:across;
      row.painted=rect(row.x-left,row.y-down,row.width+left+right,row.height+2*down);
    }
    if (hands) {
      const outer=seat.side===RIGHT?count-1:0;
      row.poses=hands[seat.index].map((id,index)=>handCardPose(config.cardTilt,{id,outer:index===outer}));
      if (count && !row.isScrolling) row.painted=paintedHand(row,row.poses);
    }
    return {...seat,count,isTurn,row};
  });
  return {...table,seats};
}

function chooseTable(config,input) {
  const frame=tableFrame(config,input),rule=config.games[input.game];
  const first=(rule.board?(input.boardPlaces>rule.board.rows*rule.board.columns?rule.board.large.cardWidth:rule.cardWidth[frame.viewClass]):config.games[config.referenceGame].cardWidth[frame.viewClass])*frame.share;
  // Tablet seats flow in the page. A desktop collision cannot shrink their faces.
  if (frame.screenClass===config.screenBounds.tablet.name) {
    const table=rule.board?placeFlashSeats(config,flashBoard(config,frame,input,first),input)
      :fixedTable(config,frame,input,first);
    return {...table,problems:[]};
  }
  // The centred board fits the bark and fixed scenery before any seat takes its place.
  if (rule.board) {
    // The top and foot plates stand where the seated games put them; the board takes the height between them at the fullest
    // table, so it keeps one size and one place however many seats play.
    const seated=chooseTable(config,{...input,game:config.referenceGame,counts:[],hands:undefined});
    const fullest=Math.max(...Object.values(config.seatPlaces).map(places=>places.length));
    const fullTable=chooseTable(config,{...input,seatCount:fullest,game:config.referenceGame,counts:[],hands:undefined});
    const band=flashBand(config,fullTable);
    // the board is sized by what it meets; a collision elsewhere on the table is the judge's to report, not the board's to fix
    const boardProblems=candidate=>[...findLayoutProblems(config,candidate).filter(issue=>issue.includes('board')),
      ...flashBandProblems(config,candidate.board,band)];
    // a large board on a desktop tries each of its column counts and keeps the one that gives the largest card
    const large=input.boardPlaces>rule.board.rows*rule.board.columns;
    const choices=large?rule.board.large.wideColumnChoices:[null];
    let board=null;
    for (const columns of choices) {
      let fitted=flashBoard(config,frame,input,first,band,columns);
      if (boardProblems(fitted).length) {
        let low=0,high=Math.ceil(first);
        fitted=null;
        while (high-low>1) {
          const width=Math.floor((high+low)/2);
          const candidate=flashBoard(config,frame,input,width,band,columns);
          if (boardProblems(candidate).length) high=width;
          else {low=width;fitted=candidate;}
        }
      }
      if (fitted && (!board || fitted.cardWidth>board.cardWidth)) board=fitted;
    }
    board??=flashBoard(config,frame,input,first,band,choices[0]);
    const scene=placeFlashSeats(config,board,input);
    for (const [index,seat] of scene.seats.entries()) {
      const shared=seated.seats[index];
      // an end plate keeps to the board's axis at the height the fullest seated table gives it, the height the board's room
      // was measured from; a side plate takes the seated games' place at its own height
      const isEnd=seat.at==='top'||seat.at==='foot';
      const endHeight=isEnd?fullTable.seats.find(other=>other.at===seat.at).plate.y:null;
      const plate=isEnd?rect(scene.ring.x-seat.plate.width/2,endHeight,seat.plate.width,seat.plate.height):{...shared.plate,height:seat.plate.height};
      const obstacles=objectsOf({...scene,seats:scene.seats.filter(other=>other!==seat)}).map(([,box])=>box);
      const candidate=isEnd?{...seat,plate}:{...seat,angle:shared.angle,anchor:shared.anchor,plate};
      if (flashPlateFits(scene,plate,obstacles,config.air) && plateOnBark(scene.bark,candidate)) {
        scene.seats[index]=candidate;
      }
    }
    return {...scene,...judge(config,scene)};
  }
  // One card size a screen: every count of seats lays its cards at the size the most demanding count allows, so a table of
  // two and a table of four show the same cards.
  const standard=standardCardWidth(config,frame,input,first);
  return seatedTable(config,frame,input,standard);
}

const standardWidths=new WeakMap();

function standardCardWidth(config,frame,input,first) {
  let byScreen=standardWidths.get(config);
  if (!byScreen) standardWidths.set(config,byScreen=new Map());
  const key=[input.box.width,input.box.height,frame.viewClass,frame.screenClass].join();
  if (!byScreen.has(key)) {
    const counts=Object.values(config.seatPlaces).map(places=>places.length);
    byScreen.set(key,Math.min(...counts.map(seatCount=>seatedTable(config,frame,{...input,seatCount,counts:[],hands:undefined},first).cardWidth)));
  }
  return byScreen.get(key);
}

// The largest card step, no larger than the first, at which the table passes every rule with its longest hands.
function seatedTable(config,frame,input,first) {
  const rule=config.games[input.game];
  // All hand games use the same card step. The plate with a bar and the plate without one
  // each constrain the choice, even on a table where only one of them is drawn.
  const variants=[config.referenceGame,Object.keys(config.games).find(game=>config.games[game].plateBar)];
  const smaller=config.cardSteps.map(width=>Math.max(config.leastCardWidth,width*frame.share));
  const widths=[first,...new Set(smaller.filter(width=>width<first))];
  let best;
  for (const width of widths) {
    const candidates=variants.map(game=>{
      const scene=fixedTable(config,frame,{...input,game},width);
      const problems=new Set();
      let overlap=0;
      for (let turn=-1;turn<input.seatCount;turn++) {
        const counts=scene.seats.map(s=>s.index===turn?config.ring.longestInTurn:config.ring.longestWaiting);
        const judged=judge(config,withHands(config,scene,{turn,counts},true));
        for (const issue of [...judged.problems,...(turn>=0 ? turnSizeProblems(config,scene,turn) : [])]) problems.add(issue);
        overlap=Math.max(overlap,judged.overlap);
      }
      return {...scene,problems:[...problems],overlap};
    });
    const candidate=candidates[rule.plateBar?1:0];
    const failures=candidates.reduce((sum,table)=>sum+table.problems.length,0);
    const overlap=candidates.reduce((sum,table)=>sum+table.overlap,0);
    if (!failures) return candidate;
    if (!best || failures<best.failures || failures===best.failures && overlap<best.overlap) best={candidate,failures,overlap};
  }
  return best.candidate;
}

const currentTables=new WeakMap();

// The lights of a table: a bright pool on every hand that holds a card to press and on the deck when it is to be pressed, a
// dim pool on the hand of the seat in turn when its own cards wait. A pool is keyed by its place, so a seat's pool changes
// its brightness where it lies and a pool that moves to another place goes out and comes on there.
export function tableLights(config,scene,{actor,seats:actionSeats,deck}) {
  const rowOf=seat=>seat.count ? seat.row : seat.lane ? layRow(config,scene,seat,1,seat.isTurn) : null;
  const pools=[];
  for (const seat of scene.seats) {
    const bright=actionSeats.includes(seat.index), dim=!bright && seat.index===actor;
    const row=(bright || dim) && rowOf(seat);
    if (row) pools.push({key:'hand:'+seat.index,bright,...handSpotlight(config.turnLight,row)});
  }
  if (deck && scene.centre?.deck) pools.push({key:'deck',bright:true,...deckSpotlight(config,scene.centre.deck)});
  return pools;
}

// The deck's light is the table's one flat pool, the lantern's shape, as tall as its card and a little more, so it marks
// the deck and no neighbour.
export function deckSpotlight(config,deck) {
  const cardHeight=deck.width*config.cardHeightShare;
  const height=cardHeight*(1+config.turnLight.deckPadShare);
  return {x:deck.x+deck.width/2,y:deck.y+cardHeight/2,width:height/config.turnLight.poolHeightShare*config.turnLight.deckWidenShare,height};
}

export function handSpotlight({padShare},row) {
  return {x:row.x+row.width/2,y:row.y+row.height/2,width:row.width*(1+padShare),height:row.height*(1+padShare)};
}

export function layoutTable(config,input) {
  const {game,box,seatCount,boardPlaces,screenClass}=input;
  const key=[game,box.width,box.height,seatCount,boardPlaces,screenClass].join();
  let current=currentTables.get(config);
  if (current?.key!==key) {
    current={key,table:chooseTable(config,input)};
    currentTables.set(config,current);
  }
  const scene=withHands(config,current.table,input);
  // The light follows the seat in turn even with an empty hand: it lies where that hand's first card would lie, so it never
  // stays behind on the seat that played last.
  const turn=scene.seats.find(s=>s.isTurn && s.lane);
  const turnRow=turn && (turn.count ? turn.row : layRow(config,scene,turn,1,true));
  return {...scene,problems:[...new Set([...scene.problems,...findLayoutProblems(config,scene)])],
    turnLight:turnRow?handSpotlight(config.turnLight,turnRow):null};
}
