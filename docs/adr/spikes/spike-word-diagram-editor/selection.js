return await Word.run(async (ctx)=>{
  const out={}; const s=ctx.document.getSelection(); s.load('isEmpty,text,style'); 
  const cc=s.parentContentControlOrNullObject; cc.load('id,tag');
  const inner=s.contentControls; inner.load('items/tag');
  const b=s.parentBody; b.load('type'); 
  await ctx.sync(); out.sel=s.toJSON(); out.parent=cc.isNullObject?null:cc.tag; out.inner=inner.items.map(x=>x.tag); out.body=b.type;
  try{const o=s.getOoxml(); await ctx.sync(); out.ooxml=o.value.length; out.has=[/w:drawing/.test(o.value),/w:pict/.test(o.value),/wpc:wpc/.test(o.value),/dgm:relIds/.test(o.value)]}catch(e){out.ooxmlErr=e.code}
  return JSON.stringify(out);
});
