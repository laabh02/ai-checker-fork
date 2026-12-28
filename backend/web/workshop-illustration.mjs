// Authorship illustration-first desk. The previously generated reference is local,
// so the view does not need an API, external image service, or online connection.
const hero=document.querySelector("#hero"), start=document.querySelector("#start"), blueprint=document.querySelector("#blueprint");
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
let src="/assets/workshop-reference.png";
const img=new Image();
img.src=src;

const defaults={
  start:{x:0.54,y:0.64,w:0.23,h:0.135,angle:0},
  blueprint:{x:0.30,y:0.77,w:0.22,h:0.16,angle:0},
  // The reference already has Start checking printed on its page.
  startCaption:false,blueprintCaption:false
};
async function setup() {
  try {await img.decode()} catch { src="/assets/workshop-reference.webp";img.src=src;try{await img.decode()}catch{
    // Keep the earlier working scene if the reference has not yet been installed.
    await import("./workshop-3d.mjs");return;}
  }
  let config=defaults;
  try {
    const r=await fetch("/assets/workshop-reference.json",{cache:"no-store"});
    if(r.ok){const data=await r.json();config={...defaults,...data,start:{...defaults.start,...data.start},blueprint:{...defaults.blueprint,...data.blueprint}};}
  } catch { /* Defaults are safe until the reference art is aligned. */ }

  const backdrop=document.createElement("div");backdrop.className="art-backdrop";backdrop.style.backgroundImage="url("+src+")";backdrop.setAttribute("aria-hidden","true");
  const viewport=document.createElement("div");viewport.className="art-viewport";
  const stage=document.createElement("div");stage.className="art-stage";
  img.className="art-image";img.alt="A sunlit teacher's desk with a corkboard, coffee, a plant, paper, pencil and blueprint";img.draggable=false;
  stage.append(img,start,blueprint);viewport.appendChild(stage);hero.prepend(backdrop,viewport);
  hero.classList.add("artwork","live");hero.dataset.deskMode="reference-artwork";
  // Hit areas live in the image coordinate system, so their positions follow the
  // illustration exactly regardless of screen size, zoom or pointer movement.
  function position(button,hotspot,caption){
    button.style.left=100*hotspot.x+"%";button.style.top=100*hotspot.y+"%";
    button.style.width=100*hotspot.w+"%";button.style.height=100*hotspot.h+"%";
    button.style.setProperty("--hotspot-angle",(hotspot.angle||0)+"deg");
    button.classList.toggle("art-caption",!!caption);
  }
  position(start,config.start,config.startCaption);
  position(blueprint,config.blueprint,config.blueprintCaption);
  start.setAttribute("aria-label","Start checking a student answer");
  blueprint.setAttribute("aria-label","Open the blueprint guide");
  start.title="Start checking";blueprint.title="How detection works";
  let entering=false;
  const aspect=img.naturalWidth/img.naturalHeight;
  function layout(){
    const w=hero.clientWidth,h=hero.clientHeight;if(!(w&&h&&aspect))return;
    // Cover conventional desktop displays without chopping off either clickable
    // object. Fit the whole illustration on portrait screens.
    const fit=Math.min(w/img.naturalWidth,h/img.naturalHeight);
    let width=img.naturalWidth*fit,height=img.naturalHeight*fit;
    const left=(w-width)/2,top=(h-height)/2;
    const inView=point=>left+width*(point.x-point.w/2)>=-4&&left+width*(point.x+point.w/2)<=w+4&&top+height*(point.y-point.h/2)>=-4&&top+height*(point.y+point.h/2)<=h+4;
    if(!inView(config.start)||!inView(config.blueprint)){const scale=Math.min(w/img.naturalWidth,h/img.naturalHeight);width=img.naturalWidth*scale;height=img.naturalHeight*scale;}
    stage.style.width=width+"px";stage.style.height=height+"px";
    stage.style.setProperty("--focus-x",100*config.start.x+"%");stage.style.setProperty("--focus-y",100*config.start.y+"%");
  }
  const observer=new ResizeObserver(layout);observer.observe(hero);layout();
  const move=e=>{
    if(entering||reduced.matches||e.pointerType==="touch")return;
    const b=hero.getBoundingClientRect(),x=((e.clientX-b.left)/b.width-.5)*2,y=((e.clientY-b.top)/b.height-.5)*2;
    stage.style.setProperty("--parallax-x",x*6+"px");stage.style.setProperty("--parallax-y",y*4+"px");
    stage.style.setProperty("--tilt-x",-y*.65+"deg");stage.style.setProperty("--tilt-y",x*.65+"deg");
  };
  const reset=()=>{for(const [p,value] of [["--parallax-x","0px"],["--parallax-y","0px"],["--tilt-x","0deg"],["--tilt-y","0deg"]])stage.style.setProperty(p,value)};
  hero.addEventListener("pointermove",move,{passive:true});hero.addEventListener("pointerleave",reset);
  window.authorshipDesk={
    enter(){
      if(entering||reduced.matches)return Promise.resolve();
      entering=true;reset();hero.classList.add("entering","art-zoom");
      return new Promise(resolve=>setTimeout(resolve,560));
    },
    resume(){entering=false;hero.classList.remove("entering","art-zoom");reset();layout();}
  };
  // Optional keyboard-driven calibration for a new illustration. It is hidden
  // during ordinary use and does not change saved content; the hot spots can
  // be adjusted in the local JSON using the normalized coordinates.
  if(new URLSearchParams(location.search).has("align")){
    hero.classList.add("art-align");
    stage.addEventListener("click",ev=>{
      if(ev.target!==img)return;
      const b=img.getBoundingClientRect();console.info("Artwork point",{x:+((ev.clientX-b.left)/b.width).toFixed(3),y:+((ev.clientY-b.top)/b.height).toFixed(3)});
    });
  }
}
setup();
