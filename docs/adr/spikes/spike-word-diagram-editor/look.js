return await Word.run(async (ctx)=>{const out={};
  const ccs=ctx.document.contentControls; ccs.load('items/tag'); await ctx.sync();
  for(const c of ccs.items){const o=c.getOoxml(); await ctx.sync(); const b=/<w:body>[\s\S]*?<w:sectPr/.exec(o.value)[0].replace(/ (w14:paraId|w14:textId|w:rsid\w*|wp14:anchorId|wp14:editId)="[^"]*"/g,'');
   const h=[...new Uint8Array(await crypto.subtle.digest('SHA-1',new TextEncoder().encode(b)))].slice(0,5).map(x=>x.toString(16)).join('');
   const dm=/<dgm:dataModel[\s\S]*?<\/dgm:dataModel>/.exec(o.value)?.[0]??'';
   out[c.tag]=[b.length,h,dm.length]; (window.__d??={}); (window.__d[c.tag]??=[]).push(b);}
  return JSON.stringify(out)});
