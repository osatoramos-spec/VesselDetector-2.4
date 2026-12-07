const {test} = require('node:test');
const assert = require('node:assert/strict');
const {compression} = require('../src/analysis');
const study = {id:'5b370995-07e0-4c82-986f-a62196cf4612',model:'a'.repeat(64),kind:'DICOM',total:3,
  frames:[80,40,0].map((vein,index)=>({vein,artery:12,index,ms:index*120}))};
test('half the venous mask gives 50%',()=>assert.equal(compression(study.frames,0,1).percent,50));
test('missing mask, no selection, reversed phases, same frame and increased area are indeterminate',()=>{
  for(const [a,b] of [[0,2],[null,1],[1,0],[0,0],[0,8]]) assert.ok(compression(study.frames,a,b).reason);
  assert.ok(compression([{vein:1},{vein:2}],0,1).reason);
});
