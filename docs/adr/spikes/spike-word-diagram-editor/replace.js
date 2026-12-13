const xml=await (await fetch('/fixtures/sequence.xml')).text();
return await Word.run(async (ctx)=>{
  const cc=ctx.document.contentControls.getByTag('md2n:test4').getFirst();
  cc.insertOoxml(xml,'Replace'); cc.tag='md2n:new'; await ctx.sync();
  return 'ok'});
