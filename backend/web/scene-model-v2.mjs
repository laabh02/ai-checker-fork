import * as T from "./vendor/three.module.min.js";
import {RoundedBoxGeometry} from "./vendor/RoundedBoxGeometry.mjs";
import {rng,canvas,texture,material,makeMaterialSet,sourcePixels,paperTextures,blueprintTexture,foliageTexture,coffeeTexture,skyTexture,steamTexture,contactTexture} from "./materials-v2.mjs";
export {T};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const std=(color,roughness=.73,extra={})=>new T.MeshStandardMaterial({color,roughness,...extra});
function mesh(parent,geo,mat,x=0,y=0,z=0){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function group(parent,x=0,y=0,z=0){let g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
function box(parent,w,h,d,x,y,z,mat,r=.025){return mesh(parent,r>0?new RoundedBoxGeometry(w,h,d,3,Math.min(r,w*.45,h*.45,d*.45)):new T.BoxGeometry(w,h,d),mat,x,y,z)}
function plane(parent,w,h,x,y,z,mat,rx=-Math.PI/2){const m=mesh(parent,new T.PlaneGeometry(w,h),mat,x,y,z);m.rotation.x=rx;return m}
function lathe(parent,points,mat,segments=96){return mesh(parent,new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),segments),mat)}
function tube(parent,curve,r,mat,n=28){return mesh(parent,new T.TubeGeometry(curve,n,r,9,false),mat)}
function cylinder(parent,rt,rb,h,x,y,z,mat,n=36){return mesh(parent,new T.CylinderGeometry(rt,rb,h,n),mat,x,y,z)}
function sheetGeo(w,d,curl=.045,deckle=.013){
 const cols=64,rows=64,verts=[],uv=[],indices=[];
 for(let j=0;j<=rows;j++){let v=j/rows;for(let i=0;i<=cols;i++){const u=i/cols;
   let x=(u-.5)*w,z=(v-.5)*d;
   if(i===0||i===cols)x+=(i===0?-1:1)*deckle*(Math.sin(v*123)+.45*Math.sin(v*269)+.25*Math.cos(v*367));
   if(j===0||j===rows)z+=(j===0?-1:1)*deckle*(Math.sin(u*124)+.55*Math.sin(u*242));
   const edgeLift=curl*(Math.pow(u,8)*Math.pow(1-v,7)+.24*Math.pow(1-u,7)*Math.pow(v,7));
   const y=.008+edgeLift+.002*Math.sin(u*16+v*5)*Math.sin(v*17);
   verts.push(x,y,z);uv.push(u,1-v);
   if(i<cols&&j<rows){let a=j*(cols+1)+i,b=a+1,c=a+cols+1,e=c+1;indices.push(a,c,b,b,c,e)}
 }}
 const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(verts,3));geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();return geo
}
function note(parent,textureCanvas,x,y,z,w,h,rotation=0){
 const g=group(parent,x,y,z);g.rotation.x=Math.PI/2;g.rotateY(rotation);
 const m=mesh(g,sheetGeo(w,h,.018,.0035),material(textureCanvas,{bump:.003,roughness:.94,side:T.DoubleSide}));return g
}
function pin(parent,x,y,z,brass){
 const stem=cylinder(parent,.025,.025,.075,x,y,z,brass,18);stem.rotation.x=Math.PI/2;
 const ball=mesh(parent,new T.SphereGeometry(.055,24,16),brass,x,y,z+.042);ball.scale.z=.76;
}
function leaf(group,base,middle,end,width,leafMat,roll=0){
 const curve=new T.QuadraticBezierCurve3(base,middle,end);
 const side=V(-end.clone().sub(base).z,0,end.x-base.x).normalize();
 if(side.length()<.1)side.set(1,0,0);
 const N=22,M=8,vertices=[],uv=[],indices=[];
 for(let i=0;i<=N;i++){const t=i/N,center=curve.getPoint(t),tangent=curve.getTangent(t);
  const lateral=side.clone().applyAxisAngle(tangent,roll+Math.sin(t*Math.PI)*.16).normalize();
  const n=new T.Vector3().crossVectors(tangent,lateral).normalize();
  const span=width*Math.pow(Math.sin(Math.PI*t),.72)*(1.1-.27*t);
  for(let j=0;j<=M;j++){const s=j/M*2-1;
   let p=center.clone().addScaledVector(lateral,span*s);
   p.addScaledVector(n,-Math.pow(Math.abs(s),1.85)*span*.12+Math.sin(t*5+s*3)*span*.05);
   vertices.push(p.x,p.y,p.z);uv.push(j/M,1-t);
   if(i<N&&j<M){const a=i*(M+1)+j,b=a+1,c=a+M+1,d=c+1;indices.push(a,b,c,b,d,c)}
  }}
 const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(vertices,3));geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
 const m=mesh(group,geo,leafMat);return m
}
function lightEnvironment(renderer){
 const c=canvas(512,256),g=c.getContext("2d");const grad=g.createLinearGradient(0,0,0,256);grad.addColorStop(0,"#ddd7bf");grad.addColorStop(.47,"#7f8672");grad.addColorStop(.52,"#695c48");grad.addColorStop(1,"#3c3831");g.fillStyle=grad;g.fillRect(0,0,512,256);
 g.fillStyle="#fff4d8";g.fillRect(350,30,58,90);g.fillStyle="#e1dbca";g.fillRect(46,55,45,82);const t=texture(c);t.mapping=T.EquirectangularReflectionMapping;
 const pm=new T.PMREMGenerator(renderer);const result=pm.fromEquirectangular(t);t.dispose();pm.dispose();return result;
}
export function makeWorkshop(art,renderer){
 const scene=new T.Scene();scene.background=new T.Color("#26321f");
 const S=makeMaterialSet(art),P=paperTextures(sourcePixels(art),S.paper);
 const room=group(scene),darkWood=std("#592c14",.53),brass=std("#c8994a",.27,{metalness:.72}),shadowMat=new T.MeshBasicMaterial({map:texture(contactTexture()),transparent:true,opacity:.64,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 function contact(x,z,w,d,alpha=.7){let m=shadowMat.clone();m.opacity=alpha;let a=plane(room,w,d,x,.006,z,m);a.castShadow=false;a.receiveShadow=false;return a}
 // Full room surfaces extend outside the camera -- no toy-diorama edges.
 box(room,26,.26,22,0,-.94,1,std("#635037"),0);
 box(room,29,11,.19,0,5.3,-3.59,S.wall,0);
 const wallX=5.72,windowFront=.84,windowBack=-3.52,openingW=windowFront-windowBack,windowZ=(windowFront+windowBack)/2,windowBottom=.48,windowTop=5.7,windowH=windowTop-windowBottom,windowY=(windowBottom+windowTop)/2;
 box(room,.22,windowBottom+.65,openingW,wallX,(windowBottom-.65)/2,windowZ,S.wall,0);
 box(room,.22,6.5,openingW,wallX,windowTop+3.25,windowZ,S.wall,0);
 box(room,.22,11,13,wallX,5.3,windowFront+6.5,S.wall,0);
 // Real window jamb, mullions, deep sill and a distant garden plane.
 const win=group(room,wallX-.08,windowY,windowZ);win.rotation.y=-Math.PI/2;
 let sky=plane(win,openingW,windowH,0,0,-.17,new T.MeshBasicMaterial({map:texture(skyTexture()),side:T.DoubleSide,toneMapped:false}),0);sky.castShadow=false;sky.receiveShadow=false;
 for(const x of [-openingW/2,openingW/2]){box(win,.18,windowH+.28,.20,x,0,.025,S.frame,.035);box(win,.055,windowH+.21,.11,x+(x<0?.12:-.12),0,.12,S.frame,.018)}
 for(const y of [-windowH/2,windowH/2])box(win,openingW+.3,.19,.20,0,y,.025,S.frame,.035);
 for(const x of [-openingW*.155,openingW*.16])box(win,.092,windowH,.14,x,0,.047,S.frame,.022);
 for(const y of [-windowH*.17,windowH*.19])box(win,openingW,.095,.14,0,y,.047,S.frame,.023);
 box(win,openingW+.38,.14,.76,0,-windowH/2-.035,.22,S.frame,.042);box(win,openingW+.38,.045,.12,0,-windowH/2+.035,.56,S.frame,.018);
 // A substantial walnut desktop with actual bevel and grain.
 box(room,18,.25,6.91,-3.35,-.13,-.12,S.table,.055);
 box(room,18,.11,.075,-3.35,-.23,3.34,darkWood,.017);
 box(room,18,.33,6.82,-3.35,-.43,-.10,darkWood,.04);
 // Framed cork noticeboard. Each sheet and brass pin is an individual mesh.
 const board=group(room,-.159,1.43,-3.445);
 const bw=7.218,bh=2.553;
 box(board,bw,bh,.15,0,0,0,darkWood,.04);
 box(board,bw-.24,bh-.24,.06,0,0,.101,S.cork,.012);
 for(let x of [-bw/2+.075,bw/2-.075]){box(board,.15,bh,.15,x,0,.11,S.frame,.028);box(board,.038,bh-.12,.053,x+(x<0?.088:-.088),0,.18,S.frame,.014)}
 for(let y of [-bh/2+.075,bh/2-.075]){box(board,bw,.15,.15,0,y,.11,S.frame,.028);box(board,bw-.19,.038,.053,0,y+(y<0?.088:-.088),.18,S.frame,.014)}
 const sign=note(board,P.sign,.09,.1,.166,3.40,1.59,.025);
 const left=note(board,P.left,-2.61,.18,.163,1.12,1.17,.08);
 const right=note(board,P.right,2.73,-.37,.164,1.06,.86,-.025);
 for(const [x,y,z] of [[-1.47,.77,.175],[1.63,.89,.175],[-2.63,.70,.173],[2.73,.015,.173]])pin(board,x,y,z,brass);
 // Lifted deckled answer paper and the deliberately overlapping blueprint.
 const paperContact=contact(-.212,-.07,5.0,5.2,.24);paperContact.rotation.z=-.08;const paper=group(scene,-.212,.020,-.07);paper.rotation.y=.08;
 mesh(paper,sheetGeo(4.34,4.635,.055,.005),material(P.sheet,{bump:.004,roughness:.91,side:T.DoubleSide}));
 const blueprint=group(scene,-3.03,.071,1.24);blueprint.rotation.y=.29;
 mesh(blueprint,sheetGeo(2.4,2.72,.018,.002),material(blueprintTexture(),{bump:.003,roughness:.97,side:T.DoubleSide}));
 // Ceramic coffee mug and a curved, solid handle.
 const mug=group(scene,-3.91,0,-1.07);mug.rotation.y=.17;
 contact(-3.91,-1.07,1.55,1.14,.74);
 lathe(mug,[[0,.028],[.29,.028],[.39,.048],[.455,.087],[.489,.153],[.512,.35],[.527,.82],[.525,.966],[.515,.995],[.485,1.008],[.46,.995],[.449,.961],[.455,.87],[.437,.19],[.37,.12],[0,.12]],S.cup);
 const handleCurve=new T.CatmullRomCurve3([V(-.46,.82,0),V(-.71,.82,.005),V(-.86,.66,.012),V(-.86,.44,.012),V(-.72,.31,.005),V(-.49,.34,0)]);
 tube(mug,handleCurve,.081,S.cup,50);
 const lip=mesh(mug,new T.TorusGeometry(.489,.027,12,96),S.cup,0,.987,0);lip.rotation.x=-Math.PI/2;
 const coffee=mesh(mug,new T.CircleGeometry(.454,96),new T.MeshPhysicalMaterial({map:texture(coffeeTexture()),roughness:.20,clearcoat:.5,clearcoatRoughness:.20}),0,.89,0);coffee.rotation.x=-Math.PI/2;coffee.castShadow=false;
 const steam=group(mug,0,1.04,0),steamMaterial=new T.SpriteMaterial({map:texture(steamTexture()),transparent:true,opacity:.83,depthWrite:false});const vapour=new T.Sprite(steamMaterial);vapour.position.set(.04,.66,0);vapour.scale.set(.62,1.32,1);steam.add(vapour);
 // Globular stoneware planter and organically curved pothos leaves.
 const plant=group(scene,4.14,0,-1.13);contact(4.14,-1.13,1.69,1.29,.8);
 lathe(plant,[[0,.018],[.28,.027],[.38,.053],[.474,.105],[.537,.19],[.579,.31],[.593,.45],[.58,.60],[.535,.72],[.485,.82],[.45,.844],[.41,.844],[.395,.815],[.43,.73],[.49,.58],[.501,.36],[.457,.16],[.35,.098],[0,.098]],S.pottery);
 const soilMat=std("#3d2a19",.98);cylinder(plant,.413,.38,.042,0,.787,0,soilMat,72);const q=rng(88);
 for(let i=0;i<15;i++){const a=q()*Math.PI*2,r=Math.sqrt(q())*.396,stone=mesh(plant,new T.SphereGeometry(.012+q()*.018,7,6),std(q()<.6?"#684d2d":"#3b2c1c"),Math.cos(a)*r,.812,Math.sin(a)*r);stone.scale.y=.5}
 const foliage=group(plant,0,.79,0);foliage.scale.set(1.1,.89,1.1);const leafTex=texture(foliageTexture()),stemMat=std("#79873d",.65);
 const leaves=[
  [1.2,.79,.95,.34],[2.3,.96,1.22,.31],[3.1,.86,.73,.35],[4.15,.95,1.35,.31],[5.2,.90,.92,.34],[6.1,.88,1.04,.33],
  [.4,.57,1.64,.29],[2.08,.56,1.82,.30],[3.82,.56,1.47,.29],[5.12,.56,1.52,.28],
  [.95,1.13,.34,.37],[2.75,1.04,.43,.37],[4.02,1.01,.51,.37],[5.8,1.04,.41,.38],[1.9,.77,.58,.32],[3.65,.82,.82,.34],[5.3,.74,.65,.32]
 ];
 for(let i=0;i<leaves.length;i++){
   const [a,spread,height,w]=leaves[i],cos=Math.cos(a),sin=Math.sin(a),root=V(cos*.055,.015,sin*.055);
   const mount=V(cos*spread*.38,height*.69,sin*spread*.38),tip=V(cos*spread,height*.83-.10,sin*spread);
   if(height>1.4)tip.y=height+.05;
   const stemCurve=new T.QuadraticBezierCurve3(root,V(cos*.10,height*.44,sin*.10),mount);tube(foliage,stemCurve,.015+q()*.006,stemMat,22);
   const mid=mount.clone().lerp(tip,.48).add(V(0,.09+q()*.065,0));
   const lm=new T.MeshPhysicalMaterial({map:leafTex,side:T.DoubleSide,color:new T.Color().setHSL(.15+q()*.04,.18,.83+q()*.14),roughness:.59,clearcoat:.13,clearcoatRoughness:.49});
   leaf(foliage,mount,mid,tip,w,lm,(q()-.5)*.72);
 }
 // A hexagonal yellow pencil, real wood cone, graphite and crimped ferrule.
 const pencil=group(scene,2.09,.077,1.76);pencil.rotation.y=-.95;
 const yellow=std("#e0a32c",.50),woodTip=std("#e9be77",.86),graphite=std("#32302a",.74),ferrule=std("#b9a272",.30,{metalness:.67}),eraser=std("#d49175",.86);
 function penCylinder(rt,rb,h,x,mat,n){let m=cylinder(pencil,rt,rb,h,x,0,0,mat,n);m.rotation.z=Math.PI/2;return m}
 penCylinder(.058,.058,1.63,0,yellow,6);
 penCylinder(.008,.058,.235,-.925,woodTip,36);penCylinder(0,.013,.092,-1.065,graphite,24);
 penCylinder(.060,.060,.158,.889,ferrule,64);penCylinder(.052,.053,.156,1.04,eraser,48);
 for(let x of [.827,.857,.92,.945]){const m=mesh(pencil,new T.TorusGeometry(.06,.0055,8,36),ferrule,x,0,0);m.rotation.y=Math.PI/2}
 // Warm directional daylight travels through the actual window opening.
 scene.add(new T.HemisphereLight("#f7e9cb","#8c795a",1.19));
 const fill=new T.DirectionalLight("#f4e2b7",.76);fill.position.set(-4,7,8);scene.add(fill);
 const sun=new T.DirectionalLight("#ffd59a",4.65);sun.position.set(10,6,-1.7);sun.target.position.set(-2,0,.5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-10;sun.shadow.camera.right=10;sun.shadow.camera.top=8;sun.shadow.camera.bottom=-8;sun.shadow.camera.near=.5;sun.shadow.camera.far=33;sun.shadow.normalBias=.006;sun.shadow.bias=-.00025;sun.shadow.radius=4;scene.add(sun,sun.target);
 // Outside foliage casts dappled shadows through the window. It sits behind
 // the garden-view plane and is not a visible 2D overlay on the table.
 const blockerMat=std("#58663d",1);const blocker=group(room,6.60,0,0);
 for(let i=0;i<20;i++){let y=.7+q()*2.65,z=-3.4+q()*4.08;
   if(q()<.43&&y<2)continue;
   const o=mesh(blocker,new T.SphereGeometry(1,12,8),blockerMat,(q()-.5)*.45,y,z);o.scale.set(.04,.08+q()*.14,.12+q()*.16);o.rotation.x=q()*5;o.rotation.z=q()*.7-.35;o.receiveShadow=false
 }
 if(renderer){const env=lightEnvironment(renderer);scene.environment=env.texture;scene.environmentIntensity=.31;}
 return {scene,paper,blueprint,pencil,foliage,steam,steamMaterial,mug,plant,board,sun};
}
