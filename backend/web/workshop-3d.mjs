import {T,makeWorkshop} from "./scene-model.mjs";
const hero=document.getElementById("hero"),mount=document.getElementById("scene"),start=document.getElementById("start"),blueprintButton=document.getElementById("blueprint");
const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
let renderer;
try {
 renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:"low-power"});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
 renderer.outputColorSpace=T.SRGBColorSpace;mount.appendChild(renderer.domElement);
 const {scene,paper,blueprint,pencil,foliage,steam,steamMaterial}=makeWorkshop();
 const camera=new T.OrthographicCamera(-7,7,5,-5,.1,100);
 const baseTarget=new T.Vector3(0,1.23,-.18),baseEye=new T.Vector3(-1.85,11.48,7.07);
 const focusTarget=new T.Vector3(.65,.1,.57);
 let viewWidth=14,viewHeight=9,width=1,height=1,frame=0,paused=false,enterTime=0,done=null,progress=0,mx=0,my=0,px=0,py=0;
 const pencilHome=pencil.position.clone(),pencilAngle=pencil.rotation.y;
 const temp=new T.Vector3(),center=new T.Vector3(),eye=new T.Vector3();
 const ease=t=>t*t*(3-2*t);
 function screen(object,x,z){temp.set(x,.025,z);object.localToWorld(temp);temp.project(camera);return [(temp.x*.5+.5)*width,(-temp.y*.5+.5)*height]}
 function place(button,obj,x,z,w,h){
    const pt=screen(obj,x,z);const corners=[screen(obj,x-w/2,z-h/2),screen(obj,x+w/2,z-h/2),screen(obj,x-w/2,z+h/2),screen(obj,x+w/2,z+h/2)];
    const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]);
    button.style.left=pt[0]+"px";button.style.top=pt[1]+"px";
    button.style.width=Math.max(64,Math.max(...xs)-Math.min(...xs))+"px";
    button.style.height=Math.max(42,Math.max(...ys)-Math.min(...ys))+"px";
 }
 function resize(){
   width=hero.clientWidth;height=hero.clientHeight;if(!width||!height)return;
   const aspect=width/height;
   // Wider monitors see the whole workspace; mobile keeps the central sheet usable.
   if(aspect>=1.42){viewHeight=9.1;viewWidth=Math.max(13.3,viewHeight*aspect);viewHeight=viewWidth/aspect}
   else{viewWidth=Math.max(9.4,12.6*aspect/1.42);viewHeight=viewWidth/aspect;if(viewHeight<9.1){viewHeight=9.1;viewWidth=viewHeight*aspect}}
   camera.left=-viewWidth/2;camera.right=viewWidth/2;camera.top=viewHeight/2;camera.bottom=-viewHeight/2;camera.updateProjectionMatrix();
   renderer.setSize(width,height,false);
 }
 function draw(ms){
  frame=0;if(paused)return;
  const t=ms/1000;
  if(done)progress=reduced.matches?1:Math.min(1,(ms-enterTime)/550);
  const e=ease(progress);px+=(mx-px)*.075;py+=(my-py)*.075;
  center.copy(baseTarget).lerp(focusTarget,e);eye.copy(baseEye).add(new T.Vector3(center.x-baseTarget.x,center.y-baseTarget.y,center.z-baseTarget.z));
  if(!reduced.matches){eye.x+=px*.23*(1-e);eye.y+=py*.15*(1-e)}
  camera.position.copy(eye);camera.lookAt(center);camera.zoom=1+e*.28;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  pencil.position.copy(pencilHome).add(new T.Vector3(e*.43,0,e*.34));pencil.rotation.y=pencilAngle-e*.36;
  foliage.rotation.z=reduced.matches?0:Math.sin(t*1.3)*.012;foliage.rotation.x=reduced.matches?0:Math.cos(t*.9)*.012;
  steam.position.y=.85+(!reduced.matches?Math.sin(t*1.4)*.05:0);steam.position.x=!reduced.matches?Math.sin(t*.55)*.06:0;
  steamMaterial.opacity=reduced.matches?.57:.53+Math.sin(t*1.1)*.09;
  if(done || ms===0) renderer.shadowMap.needsUpdate=true;
  renderer.render(scene,camera);
  place(start,paper,.04,-.35,3.35,1.05);place(blueprintButton,blueprint,.53,-.19,1.83,.78);
  if(progress>=1&&done){const fn=done;done=null;paused=true;fn();return}
  if(!reduced.matches || done)frame=requestAnimationFrame(draw);
 }
 function run(){if(frame||paused)return;frame=requestAnimationFrame(draw)}
 function resume(){if(done){const fn=done;done=null;fn()}paused=false;progress=0;renderer.shadowMap.needsUpdate=true;hero.classList.remove("entering");resize();run()}
 function enter(){if(done)return Promise.resolve();if(reduced.matches||paused||!hero.classList.contains("live"))return Promise.resolve();hero.classList.add("entering");return new Promise(resolve=>{done=resolve;enterTime=performance.now();run()})}
 hero.addEventListener("pointermove",ev=>{const b=hero.getBoundingClientRect();mx=(ev.clientX-b.left)/b.width*2-1;my=(ev.clientY-b.top)/b.height*2-1});
 hero.addEventListener("pointerleave",()=>{mx=0;my=0});
 renderer.domElement.addEventListener("webglcontextlost",event=>{event.preventDefault();paused=true;if(frame)cancelAnimationFrame(frame);frame=0;hero.classList.remove("live","entering");if(done){const fn=done;done=null;fn()}for(const b of [start,blueprintButton])for(const key of ["left","top","width","height"])b.style.removeProperty(key);window.authorshipDesk=null});
 const observer=new ResizeObserver(()=>{resize();if(!paused)run()});observer.observe(hero);
 resize();draw(performance.now());hero.classList.add("live");
 window.authorshipDesk={enter,resume};
} catch(error) {
 console.warn("3D desk unavailable; using the accessible static desk.",error);
 if(renderer){renderer.dispose();renderer.domElement.remove()}
 hero.classList.remove("live");
}
