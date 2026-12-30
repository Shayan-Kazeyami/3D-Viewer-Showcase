import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt/meshopt_decoder.mjs';
import { FAB_VENUES } from './fab-venues.js';
import { PIN as APERTURE_PIN,related as apertureRelated,exactEntry as apertureEntry,loadVerified as loadApertureVerified,applyExact as applyApertureExact } from './stages/aperture-r5c-eightmap-webpoct16-r180.mjs';
const el = id => document.getElementById(id);
const [stage,slot,select,poster,name,rev,notice,metrics] = ['stage','canvas-slot','venues','poster','name','revision','notice','metrics'].map(el);
async function getStages(path='./stages/catalog.json'){
 try {
  const resp=await fetch(path,{signal:AbortSignal.timeout(3000)});
  if(!resp.ok)return [];
  const items=await resp.json();if(!Array.isArray(items))return [];
  const ids=new Set();
  return items.slice(0,80).filter(v=>{
   const valid=v&&typeof v.id==='string'&&/^stage-[a-z0-9-]{1,65}$/.test(v.id)&&!ids.has(v.id)
    &&typeof v.title==='string'&&v.title.trim()&&v.title.length<=100
    &&typeof v.revision==='string'&&v.revision.length<=120
    &&typeof v.file==='string'&&/^stages\/[a-z0-9-]+\.glb$/.test(v.file)
    &&typeof v.poster==='string'&&/^stages\/[a-z0-9-]+\.webp$/.test(v.poster)
    &&Number.isInteger(v.bytes)&&v.bytes>0&&(apertureRelated(v)?path==='./stages/wip-catalog.json'&&apertureEntry(v):v.bytes<=(path==='./stages/wip-catalog.json'?(v.id==='stage-wip-basalt-r4b-architecture-bake-20261227'?90000000:80000000):25000000));
   if(valid)ids.add(v.id);
   return !!valid;
  });
 }catch{return []}
}
function addGroup(label,items){
 if(!items.length)return;
 const group=document.createElement('optgroup');group.label=label;
 for(const v of items){const option=document.createElement('option');option.value=v.id;option.textContent=v.title;group.append(option);}
 select.append(group);
}
const [stages,provisionalWips]=await Promise.all([getStages(),getStages('./stages/wip-catalog.json')]);
const WIP_PREFIX='stage-wip-';
const occupied=new Set([...FAB_VENUES,...stages].map(v=>v.id));
const wips=provisionalWips.filter(v=>v.id.startsWith(WIP_PREFIX)&&!occupied.has(v.id));
const models=[...FAB_VENUES,...stages,...wips];
addGroup('Fab venue concepts',FAB_VENUES);addGroup('Stages',stages);addGroup('Working previews — not final',wips);
if(stages.length)el('count').textContent=FAB_VENUES.length+' venues · '+stages.length+' stages';
if(wips.length)el('count').textContent+=' · '+wips.length+' working preview'+(wips.length===1?'':'s');
let renderer, model, serial=0, loadedBytes=0, home=null, preset=false;
let wipView=null;
function validWipView(v){
 const triple=a=>Array.isArray(a)&&a.length===3&&a.every(x=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<10000);
 if(!v||!triple(v.eye)||!triple(v.target)||!Number.isFinite(v.fov)||v.fov<15||v.fov>100)return null;
 if(Math.hypot(...v.eye.map((x,i)=>x-v.target[i]))<0.1)return null;
 return v;
}
const scene=new T.Scene();scene.background=new T.Color(0x23343e);
const camera=new T.PerspectiveCamera(43,1,.025,300);
const hemi=new T.HemisphereLight(0xe6f3ff,0x9d7b67,2.15);
const key=new T.DirectionalLight(0xffe9db,2.5);key.position.set(5,8,4);
const fill=new T.DirectionalLight(0xc8d9ff,1.1);fill.position.set(-4,3,-5);
scene.add(hemi,key,fill);
let controls;
try {
 renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
 slot.append(renderer.domElement);controls=new OrbitControls(camera,renderer.domElement);
 controls.enableDamping=true;
} catch { renderer=null; }
const textureRefs=(o,into)=>{
 if(!o.material)return;
 for(const m of [].concat(o.material)){
  for(const v of Object.values(m))if(v?.isTexture)into.add(v);
  for(const u of Object.values(m.uniforms||{}))
   for(const v of [].concat(u.value))if(v?.isTexture)into.add(v);
 }
};
const releasedTextures=new WeakSet(), releasedInstances=new WeakSet();
const sourceProbeTargets=new WeakMap(),apertureBakeTargets=new WeakMap();
function dispose(root){
 const apertureTarget=apertureBakeTargets.get(root);if(apertureTarget){apertureTarget.dispose();apertureBakeTargets.delete(root);}
 const probeTarget=sourceProbeTargets.get(root);if(probeTarget){probeTarget.dispose();sourceProbeTargets.delete(root);}
 const geos=new Set(),mats=new Set(),tex=new Set(),inst=new Set(),keep=new Set();
 // Caller removes an outgoing root. A stale root was never attached. Preserve app ownership
 // and any identity still used by the live root (late parse must not evict active textures).
 for(const t of [scene.background,scene.environment])if(t?.isTexture)keep.add(t);
 scene.traverse(o=>textureRefs(o,keep));
 root.traverse(o=>{
  if(o.geometry)geos.add(o.geometry);
  if(o.material)for(const m of [].concat(o.material))mats.add(m);
  if(o.isInstancedMesh)inst.add(o);
  textureRefs(o,tex);
 });
 for(const o of inst)if(!releasedInstances.has(o)){o.dispose();releasedInstances.add(o);}
 for(const g of geos)g.dispose();for(const m of mats)m.dispose();
 for(const t of tex)if(!keep.has(t)&&!releasedTextures.has(t)){t.dispose();releasedTextures.add(t);}
}
function resize(){if(!renderer)return;camera.aspect=stage.clientWidth/Math.max(stage.clientHeight,1);camera.updateProjectionMatrix();renderer.setSize(stage.clientWidth,stage.clientHeight,false);}
// Private opt-in square-pixel framing for one admitted Switchback model only.
const scenicGallery={
 key:'fabv15-scenic-r01',
 cssToken:'fabv15-scenic-css-r02',
 id:'fabv15',
 file:'fab/fabv15-ad28dd3b7159.glb',
 sha:'ad28dd3b715998c82613bef0452f6aed70a8f42d0cb46e4600d1862c4ac87611',
 revision:'W01 · Traverse gallery',
 eye:[-1.13,1.60,-4.40],target:[4.80,1.79,-8.55],up:[0,1,0],
 fov:43,near:.025,far:300,
};
let scenicEligible=false,scenicAvailable=false,scenicReturn=null;
const scenicToggle=document.createElement('button');
scenicToggle.id='scenic-gallery';
scenicToggle.type='button';
scenicToggle.hidden=true;
scenicToggle.textContent='Scenic gallery view';
scenicToggle.setAttribute('aria-controls','canvas-slot');
el('reset').after(scenicToggle);
function scenicSize(){
 const k=Math.floor(Math.min(stage.clientWidth/3,stage.clientHeight/2));
 return {width:3*k,height:2*k};
}
function syncScenicButton(){
 scenicToggle.hidden=!scenicAvailable;
 stage.classList.toggle('has-scenic-toggle',scenicAvailable);
 scenicToggle.disabled=scenicAvailable&&scenicSize().width<390;
 scenicToggle.textContent=scenicReturn?'Overview':scenicToggle.disabled?'Scenic gallery unavailable':'Scenic gallery view';
 scenicToggle.title=scenicToggle.disabled?'Scenic gallery needs a viewport at least 390 × 260 pixels.':'';
}
function scenicAllowed(v,version){
 return version==='default'&&v.id===scenicGallery.id&&v.file===scenicGallery.file&&v.sha===scenicGallery.sha&&v.revision===scenicGallery.revision;
}
// The two unversioned assets can be cached independently. Never enter Scenic while
// the matching containment rule is absent; if it disappears, restore stock Overview.
function refreshScenicAdmission(){
 const wasAvailable=scenicAvailable;
 scenicAvailable=scenicEligible&&getComputedStyle(stage).getPropertyValue('--kz-fabv15-scenic-css').trim()===scenicGallery.cssToken;
 // Resize may temporarily measure bare HTML during a live stylesheet replacement.
 // Reapply the saved Overview pose, not a new frame computed on that transient size.
 if(!scenicAvailable&&scenicReturn){
  const savedOverview=scenicReturn;
  leaveScenic();resize();applyPose(savedOverview);
 }
 if(wasAvailable!==scenicAvailable)syncScenicButton();
}
function onScenicStylesheetSignal(event){
 if(event.target instanceof HTMLLinkElement&&event.target.relList.contains('stylesheet'))refreshScenicAdmission();
}
document.head.addEventListener('load',onScenicStylesheetSignal,true);
document.head.addEventListener('error',onScenicStylesheetSignal,true);
new MutationObserver(()=>{if(scenicEligible)refreshScenicAdmission();}).observe(document.head,{
 childList:true,subtree:true,attributes:true,attributeFilter:['href','rel','media','disabled'],
});
function fitScenic(size){
 camera.aspect=1.5;camera.updateProjectionMatrix();
 slot.style.setProperty('--scenic-width',size.width+'px');
 slot.style.setProperty('--scenic-height',size.height+'px');
 renderer.setSize(size.width,size.height,false);
}
function leaveScenic(){
 if(!scenicReturn)return false;
 const prev=scenicReturn;scenicReturn=null;
 settleWithoutMomentum();
 camera.fov=prev.fov;camera.zoom=prev.zoom;camera.near=prev.near;camera.far=prev.far;
 camera.up.copy(prev.up);controls.minDistance=prev.minDistance;controls.maxDistance=prev.maxDistance;
 delete stage.dataset.scenicView;
 slot.style.removeProperty('--scenic-width');
 slot.style.removeProperty('--scenic-height');
 return true;
}
function enterScenic(){
 refreshScenicAdmission();
 if(!scenicAvailable||scenicToggle.disabled||!model||!renderer||!controls)return;
 const size=scenicSize();if(size.width<390)return;
 settleWithoutMomentum();
 scenicReturn={...takePose(),up:camera.up.clone()};
 const p=scenicGallery;
 camera.position.fromArray(p.eye);controls.target.fromArray(p.target);camera.up.fromArray(p.up);
 camera.fov=p.fov;camera.zoom=1;camera.near=p.near;camera.far=p.far;
 const radius=camera.position.distanceTo(controls.target);
 controls.minDistance=.75*radius;controls.maxDistance=2*radius;
 stage.dataset.scenicView=p.key;
 fitScenic(size);controls.update();syncScenicButton();
}
function resizeActiveView(){
 if(!renderer)return;
 if(scenicEligible)refreshScenicAdmission();
 if(scenicReturn){
  const size=scenicSize();
  if(size.width>=390){fitScenic(size);syncScenicButton();return;}
  leaveScenic();resize();frame();syncScenicButton();return;
 }
 resize();
 if(scenicAvailable)syncScenicButton();
}
scenicToggle.addEventListener('click',()=>{if(scenicReturn)resetView();else enterScenic();});
new ResizeObserver(resizeActiveView).observe(stage);
function frame(){if(!home||!controls)return;const [point,size]=home;
 if(wipView){camera.position.fromArray(wipView.eye);camera.up.set(0,1,0);camera.fov=wipView.fov;camera.near=.025;camera.far=Math.max(300,size*36);camera.updateProjectionMatrix();controls.target.fromArray(wipView.target);controls.minDistance=.1;controls.maxDistance=Math.max(20,size*6);controls.update();return;}
 const f=T.MathUtils.degToRad(camera.fov/2);const dist=(size*.53/Math.tan(Math.atan(Math.tan(f)*Math.min(1,camera.aspect))))*1.14;camera.position.copy(point).addScaledVector(new T.Vector3(1,.77,1.27).normalize(),dist);camera.near=Math.max(.01,dist/1000);camera.far=dist*36;camera.updateProjectionMatrix();controls.target.copy(point);controls.minDistance=dist*.12;controls.maxDistance=dist*6;controls.update();}
