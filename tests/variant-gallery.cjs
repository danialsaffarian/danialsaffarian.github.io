// npm install --no-save jsdom@26 && node --test tests/variant-gallery.cjs
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {JSDOM} = require('jsdom');
const source = require('fs').readFileSync(__dirname+'/../assets/app.js','utf8');
function setup(){
  const w = new JSDOM(`<img id="detailImg" src="cover"><span id="pdCounter"></span>
    <select id="detail-variant-select"><option>مدل ۱</option><option>مشکی</option></select>
    <button class="pd-chip" data-v="مشکی"></button><button id="detail-buy-btn"></button>
    <div id="detail-variant-status"></div><div class="pd-thumb"></div><div class="pd-thumb"></div>
    <div class="card"><select class="variant-select"><option>مشکی</option></select>
    <button class="buy-btn"></button><div class="variant-status"></div></div>
    <img class="card-photo" data-pid="1"><input id="adminProdImage" value="cover,black">
    <div id="apfVars"></div>`,{runScripts:'outside-only'}).window;
  const p={id:1,images:['cover','black'],thumbs:['cover-sm','black-sm'],
    variants:[{name:'مدل ۱',available:true},{name:'مشکی',available:false}],
    variantImages:{'مشکی':'black','مدل ۱':'cover'}};
  Object.assign(w,{currentDetailProduct:p,products:[p],detailImageIndex:0,cardImageIndex:{},cardChoices:new Map(),
    Image:class {complete=true},toFa:String,viaRelay:String,preloadNextImage(){},LOW_STOCK_THRESHOLD:3});
  for(const name of ['pickDetailVariant','onDetailVariantChange','variantStatusHtml','setDetailImage','swapImageSrc',
    'onVariantChange','setCardImage','variantImageIndex','admVarRow','escapeHtml','getAdminProdImages',
    'variantPhotoOptions','readVariantImages','refreshVariantPhotos']){
    const start=source.indexOf('function '+name+'(');
    if(start>=0) w.eval(source.slice(start,source.indexOf('\n}',start)+2));
  }
  return w;
}
test('chip updates image, zoom index, thumbnail, counter and stock',()=>{
  const w=setup(), d=w.document;
  w.pickDetailVariant(d.querySelector('.pd-chip'));
  assert.equal(d.querySelector('img').src,'black');
  assert.equal(w.detailImageIndex,1);
  assert.equal(d.querySelectorAll('.pd-thumb')[1].className,'pd-thumb on');
  assert.equal(d.querySelector('#pdCounter').textContent,'2 / 2');
  assert.ok(d.querySelector('#detail-buy-btn').disabled);
  d.querySelector('select').selectedIndex=0;
  w.onDetailVariantChange();
  assert.equal(w.detailImageIndex,0);
});
test('card uses thumbnail',()=>{
  const w=setup();
  w.onVariantChange(1,w.document.querySelector('.variant-select'));
  assert.equal(w.document.querySelector('.card-photo').src,'black-sm');
});
test('late downloads cannot override a quick return to cover',()=>{
  const w=setup(), img=w.document.querySelector('img');
  let loader;
  w.Image=class {constructor(){loader=this}};
  w.swapImageSrc(img,'black'); w.swapImageSrc(img,'cover'); loader.onload();
  assert.equal(img.src,'cover');
});
test('admin mapping survives reorder and drops deleted photos',()=>{
  const w=setup(), d=w.document;
  d.querySelector('#apfVars').innerHTML=w.admVarRow({name:'مشکی',qty:'1',price:'',photo:'black'});
  d.querySelector('#adminProdImage').value='black,cover';
  w.refreshVariantPhotos();
  assert.equal(w.readVariantImages()['مشکی'],'black');
  d.querySelector('#adminProdImage').value='cover';
  w.refreshVariantPhotos();
  assert.equal(w.readVariantImages()['مشکی'],undefined);
});
test('deleted mapping and single photo keep cover, relay uses gallery URL',()=>{
  const w=setup(),p=w.currentDetailProduct;
  const v=p.variants[1];
  p.images=['cover','relay/black'];
  w.viaRelay=u=>'relay/'+u;
  assert.equal(w.variantImageIndex(p,v),1);
  p.images=['cover'];
  assert.equal(w.variantImageIndex(p,v),0);
  p.variantImages={};
  assert.equal(w.variantImageIndex(p,v),0);
});
