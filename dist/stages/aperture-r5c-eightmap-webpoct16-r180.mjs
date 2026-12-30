/** Scope-locked public WIP support for the exact Aperture GLB. No source/archive provenance. */
export const PIN=Object.freeze({"id":"stage-wip-aperture-r5c-eightmap-webpoct16-20261230","file":"stages/aperture-wip-r5c-eightmap-webpoct16-20261230.glb","poster":"stages/aperture-wip-r5c-eightmap-webpoct16-20261230.webp","bytes":33118896,"sha":"a3af33d64a5fff836e97bc07108b5e727929dcffe670daf64e1f866ed109a57a","maxBytes":35000000});
export const SPEC={"revision":"r180-static-diffuse-rgbm-v1","maps":[{"texture":17,"size":[2048,2048],"range":16,"owners":[{"node":15,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"concrete"}]}]},{"texture":18,"size":[2048,2048],"range":16,"owners":[{"node":23,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"white"}]}]},{"texture":19,"size":[2048,2048],"range":16,"owners":[{"node":16,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"charcoal"}]},{"node":17,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"charcoal"}]},{"node":18,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"charcoal"}]},{"node":22,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"charcoal"}]}]},{"texture":20,"size":[1024,1024],"range":32,"owners":[{"node":1311,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"Campaign original painted moss linen"},{"primitive":1,"sourceMaterial":"Painted cloth folded edge"}]},{"node":157,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"walnut"}]},{"node":158,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"rust"}]}]},{"texture":21,"size":[1024,1024],"range":16,"owners":[{"node":1350,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"Campaign charcoal honed stone"}]},{"node":1431,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"oak"}]},{"node":1432,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"oak"}]}]},{"texture":22,"size":[2048,2048],"range":16,"owners":[{"node":0,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"fabric"}]},{"node":1,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"fabric"}]},{"node":29,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"acoustic"}]},{"node":30,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"acoustic"}]}]},{"texture":23,"size":[2048,2048],"range":16,"owners":[{"node":19,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"charcoal"}]},{"node":20,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"charcoal"}]},{"node":21,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"charcoal"}]}]},{"texture":24,"size":[1024,1024],"range":16,"owners":[{"node":653,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"white"}]},{"node":658,"primitiveMaterials":[{"primitive":0,"sourceMaterial":"teal"}]}]}]};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const need=(x,m)=>{if(!x)throw Error('Aperture exact WIP: '+m);};
export function related(v){
  return !!v&&(v.id===PIN.id||v.file===PIN.file||v.poster===PIN.poster||v.sha===PIN.sha);
}
export function exactEntry(v){
  return !!v&&v.id===PIN.id&&v.file===PIN.file&&v.poster===PIN.poster&&
    v.bytes===PIN.bytes&&v.bytes<=PIN.maxBytes&&v.sha===PIN.sha&&
    eq(v.previewPBRBake,SPEC)&&
    !('versions'in v)&&!('previewBakedMaterials'in v)&&!('previewSourceProbe'in v)&&
    !('previewLayeredView'in v)&&!('previewStatus'in v)&&!('previewLighting'in v);
}
const digest=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
export async function loadVerified({entry,loader,baseURL,fetcher=fetch,hashBuffer=digest}){
  need(exactEntry(entry),'asset metadata identity');
  const response=await fetcher(new URL(entry.file,baseURL).href);
  need(response.ok,'asset fetch');
  const declared=response.headers.get('Content-Length');
  if(declared!==null)need(/^\d+$/.test(declared)&&Number(declared)<=PIN.maxBytes,'declared cap');
  need(response.body?.getReader,'bounded streaming unavailable');
  const reader=response.body.getReader(), data=new Uint8Array(PIN.bytes);let bytes=0;
  try {
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      need(value instanceof Uint8Array&&bytes+value.byteLength<=PIN.bytes&&bytes+value.byteLength<=PIN.maxBytes,'actual byte cap');
      data.set(value,bytes);bytes+=value.byteLength;
    }
  }catch(e){try{await reader.cancel();}catch{}throw e;}
  finally{reader.releaseLock();}
  need(bytes===PIN.bytes,'exact byte count');
  need(await hashBuffer(data.buffer)===PIN.sha,'asset SHA');
  return {result:await loader.parseAsync(data.buffer,baseURL),verifiedSha:PIN.sha};
}
// These values are the public GLB's node/mesh/attribute identities, not external source data.
const curtains={
  0:{name:'west_blackout_curtain',mesh:1638,indices:5869,attrs:{POSITION:5867,NORMAL:5868,_FAB_LIGHTMAP_UV:5870}},
  1:{name:'partition_blackout_curtain',mesh:1639,indices:5873,attrs:{POSITION:5871,NORMAL:5872,_FAB_LIGHTMAP_UV:5874}}
};
const fields=['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap','transmissionMap','clearcoatMap','clearcoatNormalMap','clearcoatRoughnessMap','specularIntensityMap','specularColorMap','sheenColorMap','sheenRoughnessMap','thicknessMap','lightMap'];
const sig=m=>({name:m.name,metalness:m.metalness,roughness:m.roughness,opacity:m.opacity,transparent:m.transparent,side:m.side,color:m.color?.toArray(),normalScale:m.normalScale?.toArray(),emissive:m.emissive?.toArray(),emissiveIntensity:m.emissiveIntensity,transmission:m.transmission,ior:m.ior,sheen:m.sheen,sheenColor:m.sheenColor?.toArray(),sheenRoughness:m.sheenRoughness,clearcoat:m.clearcoat,clearcoatRoughness:m.clearcoatRoughness,specularIntensity:m.specularIntensity,specularColor:m.specularColor?.toArray(),toneMapped:m.toneMapped});
const attr=(g,name)=>g.getAttribute(name);
export async function applyExact({THREE:T,result,entry,verifiedSha,applyStaticPBRBake,compile}){
  need(T.REVISION==='180'&&exactEntry(entry)&&verifiedSha===PIN.sha,'exact asset opt-in');
  const j=result.parser.json,all=[];
  result.scene.traverse(o=>{if(o.isMesh)all.push(o);});
  const original=new Map(all.map(o=>[o,o.material]));
  const targets=[],aliasRows=[],texturePrior=new Map(),assigned=new Set();
  let disposed=false,mutated=false;
  function cleanup(){
    if(disposed)return;disposed=true;
    const clones=new Set();
    if(mutated)for(const o of all){const prior=original.get(o);if(o.material!==prior){if(!Array.isArray(o.material)&&o.material?.dispose)clones.add(o.material);o.material=prior;}}
    for(const row of aliasRows)if(row.installed&&attr(row.geom,'uv1')===row.alias)row.geom.deleteAttribute('uv1');
    for(const clone of clones)clone.dispose();
    // All atlases have been independently checked as dedicated; no ordinary source map is touched.
    for(const [t,prior]of texturePrior){Object.assign(t,prior);t.needsUpdate=true;t.dispose();}
  }
  try{
    for(const map of SPEC.maps){
      const jt=j.textures?.[map.texture],image=map.texture-4;
      need(jt?.extensions?.EXT_texture_webp?.source===image&&!('source'in jt)&&jt.sampler===map.texture-16&&j.images?.[image]?.mimeType==='image/webp','exact WebP atlas '+map.texture);
      const tex=await result.parser.getDependency('texture',map.texture);
      need(tex?.image?.width===map.size[0]&&tex.image.height===map.size[1]&&!texturePrior.has(tex),'atlas dimensions and identity');
      for(const o of all)for(const m of [].concat(o.material))need(!fields.some(k=>m[k]===tex),'atlas already source-bound');
      texturePrior.set(tex,{channel:tex.channel,colorSpace:tex.colorSpace,minFilter:tex.minFilter,magFilter:tex.magFilter,generateMipmaps:tex.generateMipmaps,premultiplyAlpha:tex.premultiplyAlpha});
      for(const owner of map.owners){
        need(!assigned.has(owner.node),'duplicate node row');assigned.add(owner.node);
        const found=[];result.scene.traverse(o=>{if(result.parser.associations.get(o)?.nodes===owner.node)found.push(o);});
        need(found.length===1,'node root '+owner.node);
        const roots=found[0], loaded=[];roots.traverse(o=>{if(o.isMesh)loaded.push(o);});
        const n=j.nodes?.[owner.node],jm=j.meshes?.[n?.mesh];
        need(jm?.primitives?.length===owner.primitiveMaterials.length&&loaded.length===owner.primitiveMaterials.length,'primitive group '+owner.node);
        for(const expected of owner.primitiveMaterials){
          const p=jm.primitives[expected.primitive];
          need(p&&j.materials?.[p.material]?.name===expected.sourceMaterial,'JSON material identity');
          const candidates=loaded.filter(o=>{const a=result.parser.associations.get(o);return a?.meshes===n.mesh&&a?.primitives===expected.primitive;});
          need(candidates.length===1,'loaded primitive identity');
          const obj=candidates[0],orig=obj.material,geom=obj.geometry;
          need(!Array.isArray(orig)&&orig?.isMeshStandardMaterial&&orig.name===expected.sourceMaterial&&orig.metalness===0&&orig.opacity===1&&!orig.transparent&&!orig.normalMap&&!orig.lightMap&&String(orig.onBeforeCompile)===String(T.Material.prototype.onBeforeCompile),'receiver PBR identity');
          need(!targets.some(r=>r.obj===obj),'duplicate receiver');
          if(owner.node===658)need(orig.isMeshPhysicalMaterial===true&&orig.clearcoat===j.materials[p.material].extensions?.KHR_materials_clearcoat?.clearcoatFactor&&orig.clearcoatRoughness===0,'live clearcoat');
          if(owner.node===1431||owner.node===1432)need(!!orig.map,'oak source map');
          if(owner.node===0||owner.node===1){
            const q=curtains[owner.node];
            need(map.texture===22&&expected.primitive===0&&expected.sourceMaterial==='fabric'&&n.name===q.name&&n.mesh===q.mesh&&p.indices===q.indices&&p.material===0&&eq(p.attributes,q.attrs)&&!('TEXCOORD_0'in p.attributes)&&!('TEXCOORD_1'in p.attributes),'curtain semantic scope');
            const a=j.accessors?.[p.attributes._FAB_LIGHTMAP_UV];
            const alias=attr(geom,'_fab_lightmap_uv');
            need(a?.componentType===5126&&a.type==='VEC2'&&a.count===1216&&!a.normalized&&alias?.itemSize===2&&alias.count===1216&&!alias.normalized&&attr(geom,'position')?.count===1216&&attr(geom,'normal')?.count===1216&&!attr(geom,'uv')&&!attr(geom,'uv1')&&all.filter(o=>o.geometry===geom).length===1&&typeof geom.setAttribute==='function'&&typeof geom.deleteAttribute==='function','isolated curtain UV1 alias');
            aliasRows.push({geom,alias,installed:false});
          }else{
            need('TEXCOORD_0'in p.attributes&&'TEXCOORD_1'in p.attributes&&attr(geom,'uv')&&attr(geom,'uv1'),'normal UV0/UV1 binding');
          }
          targets.push({obj,orig,geom,tex,refs:fields.map(k=>orig[k]),signature:sig(orig)});
        }
      }
    }
    need(assigned.size===21&&targets.length===22&&texturePrior.size===8&&aliasRows.length===2,'receiver/atlas counts');
    mutated=true;
    for(const row of aliasRows){row.installed=true;row.geom.setAttribute('uv1',row.alias);need(attr(row.geom,'uv1')===row.alias&&!attr(row.geom,'uv'),'only temporary UV1 added');}
    // Existing public r180 shader path, unchanged. The two isolated aliases satisfy its UV1 guard.
    await applyStaticPBRBake(result,SPEC);
    for(const v of targets){
      const clone=v.obj.material;need(clone!==v.orig&&!Array.isArray(clone)&&clone.lightMap===v.tex&&clone.lightMapIntensity===1&&eq(sig(clone),v.signature)&&eq(sig(v.orig),v.signature)&&fields.every((k,i)=>v.orig[k]===v.refs[i]&&(k==='lightMap'||clone[k]===v.refs[i])),'PBR/source map preservation');
      // Exact stage-specific cache scope; the existing RGBM shader body is not modified.
      clone.customProgramCacheKey=()=>PIN.id;clone.needsUpdate=true;
    }
    need(all.every(o=>targets.some(v=>v.obj===o)||o.material===original.get(o)),'nonreceiver unchanged');
    if(compile)await compile();
    return {receiverCount:22,mapCount:8,aliasCount:2,dispose:cleanup};
  }catch(e){cleanup();throw e;}
}
