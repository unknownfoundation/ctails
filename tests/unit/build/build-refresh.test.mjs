// Exercise the script that actually ships in a page across loads in the same tab.
import assert from 'node:assert/strict';
import { describe,it } from 'node:test';
import { runInNewContext } from 'node:vm';
import { withBuildCheck } from '../../../scripts/build/publish.mjs';

function tab({blocked=false,clearHistoryOnFetch=false,hasHistory=true,storedBuild}={}) {
  const values=new Map(), lines=[], entries=new Map();
  if (storedBuild) values.set('ctales-reloaded', storedBuild);
  let reloads=0;
  const sessionStorage={
    getItem(key){ if (blocked) throw Error('storage blocked'); return values.get(key) ?? null; },
    setItem(key,value){ values.set(key,String(value)); },
  };
  async function visit(path,response) {
    const location={pathname:path,href:'https://example.test/'+path,reload(){reloads++;}};
    const history={get state(){return entries.get(path) ?? null;},replaceState(state){entries.set(path,state);}};
    const fetch=()=>{if (clearHistoryOnFetch) history.replaceState(null); return response();};
    const code=withBuildCheck(path,'<head></head>','old').match(/<script>(.*?)<\/script>/s)[1];
    runInNewContext(code,{URL,sessionStorage,location,...(hasHistory ? {history} : {}),fetch,
      console:{error:(...words)=>lines.push(words.join(' ')),warn:(...words)=>lines.push(words.join(' '))}});
    await new Promise(resolve=>setImmediate(resolve));
    return reloads;
  }
  return {visit,lines,values};
}
const version = build => async()=>({ok:true,json:async()=>({build})});

describe('Checking the published build',()=>{
  it('an old page reloads once with a session store and no history API',async()=>{
    const browser=tab({hasHistory:false});
    assert.equal(await browser.visit('a.html',version('new')),1);
    assert.equal(await browser.visit('a.html',version('new')),1);
    assert.deepEqual(browser.lines,[]);
  });
  it('each old page reloads once per target build in the same tab',async()=>{
    const browser=tab();
    let previous=0;
    for (const build of ['first','second','first']) {
      const counts=[];
      for (const path of ['one/index.html','one/index.html','two/index.html','one/index.html']) {
        const total=await browser.visit(path,version(build));
        counts.push(total-previous);
        previous=total;
      }
      assert.deepEqual(counts,[1,0,1,0]);
    }
  });
  it('a legacy build value gives each old page its first reload under the same key',async()=>{
    const browser=tab({storedBuild:'new'});
    for (const [path,total] of [['a.html',1],['b.html',2],['a.html',2]]) {
      assert.equal(await browser.visit(path,version('new')),total);
    }
    assert.deepEqual([...browser.values.keys()],['ctales-reloaded']);
  });
  it('S1.03 reports a non-string build exactly once without reloading',async()=>{
    for (const build of [7,null,undefined]) {
      const browser=tab();
      assert.equal(await browser.visit('a.html',version(build)),0);
      assert.equal(browser.lines.length,1);
      assert.match(browser.lines[0],/build.*string/i);
    }
  });
  it('S1.04 reloads once without session storage',async()=>{
    const browser=tab({blocked:true,clearHistoryOnFetch:true});
    assert.equal(await browser.visit('a.html',version('new')),1);
    assert.equal(await browser.visit('a.html',version('new')),1);
    assert.equal(await browser.visit('a.html',version('newer')),2);
  });
  it('S1.04 reports a failed fetch, HTTP response or JSON parse once and keeps the page',async()=>{
    for (const fetch of [async()=>{throw Error('offline');},async()=>({ok:false,status:404}),
      async()=>({ok:true,json:async()=>{throw SyntaxError('bad JSON');}})]) {
      const browser=tab();
      assert.equal(await browser.visit('a.html',fetch),0);
      assert.equal(browser.lines.length,1);
      assert.match(browser.lines[0],/offline|404|bad JSON/);
    }
  });
});
