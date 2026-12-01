const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readBarcode}=require('../api/commerce');
const config={enabled:true,storeUrl:'https://enfantillagestore.com'};
test('barcode lookup asks only the fixed store endpoint and returns a product ID or null',async()=>{
 const id=await readBarcode(config,'4893156055460',async url=>{
  assert.equal(url.origin+url.pathname,'https://enfantillagestore.com/wp-json/enfantillage/v1/barcode');
  assert.equal(url.searchParams.get('code'),'4893156055460');
  return {ok:true,json:async()=>({id:57351})};
 });
 assert.equal(id,57351);
 assert.equal(await readBarcode(config,'4M-05546',async()=>({ok:true,json:async()=>({id:null})})),null);
 assert.equal(await readBarcode(config,'4M-05546',async()=>({ok:true,json:async()=>({id:'57351'})})),null);
});
test('codes with odd characters are refused before any request',async()=>{
 const noFetch=()=>{throw new Error('Unexpected fetch');};
 for(const bad of ['', 'ab', '<script>', '123 456', 'a'.repeat(41), '../x', null]) await assert.rejects(()=>readBarcode(config,bad,noFetch),/Invalid code/);
});
