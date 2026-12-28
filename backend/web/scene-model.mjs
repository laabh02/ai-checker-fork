import * as T from "./vendor/three.module.min.js";
export {T};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const rand=(s=1)=>()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};
const r=rand(52);
function tex(w,h,draw){const c=document.createElement("canvas");c.width=w;c.height=h;draw(c.getContext("2d"),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;}
function mat(color,roughness=.78,extra={}){return new T.MeshStandardMaterial({color,roughness,...extra})}
function mesh(geo,m,parent,x=0,y=0,z=0){const a=new T.Mesh(geo,m);a.position.set(x,y,z);a.castShadow=true;a.receiveShadow=true;parent.add(a);return a}
function box(parent,w,h,d,x,y,z,m){return mesh(new T.BoxGeometry(w,h,d),m,parent,x,y,z)}
function plane(parent,w,h,x,y,z,m,rx=-Math.PI/2){const a=mesh(new T.PlaneGeometry(w,h),m,parent,x,y,z);a.rotation.x=rx;return a}
function group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
function cylinder(parent,rt,rb,h,x,y,z,m,n=48){return mesh(new T.CylinderGeometry(rt,rb,h,n),m,parent,x,y,z)}
function rod(parent,a,b,radius,material){const d=b.clone().sub(a);const q=cylinder(parent,radius,radius,d.length(),0,0,0,material,10);q.position.copy(a.clone().add(b).multiplyScalar(.5));q.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return q}
const canvasMat=(texture,other={})=>mat(0xffffff,.92,{map:texture,...other});
function woodTexture(){return tex(1536,768,(ctx,w,h)=>{ctx.fillStyle="#a9875f";ctx.fillRect(0,0,w,h);const q=rand(12);for(let k=0;k<1400;k++){const y=q()*h;ctx.beginPath();ctx.moveTo(-40,y);for(let x=0;x<w+50;x+=50){ctx.lineTo(x,y+Math.sin(x*.003+k)*3+Math.sin(x*.015+k)*1.2)}ctx.strokeStyle=q()<.57?"rgba(70,40,21,"+(.015+q()*.06)+")":"rgba(243,210,161,"+(.025+q()*.1)+")";ctx.lineWidth=.3+q()*1.8;ctx.stroke()}for(let y=145;y<h;y+=160){ctx.fillStyle="#76563c52";ctx.fillRect(0,y,w,2);ctx.fillStyle="#d8b38a56";ctx.fillRect(0,y+2,w,1)}for(let k=0;k<8;k++){const x=q()*w,y=q()*h;ctx.save();ctx.translate(x,y);ctx.scale(3.8,.8);for(let j=1;j<9;j++){ctx.beginPath();ctx.ellipse(0,0,j*2.5,j*1.6,0,0,Math.PI*2);ctx.strokeStyle="#6f533127";ctx.stroke()}ctx.restore()}})}
function corkTexture(){return tex(1024,512,(ctx,w,h)=>{ctx.fillStyle="#b69a6d";ctx.fillRect(0,0,w,h);const q=rand(211);for(let i=0;i<27000;i++){ctx.fillStyle=q()<.5?"rgba(86,58,31,.17)":"rgba(237,217,172,.26)";ctx.fillRect(q()*w,q()*h,1+q()*4,1+q()*3)}})}
function sheetTexture(){return tex(896,1080,(c,w,h)=>{c.fillStyle="#f4edda";c.fillRect(0,0,w,h);const q=rand(43);for(let i=0;i<12000;i++){c.fillStyle=q()<.5?"rgba(124,104,67,.055)":"rgba(255,255,255,.27)";c.fillRect(q()*w,q()*h,1,1)}c.strokeStyle="#a9b09a63";c.lineWidth=1.5;for(let y=60;y<h-50;y+=49){c.beginPath();c.moveTo(52,y);c.lineTo(w-48,y);c.stroke()}c.strokeStyle="#bda28b72";c.beginPath();c.moveTo(84,0);c.lineTo(84,h);c.stroke();
c.fillStyle="#f4edda";c.fillRect(130,345,w-240,230);c.fillStyle="#35513d";c.textAlign="center";c.font="italic 84px Georgia";c.fillText("Start checking",w/2+10,440);c.strokeStyle="#516b50";c.lineWidth=2;c.beginPath();c.moveTo(w/2-240,470);c.quadraticCurveTo(w/2+50,464,w/2+260,471);c.stroke();c.font="600 22px Segoe UI, sans-serif";c.letterSpacing="4px";c.fillText("OPEN AN ANSWER   ↗",w/2+10,520);})}
function blueprintTexture(){return tex(980,670,(c,w,h)=>{c.fillStyle="#2f6570";c.fillRect(0,0,w,h);c.strokeStyle="#9dc2c65a";c.lineWidth=1;for(let x=20;x<w;x+=27){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}for(let y=20;y<h;y+=27){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}c.strokeStyle="#c8ded4";c.lineWidth=2;c.strokeRect(29,29,w-58,h-58);c.strokeRect(59,59,w-118,h-118);
c.save();c.translate(205,235);c.lineWidth=2;c.beginPath();c.arc(0,0,92,0,Math.PI*2);c.stroke();c.setLineDash([10,7]);c.beginPath();c.moveTo(-112,0);c.lineTo(112,0);c.moveTo(0,-112);c.lineTo(0,112);c.stroke();c.setLineDash([]);c.beginPath();c.moveTo(-55,55);c.lineTo(55,-55);c.lineTo(55,55);c.closePath();c.stroke();c.restore();c.fillStyle="#e0edde";c.font="italic 66px Georgia";c.fillText("How it works",342,251);c.font="24px Segoe UI";c.fillText("FIELD NOTES    ↗",349,298);c.strokeStyle="#c8ded4";c.beginPath();c.moveTo(78,395);c.lineTo(900,395);c.moveTo(78,551);c.lineTo(900,551);c.moveTo(652,395);c.lineTo(652,551);c.stroke();c.font="22px monospace";c.fillText("TEXT / SIGNAL / REVIEW",93,440);c.font="18px monospace";c.fillText("LOCAL ANALYSIS",93,485);c.fillText("A–01",700,485)})}
function signTexture(){return tex(1250,470,(c,w,h)=>{c.fillStyle="#f1e7c9";c.fillRect(0,0,w,h);const q=rand(88);for(let i=0;i<8000;i++){c.fillStyle="#a8997220";c.fillRect(q()*w,q()*h,1,1)}c.textAlign="center";c.fillStyle="#334f40";c.font="150px Georgia";c.fillText("Authorship",w/2,235);c.font="600 30px Segoe UI";c.letterSpacing="5px";c.fillText("AI WRITING DETECTOR",w/2,328);c.strokeStyle="#6c8264";c.lineWidth=2;c.beginPath();c.moveTo(w/2-250,270);c.lineTo(w/2+250,270);c.stroke()})}
function sketchTexture(type){return tex(300,260,(c,w,h)=>{c.fillStyle="#e6dfc8";c.fillRect(0,0,w,h);c.strokeStyle="#61735d";c.lineWidth=2;c.beginPath();if(type===0){c.arc(150,135,76,0,Math.PI*2);c.moveTo(150,38);c.lineTo(150,224);c.moveTo(55,135);c.lineTo(243,135);c.moveTo(96,190);c.lineTo(204,80);c.lineTo(204,190);c.closePath()}else{c.moveTo(36,212);c.lineTo(36,35);c.moveTo(36,212);c.lineTo(267,212);c.moveTo(41,193);c.bezierCurveTo(90,203,116,38,256,50);c.moveTo(36,120);c.lineTo(262,120)}c.stroke();c.font="16px Georgia";c.fillStyle="#61735d";c.fillText(type===0?"a · b · c":"f(x)",54,238)})}
function windowTexture(){return tex(512,640,(c,w,h)=>{const gr=c.createLinearGradient(0,0,0,h);gr.addColorStop(0,"#c3d9d0");gr.addColorStop(.6,"#dae1c5");gr.addColorStop(1,"#9caf83");c.fillStyle=gr;c.fillRect(0,0,w,h);const q=rand(9);for(let layer=0;layer<3;layer++){for(let i=0;i<32;i++){let x=q()*w,y=h*(.55+q()*.5),rx=30+q()*105,ry=25+q()*92;c.beginPath();c.ellipse(x,y,rx,ry,q(),0,2*Math.PI);c.fillStyle=["#aebb9d88","#839c7a80","#6c896b65"][layer];c.fill()}}})}
function leaf(parent,base,tip,width,color,roll=0){const a=base.clone(),b=tip.clone(),dir=b.clone().sub(a);const side=V(-dir.z,.12,dir.x).normalize();const vertices=[],uv=[],idx=[];for(let i=0;i<=12;i++){const t=i/12;const center=a.clone().lerp(b,t);center.y+=Math.sin(t*Math.PI)*.20;const w=Math.sin(Math.PI*t)*width;for(let j=-1;j<=1;j++){const p=center.clone().addScaledVector(side,j*w);p.y-=Math.abs(j)*w*.36+Math.sin(roll)*j*w;vertices.push(p.x,p.y,p.z);uv.push((j+1)/2,t)}if(i>0){const n=i*3;for(let j=0;j<2;j++)idx.push(n-3+j,n+j,n-2+j,n-2+j,n+j,n+1+j)}}
const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(vertices,3));geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();const l=mesh(geo,mat(color,.68,{side:T.DoubleSide}),parent);const curve=new T.QuadraticBezierCurve3(a,a.clone().lerp(b,.5).add(V(0,.4,0)),b);mesh(new T.TubeGeometry(curve,14,.009,5,false),mat("#73936a"),parent);return l}
export function makeWorkshop(){
 const scene=new T.Scene();scene.background=new T.Color("#354e40");
 const wall=mat("#42624f"), trim=mat("#5e6650"), floor=mat("#5b634f"), wood=canvasMat(woodTexture()), edge=mat("#88623f"), frame=mat("#806747");
 const room=group(scene);
 box(room,30,.25,20,0,-.83,0,floor);
 // Rear wall and side of the window, with open panes admitting the light.
 box(room,30,12,.2,0,5.5,-3.52,wall);
 box(room,.2,7,1.65,6.06,3.0,-2.77,wall);
 box(room,.2,7,9.5,6.06,3.0,5.95,wall);
 box(room,.2,.73,2.45,6.06,.1,-.7,wall);
 box(room,.2,2.48,2.45,6.06,5.28,-.7,wall);
 const win=group(room,6.04,2.25,-.7);win.rotation.y=-Math.PI/2;
 const windowGlass=plane(win,2.47,3.58,0,0,-.075,new T.MeshBasicMaterial({map:windowTexture(),side:T.DoubleSide}),0);windowGlass.castShadow=false;windowGlass.receiveShadow=false;
 for(const x of [-1.28,1.28,0]){box(win,.10,3.7,.13,x,0,.04,trim)}
 for(const y of [-1.85,1.85,0]){box(win,2.65,.09,.13,0,y,.04,trim)}
 box(win,2.85,.10,.35,0,-1.90,.1,frame);
 // Single cork softboard, paper sign and two quiet pinned sketches.
 const board=group(room,-.55,2.44,-3.35);
 box(board,6.6,2.35,.13,0,0,0,frame);
 box(board,6.42,2.17,.06,0,0,.088,canvasMat(corkTexture()));
 for(const x of [-3.26,3.26])box(board,.10,2.35,.16,x,0,.09,edge);
 for(const y of [-1.125,1.125])box(board,6.6,.10,.16,0,y,.09,edge);
 const sign=plane(board,3.9,1.47,0,.08,.147,canvasMat(signTexture()),0);sign.rotation.z=.014;
 for(const [i,x,y,rot] of [[0,-2.57,-.22,-.11],[1,2.61,-.13,.1]]){const p=plane(board,.85,.74,x,y,.153,canvasMat(sketchTexture(i)),0);p.rotation.z=rot;mesh(new T.SphereGeometry(.035,12,8),mat("#76563c"),board,x,y+.31,.19)}
 for(const x of [-1.75,1.75]){mesh(new T.SphereGeometry(.045,12,8),mat("#656c48"),board,x,.72,.18)}
 // One solid wooden desk, objects on the surface.
 box(room,12,.34,6.95,0,-.17,.05,edge);
 const top=plane(room,12,6.95,0,.001,.05,wood);top.castShadow=false;
 // Beveled impression along front and sides.
 box(room,12,.045,.055,0,-.045,3.53,mat("#b49064"));box(room,.045,.06,6.93,-6,-.05,.05,mat("#b49064"));
 for(const x of [-5.3,5.3])for(const z of [-2.6,2.7])box(room,.31,1.15,.31,x,-.76,z,edge);
 // Ivory answer sheet. The blueprint is a separate raised layer ON TOP.
 const paper=group(scene,.65,.023,.62);paper.rotation.y=-.09;
 box(paper,3.75,.018,4.28,0,-.004,0,mat("#e3d9c1"));
 plane(paper,3.75,4.28,0,.006,0,canvasMat(sheetTexture()));
 const blueprint=group(scene,-2.12,.060,1.57);blueprint.rotation.y=.20;
 box(blueprint,3.22,.012,2.20,0,-.003,0,mat("#244e59"));
 plane(blueprint,3.22,2.20,0,.005,0,canvasMat(blueprintTexture()));
 // Off-white stoneware cup, actual hollow lathe profile, coffee and handle.
 const mug=group(scene,-3.86,0,-.81);mug.rotation.y=.2;
 const mugMat=mat("#d9d1ba",.41),coffeeMat=mat("#63422e",.49);
 const profile=[[0,.035],[.39,.035],[.43,.08],[.46,.3],[.49,.77],[.48,.85],[.44,.87],[.41,.84],[.41,.72],[.36,.14],[0,.14]].map(([x,y])=>new T.Vector2(x,y));
 mesh(new T.LatheGeometry(profile,64),mugMat,mug);
 cylinder(mug,.409,.406,.018,0,.71,0,coffeeMat);
 const ring=mesh(new T.TorusGeometry(.267,.063,12,44),mugMat,mug,-.49,.48,0);ring.rotation.y=0;
 // Subtle coffee surface glint.
 const glint=mesh(new T.TorusGeometry(.39,.009,8,50,1.2),mat("#a17750",.7),mug,0,.724,0);glint.rotation.x=-Math.PI/2;glint.rotation.z=.4;
 const steam=group(mug,0,.85,0);
 const steamTexture=tex(128,256,(c,w,h)=>{c.clearRect(0,0,w,h);for(let j=0;j<3;j++){c.strokeStyle="rgba(242,245,224,"+(.11-j*.02)+")";c.lineWidth=12-j*2;c.beginPath();c.moveTo(64+j*10,245);c.bezierCurveTo(25+j*10,175,105-j*8,105,53+j*7,15);c.stroke()}});
 const steamMaterial=new T.SpriteMaterial({map:steamTexture,transparent:true,depthWrite:false,opacity:.62});const vapour=new T.Sprite(steamMaterial);vapour.position.set(0,.4,0);vapour.scale.set(.45,.9,1);steam.add(vapour);
 // Small plant, right of the writing space near the window.
 const plant=group(scene,4.3,0,-1.9);const potMat=mat("#ba8b61",.82),soilMat=mat("#554638");
 const potProfile=[[0,.025],[.32,.025],[.35,.08],[.44,.62],[.45,.69],[.42,.71],[.39,.68],[.38,.61],[.28,.10],[0,.10]].map(([x,y])=>new T.Vector2(x,y));
 mesh(new T.LatheGeometry(potProfile,48),potMat,plant);cylinder(plant,.388,.355,.05,0,.60,0,soilMat);
 const foliage=group(plant,0,.61,0);
 const colors=["#527b4b","#6b8e55","#3f724a","#769d64","#496d41","#5e854d","#7a9a65"];
 for(let i=0;i<9;i++){let a=i*2.399;let spread=.45+(i%3)*.18;let h=.86+(i%4)*.14;const base=V(Math.cos(a)*.05,0,Math.sin(a)*.05),joint=V(Math.cos(a)*spread*.43,h*.55,Math.sin(a)*spread*.43),tip=V(Math.cos(a)*spread,h,Math.sin(a)*spread);rod(foliage,base,joint,.018,mat("#547448"));leaf(foliage,joint,tip,.20+(i%3)*.035,colors[i%colors.length],a)}
 // Pencil resting diagonally on the lower-right edge of the sheet.
 const pencil=group(scene,2.32,.084,1.95);pencil.rotation.y=-.51;
 const pbody=mat("#d5ab50",.62),pwood=mat("#e8c890"),graphite=mat("#343832"),metal=mat("#b8b5a4",.29,{metalness:.55}),eraser=mat("#ce9582");
 const shaft=cylinder(pencil,.044,.044,1.79,0,0,0,pbody,6);shaft.rotation.z=Math.PI/2;
 const cone=cylinder(pencil,.006,.044,.24,-1.015,0,0,pwood,32);cone.rotation.z=Math.PI/2;
 const point=cylinder(pencil,0,.014,.095,-1.18,0,0,graphite,24);point.rotation.z=Math.PI/2;
 for(const [len,x,m] of [[.17,.98,metal],[.16,1.145,eraser]]){const o=cylinder(pencil,.045,.045,len,x,0,0,m,32);o.rotation.z=Math.PI/2}
 // Soft fill + warm daylight from the upper right, cast real shadows.
 scene.add(new T.HemisphereLight("#fff3dd","#46564b",2.3));scene.add(new T.AmbientLight("#c3d0bb",.26));
 const sun=new T.DirectionalLight("#ffdda6",2.8);sun.position.set(10,8,-1.35);sun.target.position.set(-1,0,1);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-10;sun.shadow.camera.right=10;sun.shadow.camera.top=8;sun.shadow.camera.bottom=-8;sun.shadow.camera.near=.5;sun.shadow.camera.far=27;sun.shadow.normalBias=.021;sun.shadow.bias=-.00015;sun.shadow.radius=3;scene.add(sun,sun.target);
 const fill=new T.DirectionalLight("#e1e7d3",.38);fill.position.set(-5,6,7);scene.add(fill);
 return {scene,paper,blueprint,pencil,foliage,steam,steamMaterial,room};
}
