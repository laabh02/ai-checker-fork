"use strict";
const $=id=>document.getElementById(id);
const answer=$("answer"),analyze=$("analyze"),error=$("error");
const labels={"low-signal":"Lower AI-like signal","uncertain":"Inconclusive reading","elevated-signal":"Elevated AI-like signal","insufficient-text":"Not enough text to assess"};
let currentReport=null,busy=false,requestId=0,opening=false;
const wordCount=text=>text.trim().split(/\s+/u).filter(w=>/\p{L}/u.test(w)).length;
function setError(message=""){error.textContent=message;error.hidden=!message;}
function updateInput(){
 const n=wordCount(answer.value);
 $("count").textContent=n+(n===1?" word":" words");
 $("sample-note").textContent=n>=50?"Sample meets minimum length":(50-n)+" more words needed";
 $("sample-note").classList.toggle("enough",n>=50);
 analyze.disabled=busy||!answer.value.trim();
}
function resetReport(){
 requestId++;currentReport=null;$("report").hidden=true;$("empty").hidden=false;
 $("empty").querySelector("h3").textContent="Ready to review";
 $("empty").querySelector("p").textContent="Your result will appear here after you analyze an answer.";
}
async function health(){
 try{
  const response=await fetch("/api/v1/health",{cache:"no-store"});
  if(!response.ok)throw new Error();
  const data=await response.json();
  $("engine").className="engine "+(data.runtime_available?"ready":"warn");
  $("engine-text").textContent=!data.runtime_available?"Model setup required":data.model_loaded?"DACTYL loaded":"DACTYL ready";
 }catch{$("engine").className="engine warn";$("engine-text").textContent="Local engine unavailable";}
}
function showWorkspace(){
 $("hero").hidden=true;$("workspace").hidden=false;
 $("desk-nav").removeAttribute("aria-current");$("review-nav").setAttribute("aria-current","page");
 window.scrollTo(0,0);answer.focus({preventScroll:true});
}
async function openWorkspace(){
 if(opening||!$("workspace").hidden)return;opening=true;
 try{await window.authorshipDesk?.enter();}catch(err){console.warn(err)}
 finally{showWorkspace();opening=false;}
}
function showDesk(){
 if(opening||!$("hero").hidden)return;
 $("workspace").hidden=true;$("hero").hidden=false;
 $("review-nav").removeAttribute("aria-current");$("desk-nav").setAttribute("aria-current","page");
 window.scrollTo(0,0);window.authorshipDesk?.resume();$("start").focus({preventScroll:true});
}
for(const id of ["start","review-nav"])$(id).addEventListener("click",openWorkspace);
for(const id of ["back","desk-nav"])$(id).addEventListener("click",showDesk);
const guide=$("guide");
for(const id of ["blueprint","guide-footer","guide-review"])$(id).addEventListener("click",()=>{if(!guide.open)guide.showModal()});
for(const id of ["close-guide","guide-done"])$(id).addEventListener("click",()=>guide.close());
guide.addEventListener("click",event=>{if(event.target===guide){const b=guide.getBoundingClientRect();if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)guide.close()}});
function selectPassage(section){
 const start=Array.from(answer.value).slice(0,section.start_index).join("").length;
 const end=Array.from(answer.value).slice(0,section.end_index).join("").length;
 answer.focus();answer.setSelectionRange(start,end);
 // Keep the selected passage within view even on browsers that don't scroll on selection.
 const lineHeight=parseFloat(getComputedStyle(answer).lineHeight)||31;
 const before=answer.value.slice(0,start),lines=before.split("\n").length;
 if(lines>1)answer.scrollTop=Math.max(0,(lines-2)*lineHeight-answer.clientHeight/3);
}
function renderReport(data){
 currentReport=data;
 $("empty").hidden=true;$("report").hidden=false;
 $("result-label").textContent=labels[data.overall_label]||"Review required";
 $("result-label").className="result-label "+data.overall_label;
 $("score-block").hidden=data.overall_score===null;
 if(data.overall_score!==null){$("score").textContent=Number(data.overall_score).toFixed(1);$("meter-fill").style.width=Math.min(100,Math.max(0,data.overall_score))+"%";}
 $("report-note").textContent=data.note;
 $("sections").replaceChildren();
 data.sections.forEach((section,index)=>{
  const card=document.createElement("button");card.type="button";card.className="section-result "+section.label;card.title="Select this passage in the answer";
  const head=document.createElement("header"),name=document.createElement("span"),score=document.createElement("strong"),text=document.createElement("p");
  name.textContent="Passage "+(index+1)+" · "+(labels[section.label]||"Review required");
  score.textContent=Number(section.score).toFixed(1)+" / 100";text.textContent=section.text;
  head.append(name,score);card.append(head,text);card.addEventListener("click",()=>selectPassage(section));$("sections").append(card);
 });
 $("metadata").textContent=data.word_count+" words"+(data.overall_score!==null?" · "+data.processing_time+" s · DACTYL":"");
}
answer.addEventListener("input",()=>{resetReport();setError();updateInput()});
answer.addEventListener("keydown",event=>{if((event.ctrlKey||event.metaKey)&&event.key==="Enter"){event.preventDefault();if(!analyze.disabled)analyze.click()}});
$("clear").addEventListener("click",()=>{answer.value="";resetReport();setError();updateInput();answer.focus()});
$("file").addEventListener("change",async event=>{
 const file=event.target.files[0];if(!file)return;
 try{
  if(!file.name.toLowerCase().endsWith(".txt")||file.size>80000)throw new Error("Choose a plain .txt file under 80 KB.");
  const value=await file.text();if(value.length>20000)throw new Error("The text exceeds 20,000 characters.");
  answer.value=value;resetReport();setError();updateInput();
 }catch(e){setError(e.message)}finally{event.target.value=""}
});
analyze.addEventListener("click",async()=>{
 if(busy||!answer.value.trim())return;
 resetReport();setError();busy=true;updateInput();
 const id=requestId;analyze.textContent="Analyzing…";
 $("empty").querySelector("h3").textContent="Reading answer";
 $("empty").querySelector("p").textContent="The first scan may take a little longer while DACTYL loads.";
 try{
  const response=await fetch("/api/v1/detect",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:answer.value})});
  const data=await response.json();
  if(!response.ok)throw new Error(typeof data.detail==="string"?data.detail:"Check your input and try again.");
  if(id===requestId)renderReport(data);
 }catch(e){if(id===requestId){resetReport();setError(e.message==="Failed to fetch"?"Cannot reach the local backend. Start the application again.":e.message)}}
 finally{busy=false;analyze.textContent="Analyze answer ↗";updateInput();health()}
});
$("download").addEventListener("click",()=>{
 if(!currentReport)return;
 const blob=new Blob([JSON.stringify(currentReport,null,2)],{type:"application/json"});
 const url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download="authorship-review.json";link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
updateInput();health();

// The green work surface follows the pointer gently, without drawing attention
// away from the answer. It remains static for touch and reduced-motion users.
{
 const view=$("workspace"),motion=matchMedia("(prefers-reduced-motion: reduce)");
 let pending=0,x=0,y=0;
 view.addEventListener("pointermove",event=>{
  if(motion.matches||event.pointerType==="touch")return;
  const bounds=view.getBoundingClientRect();x=event.clientX-bounds.left;y=event.clientY-bounds.top;
  if(!pending)pending=requestAnimationFrame(()=>{pending=0;view.style.setProperty("--glow-x",x+"px");view.style.setProperty("--glow-y",y+"px")});
 },{passive:true});
 view.addEventListener("pointerleave",()=>{if(pending)cancelAnimationFrame(pending);pending=0;view.style.removeProperty("--glow-x");view.style.removeProperty("--glow-y")});
}

// A direct navigation from the marking page opens the existing detector.
if(location.hash==="#review"){showWorkspace()}