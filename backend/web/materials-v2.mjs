import * as T from "./vendor/three.module.min.js";
export const rng=(seed=1)=>()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
export function canvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;return c}
export function texture(c,repeatX=1,repeatY=1,color=true){const t=new T.CanvasTexture(c);t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;t.anisotropy=8;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeatX,repeatY);return t}
export function material(c,{repeatX=1,repeatY=1,bump=.025,roughness=.78,metalness=0,...other}={}){
 const map=texture(c,repeatX,repeatY),b=texture(c,repeatX,repeatY,false);
 return new T.MeshStandardMaterial({map,bumpMap:b,bumpScale:bump,roughness,metalness,...other})
}
const clamp=(x,a=0,b=255)=>Math.min(b,Math.max(a,x));
function rgb(hex){return [parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)]}
// Small surface swatches are de-lit to preserve texture without baking the
// illustration's highlights/shadows into the 3D room.
export function surface(art,rect,color,w=768,h=384,gain=1.5,radius=15){
 const W=w/2|0,H=h/2|0,swatch=canvas(W,H),g=swatch.getContext("2d",{willReadFrequently:true});g.drawImage(art,...rect,0,0,W,H);
 const img=g.getImageData(0,0,W,H),d=img.data,lum=new Float32Array(W*H),integral=new Float64Array((W+1)*(H+1)),stride=W+1;let total=0;
 for(let y=0;y<H;y++){let row=0;for(let x=0;x<W;x++){const k=y*W+x,i=k*4,l=d[i]*.299+d[i+1]*.587+d[i+2]*.114;lum[k]=l;row+=l;total+=l;integral[(y+1)*stride+x+1]=integral[y*stride+x+1]+row;}}
 const mean=total/(W*H),base=rgb(color),q=rng(91);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const x0=Math.max(0,x-radius),x1=Math.min(W,x+radius+1),y0=Math.max(0,y-radius),y1=Math.min(H,y+radius+1);
  const avg=(integral[y1*stride+x1]-integral[y0*stride+x1]-integral[y1*stride+x0]+integral[y0*stride+x0])/((x1-x0)*(y1-y0));
  const detail=(lum[y*W+x]-avg)*gain+(avg-mean)*.23+(q()-.5)*2.4,i=(y*W+x)*4;
  for(let k=0;k<3;k++)d[i+k]=clamp(base[k]+detail*(k===2?.82:1));d[i+3]=255;
 }g.putImageData(img,0,0);
 const out=canvas(w,h),c=out.getContext("2d");
 c.drawImage(swatch,0,0);c.save();c.translate(w,0);c.scale(-1,1);c.drawImage(swatch,0,0);c.restore();
 c.save();c.translate(0,h);c.scale(1,-1);c.drawImage(swatch,0,0);c.restore();
 c.save();c.translate(w,h);c.scale(-1,-1);c.drawImage(swatch,0,0);c.restore();
 return out;
}
export function makeMaterialSet(art){
 const wood=surface(art,[1420,700,225,101],"#8d4c2a",1536,768,1.35,25);
 const g=wood.getContext("2d"),q=rng(871);
 for(let i=0;i<390;i++){let y=q()*wood.height,a=q()*6;g.beginPath();g.moveTo(0,y);for(let x=0;x<=wood.width;x+=20)g.lineTo(x,y+8*Math.sin(x*.006+a)+2*Math.sin(x*.031+a));g.lineWidth=.25+q()*.9;g.strokeStyle=q()<.6?"rgba(58,27,12,.06)":"rgba(232,176,104,.065)";g.stroke()}
 const cork=surface(art,[336,247,210,60],"#ac7644",1024,512,1.20,21);
 const wall=surface(art,[12,16,175,184],"#3d482d",768,768,1.2,15);
 const paper=surface(art,[566,457,170,29],"#f9e7c8",768,512,.85,14);
 const pottery=surface(art,[1338,397,66,41],"#d9b984",512,512,1.3,16);
 const cup=surface(art,[247,465,67,53],"#c48126",512,512,1.2,17);
 return {
    table:material(wood,{repeatX:3.6,repeatY:2.8,bump:.008,roughness:.50}),
    frame:material(wood,{repeatX:1.6,repeatY:1,bump:.005,roughness:.43}),
    cork:material(cork,{repeatX:3.2,repeatY:1.9,bump:.007,roughness:.91}),
    wall:material(wall,{repeatX:8,repeatY:4,bump:.006,roughness:.96}),
    paper,pottery:material(pottery,{bump:.007,roughness:.60}),
    cup:material(cup,{bump:.006,roughness:.39})
 }
}
export function sourcePixels(art){const c=canvas(art.naturalWidth,art.naturalHeight);const g=c.getContext("2d",{willReadFrequently:true});g.drawImage(art,0,0);return {width:c.width,height:c.height,data:g.getImageData(0,0,c.width,c.height).data}}
// Rectify the original ink into flat transparent lettering and sketch masks.
// New meshes supply the perspective, surface color, curling and shadows.
export function inkMask(src,quad,w,h,type="green",inset=[.04,.11,.96,.92]){
 const c=canvas(w,h),g=c.getContext("2d"),out=g.createImageData(w,h),d=out.data,sw=src.width,sh=src.height,s=src.data;
 const [a,b,c0,d0]=quad;
 for(let y=0;y<h;y++){let v=y/(h-1);if(v<inset[1]||v>inset[3])continue;
  for(let x=0;x<w;x++){let u=x/(w-1);if(u<inset[0]||u>inset[2])continue;
   const px=(1-v)*(a[0]*(1-u)+b[0]*u)+v*(d0[0]*(1-u)+c0[0]*u),py=(1-v)*(a[1]*(1-u)+b[1]*u)+v*(d0[1]*(1-u)+c0[1]*u);
   const sx=clamp(Math.round(px),0,sw-1),sy=clamp(Math.round(py),0,sh-1),i=(sy*sw+sx)*4,j=(y*w+x)*4;
   const r=s[i],gg=s[i+1],bb=s[i+2];let alpha=0;
   if(type==="green"){if(gg-r>1&&gg-bb>4&&r<153)alpha=clamp((172-r)*2.3)*clamp((gg-r)/9,0,1);}
   else {const value=(r+gg+bb)/3;alpha=clamp((135-value)*2.65);if(y<h*.13)alpha*=.2;}
   if(alpha>0){d[j]=type==="green"?20:65;d[j+1]=type==="green"?62:49;d[j+2]=type==="green"?36:28;d[j+3]=alpha}
  }
 }g.putImageData(out,0,0);return c;
}
function paperBase(paper,w,h,tint="#f5e0b9"){const c=canvas(w,h),g=c.getContext("2d");g.fillStyle=tint;g.fillRect(0,0,w,h);g.globalAlpha=.82;g.drawImage(paper,0,0,w,h);g.globalAlpha=1;return c}
export function paperTextures(src,paper){
 const sheet=paperBase(paper,1024,1080),g=sheet.getContext("2d");g.strokeStyle="#996f3a27";g.lineWidth=1.4;for(let y=50;y<1060;y+=54){g.beginPath();g.moveTo(42,y);g.lineTo(980,y);g.stroke()}
 let mask=inkMask(src,[[416,429],[1032,366],[1246,803],[525,879]],1024,1080,"green",[.06,.19,.96,.72]);g.filter="blur(.35px)";g.drawImage(mask,0,0);g.filter="none";
 const sign=paperBase(paper,1050,525),sg=sign.getContext("2d");sg.drawImage(inkMask(src,[[565,81],[997,61],[991,251],[573,279]],1050,525,"green",[.05,.1,.94,.66]),0,0);sg.fillStyle="#20422e";sg.textAlign="center";sg.textBaseline="middle";sg.font="500 53px Segoe UI, sans-serif";sg.fillText("AI writing detector",525,383);
 const left=paperBase(paper,430,490);left.getContext("2d").drawImage(inkMask(src,[[353,86],[500,77],[508,216],[365,228]],430,490,"dark",[.10,.12,.94,.91]),0,0);
 const right=paperBase(paper,430,396);right.getContext("2d").drawImage(inkMask(src,[[1042,173],[1171,165],[1166,270],[1038,274]],430,396,"dark",[.08,.12,.96,.92]),0,0);
 return {sheet,sign,left,right}
}
export function blueprintTexture(){
 const c=canvas(900,1080),g=c.getContext("2d");const q=rng(14);
 g.fillStyle="#234b46";g.fillRect(0,0,900,1080);
 for(let i=0;i<32000;i++){g.fillStyle=q()<.5?"#c4d1b012":"#102c251b";g.fillRect(q()*900,q()*1080,1+q()*2,1)}
 g.strokeStyle="#bfd9bd42";g.lineWidth=1;for(let x=21;x<900;x+=37){g.beginPath();g.moveTo(x,0);g.lineTo(x,1080);g.stroke()}for(let y=21;y<1080;y+=37){g.beginPath();g.moveTo(0,y);g.lineTo(900,y);g.stroke()}
 g.strokeStyle="#d5cba0";g.lineWidth=2;g.strokeRect(24,24,852,1032);function line(points,close=false){g.beginPath();g.moveTo(...points[0]);for(let i=1;i<points.length;i++)g.lineTo(...points[i]);if(close)g.closePath();g.stroke()}
 g.save();g.translate(30,130);
 const tr=[[105,170],[419,35],[735,170]];line(tr,true);line([[139,160],[419,51],[702,160]],true);line([[86,174],[752,174],[745,194],[93,194]],true);
 for(let y of [210,235,260,280]){g.strokeRect(107,y,625,8)}
 for(let x of [135,590]){for(let y of [292,311,725,750])g.strokeRect(x-12,y,140,11);g.strokeRect(x,322,115,405);for(let i=1;i<8;i++)line([[x+i*13,332],[x+i*13,717]])}
 for(let r of [161,175,189]){g.beginPath();g.arc(419,545,r,Math.PI,Math.PI*2);g.stroke();line([[419-r,545],[419-r,737]]);line([[419+r,545],[419+r,737]])}
 for(let a=Math.PI;a<=Math.PI*2+.01;a+=Math.PI/11)line([[419+162*Math.cos(a),545+162*Math.sin(a)],[419+189*Math.cos(a),545+189*Math.sin(a)]]);
 for(let x=129;x<730;x+=48)g.strokeRect(x,237,16,16);for(let y of [768,779,794])g.strokeRect(107,y,625,6);
 g.setLineDash([7,7]);line([[419,-10],[419,815]]);line([[55,545],[790,545]]);g.setLineDash([]);
 g.font="17px Georgia";g.fillStyle="#d5d5ad";g.fillText("ELEVATION  /  A",106,836);g.restore();
 g.font="600 24px Georgia";g.fillStyle="#e3dbb4";g.fillText("Field notes",47,1017);return c;
}
export function foliageTexture(){
 const c=canvas(256,512),g=c.getContext("2d");let gr=g.createLinearGradient(0,0,256,0);gr.addColorStop(0,"#62783b");gr.addColorStop(.42,"#a7af5f");gr.addColorStop(.5,"#bfc379");gr.addColorStop(.56,"#919d53");gr.addColorStop(1,"#60763b");g.fillStyle=gr;g.fillRect(0,0,256,512);
 let q=rng(60);for(let i=0;i<9000;i++){g.fillStyle=q()<.6?"#bed07d0c":"#172d1517";g.fillRect(q()*256,q()*512,1,3)}
 g.strokeStyle="#d2dd984d";g.lineWidth=2.6;g.beginPath();g.moveTo(128,0);g.quadraticCurveTo(122,240,128,512);g.stroke();
 for(let y=47;y<473;y+=42){for(let side of [-1,1]){g.lineWidth=1.15;g.beginPath();g.moveTo(128,y+34);g.quadraticCurveTo(128+side*57,y-17,128+side*128,y-43);g.stroke()}}return c;
}
export function coffeeTexture(){const c=canvas(384,384),g=c.getContext("2d"),q=rng(135);const gradient=g.createRadialGradient(180,175,20,192,192,190);gradient.addColorStop(0,"#28160d");gradient.addColorStop(.81,"#43220e");gradient.addColorStop(.91,"#a9652f");gradient.addColorStop(1,"#5e3218");g.fillStyle=gradient;g.fillRect(0,0,384,384);for(let i=0;i<410;i++){let a=q()*Math.PI*2,r=142+q()*42,x=192+r*Math.cos(a),y=192+r*Math.sin(a),s=1+q()*4;g.beginPath();g.arc(x,y,s,0,Math.PI*2);g.fillStyle="#c99a60";g.fill();g.beginPath();g.arc(x+.4,y+.4,s*.66,0,Math.PI*2);g.fillStyle="#523119";g.fill()}return c}
export function skyTexture(){const c=canvas(600,700),g=c.getContext("2d"),q=rng(722);const grad=g.createLinearGradient(0,0,0,700);grad.addColorStop(0,"#b8d8dc");grad.addColorStop(.48,"#e1e4b9");grad.addColorStop(1,"#98a66c");g.fillStyle=grad;g.fillRect(0,0,600,700);const greens=["#758349","#a5b64c","#c4c87b","#e0d18a","#8e9f48","#e9da93"];g.filter="blur(7px)";for(let i=0;i<170;i++){let x=q()*600,y=q()*755,r=14+q()*61;g.beginPath();g.ellipse(x,y,r,r*(.48+q()),q()*3.1,0,Math.PI*2);g.fillStyle=greens[i%greens.length];g.globalAlpha=.60;g.fill()}g.globalAlpha=1;g.filter="none";return c}
export function steamTexture(){const c=canvas(192,512),g=c.getContext("2d");g.clearRect(0,0,192,512);g.filter="blur(4px)";for(let j=0;j<5;j++){g.lineCap="round";g.lineWidth=9+j*2;g.strokeStyle="rgba(245,237,208,"+(.047+j*.008)+")";g.beginPath();g.moveTo(98+j*3,478);g.bezierCurveTo(32+j*6,390,172-j*7,310,101+j*3,241);g.bezierCurveTo(16+j*5,179,137-j*5,118,74+j*3,38);g.stroke()}g.filter="none";return c}
export function contactTexture(){let c=canvas(160,160),g=c.getContext("2d"),x=g.createRadialGradient(80,80,4,80,80,80);x.addColorStop(0,"rgba(30,16,7,.75)");x.addColorStop(.35,"rgba(30,16,7,.42)");x.addColorStop(1,"rgba(30,16,7,0)");g.fillStyle=x;g.fillRect(0,0,160,160);return c}