const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
const versionSelect=el('version-select');
function setVersion(base,wanted){
 const versions=Array.isArray(base.versions)?base.versions:[];
 const picked=versions.find(row=>row.key===wanted);
 versionSelect.replaceChildren();
 if(versions.length){
  const main=document.createElement('option');main.value='';main.textContent='Standard preview';versionSelect.add(main);
  for(const row of versions){const opt=document.createElement('option');opt.value=row.key;opt.textContent=row.label;versionSelect.add(opt);}
 }
 versionSelect.hidden=!versions.length;
 stage.classList.toggle('has-versions',versions.length>0);
 versionSelect.value=picked?.key||'';
 return picked;
}
const comparePins={r01:'516444ec9ced885e7b0419e43fb1ad904b222e96c8bcd4cc555b7cc1dd9b0bcf',r02:'ba50360ea8144dc61170d2c0d28bb2054d9b5b85140d60c14e61d55e5dddc5e8'};
function isComparable(id,key,sha){return id==='fabv16'&&typeof key==='string'&&Object.hasOwn(comparePins,key)&&comparePins[key]===sha;}
let comparisonPending=null;
let displayedComparison=null;
function takePose(){return {position:camera.position.clone(),target:controls.target.clone(),zoom:camera.zoom,fov:camera.fov,near:camera.near,far:camera.far,minDistance:controls.minDistance,maxDistance:controls.maxDistance};}
function carryPose(dest,version,displayed,pending,take){
 if(!dest)return null;
 if(displayed&&displayed!==version)return take();
 if(pending&&pending.version!==version)return pending.pose;
 return null;
}
function settleWithoutMomentum(){
 // OrbitControls r180 clears its integrated deltas with damping temporarily disabled.
 const damping=controls.enableDamping;controls.enableDamping=false;
 try{controls.update();}finally{controls.enableDamping=damping;}
}
function applyPose(p){
 settleWithoutMomentum();
 camera.position.copy(p.position);controls.target.copy(p.target);
 camera.zoom=p.zoom;camera.fov=p.fov;camera.near=p.near;camera.far=p.far;
 controls.minDistance=p.minDistance;controls.maxDistance=p.maxDistance;
 camera.updateProjectionMatrix();controls.update();
}
function resetView(){
 if(leaveScenic()){resize();syncScenicButton();}
 if(comparisonPending){comparisonPending.pose=null;comparisonPending.reset=true;}
 if(controls&&(displayedComparison||comparisonPending))settleWithoutMomentum();
 frame();
}
// WIP-only static diffuse receiver extension: preserve original PBR and live studio specular.
async function applyStaticPBRBake(result,spec){
 if(T.REVISION!=="180"||spec.revision!=="r180-static-diffuse-rgbm-v1"||!Array.isArray(spec.maps)||spec.maps.length<1||spec.maps.length>12)throw Error("Invalid WIP baked diffuse metadata");
 const assigned=new Set(),anchor="#include <aomap_fragment>",patch=`
vec2 fab_p=vLightMapUv*fabMapSize-vec2(0.5);vec2 fab_i=floor(fab_p);vec2 fab_f=fract(fab_p);
vec4 fab00=texture2D(lightMap,(fab_i+vec2(0.5,0.5))/fabMapSize);vec4 fab10=texture2D(lightMap,(fab_i+vec2(1.5,0.5))/fabMapSize);vec4 fab01=texture2D(lightMap,(fab_i+vec2(0.5,1.5))/fabMapSize);vec4 fab11=texture2D(lightMap,(fab_i+vec2(1.5,1.5))/fabMapSize);
vec3 fab_diffuse=mix(mix(fab00.rgb*fab00.a,fab10.rgb*fab10.a,fab_f.x),mix(fab01.rgb*fab01.a,fab11.rgb*fab11.a,fab_f.x),fab_f.y)*fabRGBMRange;
reflectedLight.directDiffuse=vec3(0.0);reflectedLight.indirectDiffuse=fab_diffuse*3.141592653589793*BRDF_Lambert(material.diffuseColor);
`;
 for(const map of spec.maps){if(!Number.isInteger(map.texture)||map.texture<0||!Array.isArray(map.size)||map.size.length!==2||map.size.some(x=>!Number.isInteger(x)||x<64||x>4096)||!Number.isFinite(map.range)||map.range<=0||map.range>65536||!Array.isArray(map.owners)||!map.owners.length)throw Error("Invalid irradiance atlas");
 const tex=await result.parser.getDependency("texture",map.texture);if(!tex?.image||tex.image.width!==map.size[0]||tex.image.height!==map.size[1])throw Error("Irradiance texture metadata mismatch");tex.channel=1;tex.colorSpace=T.LinearSRGBColorSpace;tex.minFilter=T.NearestFilter;tex.magFilter=T.NearestFilter;tex.generateMipmaps=false;tex.premultiplyAlpha=false;tex.needsUpdate=true;
 for(const row of map.owners){if(!Number.isInteger(row.node)||assigned.has(row.node)||(!Array.isArray(row.primitiveMaterials)&&typeof row.sourceMaterial!=="string"))throw Error("Invalid static receiver identity");const found=[];result.scene.traverse(o=>{if(result.parser.associations.get(o)?.nodes===row.node)found.push(o)});if(found.length!==1)throw Error("Static receiver node mismatch");const meshes=[];found[0].traverse(o=>{if(o.isMesh)meshes.push(o)});const expected=row.primitiveMaterials||[{primitive:0,sourceMaterial:row.sourceMaterial}];if(meshes.length!==expected.length||!expected.length||expected.some(x=>!Number.isInteger(x.primitive)||typeof x.sourceMaterial!=="string")||new Set(expected.map(x=>x.primitive)).size!==expected.length)throw Error("Static receiver primitive mismatch");const primitiveIndices=new Set();for(let i=0;i<meshes.length;i++){const o=meshes[i],idx=result.parser.associations.get(o)?.primitives??i,ex=expected.find(x=>x.primitive===idx),m=o.material;if(!ex||primitiveIndices.has(idx))throw Error("Static receiver primitive identity mismatch");primitiveIndices.add(idx);if(Array.isArray(m)||!o.geometry.getAttribute("uv1")||!m?.isMeshStandardMaterial||m.name!==ex.sourceMaterial||m.transmission>0||m.metalness>.25||m.transparent||m.emissive.getHex()!==0||m.lightMap)throw Error("Unsupported static PBR receiver");const clone=m.clone();if(["map","normalMap","roughnessMap","metalnessMap","aoMap","emissiveMap"].some(k=>clone[k]!==m[k]))throw Error("Static receiver texture identity mismatch");clone.lightMap=tex;clone.lightMapIntensity=1;clone.onBeforeCompile=sh=>{if(sh.fragmentShader.split(anchor).length!==2)throw Error("Static diffuse shader version mismatch");sh.uniforms.fabMapSize={value:new T.Vector2(...map.size)};sh.uniforms.fabRGBMRange={value:map.range};sh.fragmentShader="uniform vec2 fabMapSize; uniform float fabRGBMRange;"+String.fromCharCode(10)+sh.fragmentShader.replace(anchor,anchor+patch)};clone.customProgramCacheKey=()=>"fab-pbr-static-rgbm-r180-v1";clone.needsUpdate=true;o.material=clone;}assigned.add(row.node);}
 }
}
// Exact Helio WIP source-derived single-point specular probe (not parallax-corrected).
function helioProbeOwner(result,node){let f=[];result.scene.traverse(o=>{if(result.parser.associations.get(o)?.nodes===node)f.push(o)});if(f.length!==1)throw Error('exact node '+node+' got '+f.length);let ms=[];f[0].traverse(x=>{if(x.isMesh)ms.push(x)});return ms}
async function applyHelioSourceProbe(result,p){const anchor='#include <aomap_fragment>';if(T.REVISION!=='180'||p.primitives?.length!==129||p.materials?.length!==2||p.sha!=='664d54a851cf4e7bda2fe4f09f62f0b907b9964b9e38e90669a1d195c0f6fb05'||p.bufferView!==1445||p.revision!=='r180-source-probe-specular-v1'||p.width!==1024||p.height!==512||!Number.isInteger(p.bufferView)||!p.directStudioSpecularDisabled||!p.environmentDiffuseDisabled||!Array.isArray(p.primitives)||!p.primitives.length)throw Error('source probe scope');const raw=await result.parser.getDependency('bufferView',p.bufferView);if(raw.byteLength!==p.width*p.height*3*4)throw Error('source probe byte length');const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',raw))].map(x=>x.toString(16).padStart(2,'0')).join('');if(hash!==p.sha)throw Error('source probe SHA');const src=new Float32Array(raw),rgba=new Float32Array(p.width*p.height*4);let peak=0;for(let i=0,j=0;i<src.length;i+=3,j+=4){for(let k=0;k<3;k++){let x=src[i+k];if(!Number.isFinite(x)||x<0)throw Error('source probe nonfinite');rgba[j+k]=x;peak=Math.max(peak,x)}rgba[j+3]=1}const tex=new T.DataTexture(rgba,p.width,p.height,T.RGBAFormat,T.FloatType);tex.colorSpace=T.LinearSRGBColorSpace;tex.mapping=T.EquirectangularReflectionMapping;tex.flipY=false;tex.minFilter=T.LinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=false;tex.needsUpdate=true;const pmrem=new T.PMREMGenerator(renderer);const rt=pmrem.fromEquirectangular(tex);pmrem.dispose();tex.dispose();sourceProbeTargets.set(result.scene,rt);const env=rt.texture,probeRecords=[],assigned=new Set();const srcChunk=T.ShaderChunk.lights_fragment_maps,needle='iblIrradiance += getIBLIrradiance( geometryNormal );';if(srcChunk.split(needle).length!==2)throw Error('exact r180 irradiance anchor');const noDiffuse=srcChunk.replace(needle,'/* FAB source probe specular only: no extra diffuse irradiance */');for(const row of p.primitives){const ms=helioProbeOwner(result,row.node),o=ms.find((x,i)=>(result.parser.associations.get(x)?.primitives??i)===row.primitive);const ex=p.materials.find(x=>x.materialIndex===row.materialIndex),m=o?.material;const j=result.parser.json.materials[row.materialIndex];if(!o||assigned.has(o.uuid)||!ex||Array.isArray(m)||!m.isMeshStandardMaterial||m.name!==ex.name||j.name!==ex.name||m.metalness!==ex.metallic||m.roughness!==ex.roughness||m.transmission>0||m.transparent||m.emissive.getHex()!==0||m.envMap||m.lightMap)throw Error('exact source probe material '+row.node+' '+m?.name);assigned.add(o.uuid);const clone=m.clone();for(const k of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap'])if(clone[k]!==m[k])throw Error('probe original source texture identity');clone.envMap=env;clone.envMapIntensity=1;clone.onBeforeCompile=sh=>{if(sh.fragmentShader.split('#include <lights_fragment_maps>').length!==2||sh.fragmentShader.split(anchor).length!==2)throw Error('source probe shader version');sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_maps>',noDiffuse).replace(anchor,anchor+'\nreflectedLight.directSpecular=vec3(0.0);\n')};clone.customProgramCacheKey=()=> 'fab-source-probe-specular-r180-v1';clone.needsUpdate=true;o.material=clone;probeRecords.push({node:row.node,primitive:row.primitive,material:m.name,metalness:m.metalness,roughness:m.roughness,originalTexturesExact:true})}if(assigned.size!==129)throw Error('Helio probe target count');return {sourceSHA:hash,peak,records:probeRecords,environmentDiffuseDisabled:true,directStudioSpecularDisabled:true}}
// Exact stage opt-in only: source asset hash, private registry reduced to render signatures.
const FROSTLINE_WIP_ID='stage-wip-frostline-r4c-layered-bake-20261228', FROSTLINE_WIP_SHA='7db7e3050e6c83a469fc1c84f0c1b73a18209e408745c9af8861abe3c7e54b8d', FROSTLINE_REGISTRY_SHA='9884397a5a66461a8fa2a4331b5dc7ea8383309a21d9adb0a777ca15b59fde4d';
let frostlineRuntime=null, frostlineEnvironment=null, frostlinePriorEnvironment=null;
const hashBuffer=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
function clearFrostline(){
 if(frostlineRuntime){frostlineRuntime.dispose();frostlineRuntime=null;}
 if(frostlineEnvironment){scene.environment=frostlinePriorEnvironment.texture;scene.environmentIntensity=frostlinePriorEnvironment.intensity;frostlineEnvironment.dispose();frostlineEnvironment=null;frostlinePriorEnvironment=null;}
}
async function exactFrostlineLoad(v){
 if(v.id!==FROSTLINE_WIP_ID||v.sha!==FROSTLINE_WIP_SHA||v.file!=='stages/frostline-wip-r4c-layered-bake-20261228.glb'||v.bytes!==63437644)throw Error('Frostline exact asset identity');
 const resp=await fetch('./'+v.file);if(!resp.ok)throw Error('Frostline asset fetch');const buf=await resp.arrayBuffer();
 if(buf.byteLength!==v.bytes||await hashBuffer(buf)!==FROSTLINE_WIP_SHA)throw Error('Frostline asset integrity');
 return {result:await loader.parseAsync(buf,new URL('./',location.href).href),verifiedSha:FROSTLINE_WIP_SHA};
}
async function installFrostline(result,verifiedSha,current){
 const [mod,rr]=await Promise.all([import('./stages/frostline-layered-r180-v1.mjs'),fetch('./stages/frostline-layered-runtime-registry-v1.json')]);
 if(!rr.ok)throw Error('Frostline registry fetch');const buf=await rr.arrayBuffer();
 if(await hashBuffer(buf)!==FROSTLINE_REGISTRY_SHA)throw Error('Frostline registry integrity');
 const registry=JSON.parse(new TextDecoder().decode(buf));if(current!==serial)return false;
 const studio=new T.Scene();studio.background=new T.Color(0x7b7b7b);const make=(w,h,x,y,z,power)=>{const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(power,power,power),side:T.DoubleSide,toneMapped:false}));o.position.set(x,y,z);o.lookAt(0,0,0);studio.add(o);};
 make(6,4,0,7,0,4);make(4,6,6,1,2,3);make(4,6,-6,2,-2,2);make(5,3,0,3,6,2.5);const pm=new T.PMREMGenerator(renderer);
 try{frostlinePriorEnvironment={texture:scene.environment,intensity:scene.environmentIntensity};frostlineEnvironment=pm.fromScene(studio,.06,.1,100);scene.environment=frostlineEnvironment.texture;scene.environmentIntensity=1;
 frostlineRuntime=mod.createFrostlineLayeredRuntime({THREE:T,renderer,scene,model:result.scene,registry,verifiedAssetSha:verifiedSha,stageId:'frostline',captureScale:1,maxCaptureDimension:2048});return true;
 }catch(e){clearFrostline();throw e;}finally{pm.dispose();studio.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});}
}
function pauseFrostline(e){clearFrostline();if(model){scene.remove(model);dispose(model);model=null;}poster.hidden=false;slot.hidden=true;loadedBytes=0;delete stage.dataset.venue;delete stage.dataset.version;notice.textContent='Layered glass preview unavailable on this device. Showing the preview image.';console.error('Frostline layered preview failed',e);}

