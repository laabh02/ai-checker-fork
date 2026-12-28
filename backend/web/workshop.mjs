// The artwork is a material reference only. The visible hero uses a real
// perspective camera, individually modeled meshes and a shadow-casting scene.
import {T,makeWorkshop} from "./scene-model-v2.mjs";
const hero=document.getElementById("hero"),mount=document.getElementById("scene"),start=document.getElementById("start"),blueprintButton=document.getElementById("blueprint");
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const img=new Image();img.src="/assets/workshop-reference.png";
let renderer;
async function init(){
 try {
  await img.decode();
  renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
  mount.appendChild(renderer.domElement);renderer.domElement.setAttribute("aria-hidden","true");
  const {scene,paper,blueprint,pencil,foliage,steam,steamMaterial}=makeWorkshop(img,renderer);
  const camera=new T.PerspectiveCamera(32.353,1.776,.07,75);
  const baseEye=new T.Vector3(-.981,6.965,8.4),baseTarget=new T.Vector3(0,.75,-.30);
  const focusEye=new T.Vector3(-.35,5.0,5.80),focusTarget=new T.Vector3(-.04,.05,.22);
  let width=1,height=1,baseFov=32.353,frame=0,paused=false,enterTime=0,done=null,progress=0,mx=0,my=0,px=0,py=0,stamp=0;
  let currentHover=null,hoverAmount=0;
  const pencilHome=pencil.position.clone(),pencilAngle=pencil.rotation.y,blueprintHome=blueprint.position.clone();
  const temp=new T.Vector3(),center=new T.Vector3(),eye=new T.Vector3(),ray=new T.Raycaster(),pointer=new T.Vector2();
  const ease=t=>t*t*(3-2*t);
  function project(obj,x,z){temp.set(x,.04,z);obj.localToWorld(temp);temp.project(camera);return [(temp.x*.5+.5)*width,(-temp.y*.5+.5)*height]}
  function hotspot(button,obj,x,z,w,h){
   const p=[project(obj,x-w/2,z-h/2),project(obj,x+w/2,z-h/2),project(obj,x+w/2,z+h/2),project(obj,x-w/2,z+h/2)];
   const l=Math.min(...p.map(a=>a[0])),r=Math.max(...p.map(a=>a[0])),t=Math.min(...p.map(a=>a[1])),b=Math.max(...p.map(a=>a[1]));
   let bw=Math.max(r-l,44),bh=Math.max(b-t,44);
   button.style.left=(l+r)/2+"px";button.style.top=(t+b)/2+"px";button.style.width=bw+"px";button.style.height=bh+"px";
   if(bw>44&&bh>44){button.style.clipPath="polygon("+p.map(a=>(100*(a[0]-l)/bw).toFixed(2)+"% "+(100*(a[1]-t)/bh).toFixed(2)+"%").join(",")+")";}
   else button.style.clipPath="none";
  }
  function resize(){
   width=hero.clientWidth;height=hero.clientHeight;if(!width||!height)return;
   // Extend the same composition behind the transparent navigation, rather
   // than cropping its board or moving the buttons away from their meshes.
   const navHeight=document.querySelector(".topbar").offsetHeight;
   const visibleHeight=Math.max(1,height-navHeight),a=width/visibleHeight;
   const previousFov=a<1.42?Math.min(65,T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(32.353)/2)*1.52/a))):32.353;
   baseFov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(previousFov)/2)*height/visibleHeight));
   camera.fov=baseFov;camera.aspect=width/height;
   camera.setViewOffset(width,height,0,-navHeight/2,width,height);
   camera.updateProjectionMatrix();
   renderer.setSize(width,height,false);
  }
  function hit(ev){
    const rect=renderer.domElement.getBoundingClientRect();pointer.set((ev.clientX-rect.left)/rect.width*2-1,1-(ev.clientY-rect.top)/rect.height*2);
    ray.setFromCamera(pointer,camera);const result=ray.intersectObjects([blueprint,paper],true)[0];if(!result)return null;
    let o=result.object;while(o&&o!==paper&&o!==blueprint)o=o.parent;
    return o===paper?start:o===blueprint?blueprintButton:null;
  }
  function hover(button){if(button===currentHover)return;currentHover=button;mount.style.cursor=button?"pointer":"";start.classList.toggle("scene-hover",button===start);blueprintButton.classList.toggle("scene-hover",button===blueprintButton)}
  function draw(ms){
    frame=0;if(paused)return;
    // Cap animation work on slower laptops (shadow maps stay fixed until objects move).
    if(ms-stamp<30&&stamp!==0&&!done&&!reduced.matches){frame=requestAnimationFrame(draw);return}
    stamp=ms;
    const t=ms/1000;
    if(done)progress=reduced.matches?1:Math.min(1,(ms-enterTime)/670);
    const e=ease(progress);px+=(mx-px)*.078;py+=(my-py)*.078;
    center.copy(baseTarget);if(width/height<.8)center.x=-.48;center.lerp(focusTarget,e);eye.copy(baseEye).lerp(focusEye,e);
    if(!reduced.matches){eye.x+=px*.38*(1-e);eye.y+=py*.20*(1-e);center.x+=px*.04*(1-e);}
    camera.position.copy(eye);camera.lookAt(center);camera.fov=baseFov*(1-e*.10);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    pencil.position.copy(pencilHome).add(new T.Vector3(e*.67,e*.025,e*.25));pencil.rotation.y=pencilAngle-e*.37;
    hoverAmount+=((currentHover===blueprintButton?1:0)-hoverAmount)*.16;
    blueprint.position.y=blueprintHome.y+(!reduced.matches?hoverAmount*.029:0);
    foliage.rotation.z=reduced.matches?0:Math.sin(t*.85)*.012;foliage.rotation.x=reduced.matches?0:Math.cos(t*.7)*.009;
    steam.position.y=1.04+(!reduced.matches?Math.sin(t*1.15)*.10:0);steam.position.x=!reduced.matches?Math.sin(t*.55)*.08:0;
    steamMaterial.opacity=reduced.matches?.73:.70+Math.sin(t*.82)*.13;
    if(done)renderer.shadowMap.needsUpdate=true;
    renderer.render(scene,camera);
    hotspot(start,paper,.03,-.03,3.65,1.32);hotspot(blueprintButton,blueprint,0,0,2.35,2.66);
    if(progress>=1&&done){const fn=done;done=null;paused=true;fn();return}
    if(!reduced.matches||done)frame=requestAnimationFrame(draw);
  }
  function run(){if(frame||paused)return;frame=requestAnimationFrame(draw)}
  function resume(){paused=false;progress=0;stamp=0;hero.classList.remove("entering");renderer.shadowMap.needsUpdate=true;resize();run()}
  function enter(){if(done||paused||!hero.classList.contains("live")||reduced.matches)return Promise.resolve();hero.classList.add("entering");hover(null);return new Promise(resolve=>{done=resolve;enterTime=performance.now();run()})}
  hero.addEventListener("pointermove",ev=>{const b=hero.getBoundingClientRect();mx=(ev.clientX-b.left)/b.width*2-1;my=(ev.clientY-b.top)/b.height*2-1;if(ev.target===renderer.domElement)hover(hit(ev));});
  renderer.domElement.addEventListener("click",ev=>{hit(ev)?.click()});
  for(const btn of [start,blueprintButton]){btn.addEventListener("pointerenter",()=>hover(btn));btn.addEventListener("pointerleave",()=>hover(null));btn.addEventListener("focus",()=>hover(btn));btn.addEventListener("blur",()=>hover(null));}
  hero.addEventListener("pointerleave",()=>{mx=0;my=0;hover(null)});
  renderer.domElement.addEventListener("webglcontextlost",event=>{event.preventDefault();paused=true;if(frame)cancelAnimationFrame(frame);frame=0;hero.classList.remove("live","entering","threejs-live");hero.dataset.deskMode="fallback";if(done){const fn=done;done=null;fn()}for(const btn of [start,blueprintButton])btn.removeAttribute("style");window.authorshipDesk=null;});
  const observer=new ResizeObserver(()=>{resize();if(!paused)run()});observer.observe(hero);
  resize();draw(performance.now());hero.classList.add("live","threejs-live");hero.dataset.deskMode="threejs";
  window.authorshipDesk={enter,resume};
  // Small diagnostics for local QA: these are live WebGL render statistics,
  // not an image-layer or screenshot simulation.
  hero.dataset.meshCount=String(scene.children.reduce((n,o)=>{o.traverse(a=>{if(a.isMesh)n++});return n},0));
  start.title="Start checking a student answer";blueprintButton.title="How detection works";
 } catch(error){
  console.warn("Three.js workshop unavailable. Using the illustration fallback.",error);
  if(renderer){renderer.dispose();renderer.domElement.remove()}
  hero.classList.remove("live","threejs-live");await import("./workshop-illustration.mjs");
 }
}
init();