async function show(id,wanted){
 if(leaveScenic())resize();
 scenicEligible=false;refreshScenicAdmission();
 const base=models.find(x=>x.id===id)||FAB_VENUES[0],pick=setVersion(base,wanted);
 const v=pick?{...base,...pick}:base;const version=pick?.key||'default';
 if(wipView){camera.fov=43;camera.up.set(0,1,0);camera.updateProjectionMatrix();}wipView=null;
 const compare=isComparable(base.id,version,v.sha);
 const pose=carryPose(compare,version,displayedComparison,comparisonPending,takePose);
 const reset=compare&&Boolean(comparisonPending?.reset);
 if((displayedComparison||comparisonPending)&&controls)settleWithoutMomentum();
 comparisonPending=compare?{version,pose,reset}:null;
 displayedComparison=null;
 select.value=base.id;const current=++serial;
 name.textContent=v.title;rev.textContent=v.revision+' · Concept preview';if(wips.some(x=>x.id===base.id))rev.textContent=v.revision+' · Portable 3D, studio lighting';poster.src=v.poster;poster.hidden=false;slot.hidden=true;home=null;loadedBytes=0;delete stage.dataset.venue;delete stage.dataset.version;metrics.textContent='';frames=0;old=performance.now();
 clearFrostline();if(model){scene.remove(model);dispose(model);model=null;}
 if(wips.some(x=>x.id===base.id)&&v.previewStatus==='paused-transform'){rev.textContent='WIP unavailable - correcting export transforms. Native screenshot shown.';const link=document.createElement('a');link.href='?venue=stage-aperture-r4';link.textContent='Open original R4 preview';link.style.color='#fff';notice.replaceChildren(document.createTextNode('3D paused while object placement is corrected. '),link);return;}
 if(!renderer){notice.textContent='3D is unavailable on this device. Showing the preview image.';return;}
 notice.textContent='Loading 3D…';
 try {const layered=v.id===FROSTLINE_WIP_ID&&wips.some(x=>x.id===base.id);const aperture=v.id===APERTURE_PIN.id&&wips.some(x=>x.id===base.id);const loaded=layered?await exactFrostlineLoad(v):aperture?await loadApertureVerified({entry:v,loader,baseURL:new URL('./',location.href).href,hashBuffer}):{result:await loader.loadAsync('./'+v.file)};const result=loaded.result;if(current!==serial){dispose(result.scene);return;}const next=result.scene;let box;try{box=new T.Box3().setFromObject(next);if(box.isEmpty())throw Error('Empty venue');}catch(e){if(next)dispose(next);throw e;}if(wips.some(x=>x.id===base.id)&&v.previewLighting==="studio-only")next.traverse(o=>{if(o.isLight)o.visible=false;});if(wips.some(x=>x.id===base.id)&&Array.isArray(v.previewBakedMaterials)){const expected=new Set(v.previewBakedMaterials.filter(x=>typeof x==="string"&&/^STATIC_BAKE_WEB_[A-Z0-9_]+$/.test(x)));const applied=new Set();next.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material)){if(expected.has(m.name)&&m.isMeshBasicMaterial&&m.map?.channel===1){m.toneMapped=false;m.needsUpdate=true;applied.add(m.name);}}});if(expected.size!==3||applied.size!==expected.size){dispose(next);throw Error("Baked receiver metadata mismatch");}}if(aperture){try{const bake=await applyApertureExact({THREE:T,result,entry:v,verifiedSha:loaded.verifiedSha,applyStaticPBRBake,compile:()=>typeof renderer.compileAsync==='function'?renderer.compileAsync(next,camera,scene):renderer.compile(next,camera,scene)});apertureBakeTargets.set(next,bake);if(current!==serial){dispose(next);return;}}catch(e){dispose(next);throw e;}}else if(wips.some(x=>x.id===base.id)&&v.previewPBRBake){await applyStaticPBRBake(result,v.previewPBRBake);if(current!==serial){dispose(next);return;}}if(wips.some(x=>x.id===base.id)&&v.id==='stage-wip-helio-r3e-shell-probe-bake-20261227'){try{await applyHelioSourceProbe(result,v.previewSourceProbe);if(current!==serial){dispose(next);return;}}catch(e){dispose(next);throw e;}}if(layered){try{if(!await installFrostline(result,loaded.verifiedSha,current)){dispose(next);return;}}catch(e){dispose(next);throw e;}}model=next;const point=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3()).length();home=[point,size];if(wips.some(x=>x.id===base.id))wipView=validWipView(layered&&new URLSearchParams(location.search).get('view')==='quartz'?v.previewLayeredView:v.view);scene.add(model);poster.hidden=true;slot.hidden=false;notice.textContent='';loadedBytes=v.bytes;
 const pending=comparisonPending;comparisonPending=null;
 if(compare&&pending?.pose) applyPose(pending.pose);
 else {if(compare&&(pose||pending?.reset))settleWithoutMomentum();frame();}
 displayedComparison=compare?version:null;
 stage.dataset.venue=v.id;stage.dataset.version=version;
 scenicEligible=scenicAllowed(v,version);refreshScenicAdmission();}catch(e){if(current===serial){comparisonPending=null;displayedComparison=null;notice.textContent='3D could not load. Showing the preview image.';console.error('Venue load failed',e);}}
}
function setURL(seen,version){
 const u=new URL(location.href);u.searchParams.set('venue',seen);
 if(version)u.searchParams.set('revision',version);else u.searchParams.delete('revision');
 history.replaceState({},'',u);
}
select.addEventListener('change',()=>{setURL(select.value,'');show(select.value);});
versionSelect.addEventListener('change',()=>{const pick=versionSelect.value;setURL(select.value,pick);show(select.value,pick);});
el('light').onclick=()=>{preset=!preset;hemi.intensity=preset?1.35:2.15;key.intensity=preset?3.25:2.5;fill.intensity=preset?.65:1.1;key.color.set(preset?0xffd2a8:0xffe9db);el('light').textContent=preset?'Warm light':'Studio light';el('light').setAttribute('aria-pressed',String(preset));};
el('reset').onclick=resetView;
el('stats').onclick=()=>{metrics.hidden=!metrics.hidden;el('stats').setAttribute('aria-pressed',String(!metrics.hidden));};
el('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(stage.requestFullscreen)await stage.requestFullscreen();}catch{notice.textContent='Fullscreen isn’t supported here.';}};
if(!stage.requestFullscreen)el('full').hidden=true;
let frames=0,old=performance.now();resize();
if(renderer)renderer.setAnimationLoop(t=>{if(!model)return;controls.update();if(frostlineRuntime){try{frostlineRuntime.render(camera,{scene:serial,lights:preset?1:0,environment:serial});}catch(e){pauseFrostline(e);return;}}else renderer.render(scene,camera);frames++;if(t-old>=750){if(!metrics.hidden&&loadedBytes){const info=renderer.info;metrics.textContent=[Math.round(1000*frames/(t-old))+' FPS',info.render.calls+' draw calls',info.render.triangles.toLocaleString()+' triangles',info.memory.textures+' GPU textures',(loadedBytes/1e6).toFixed(2)+' MB GLB'].join('\n');}old=t;frames=0;}});
const startParams=new URLSearchParams(location.search);show(startParams.get('venue'),startParams.get('revision'));
