"use strict";
const $=id=>document.getElementById(id);
const answer=$("student-answer"),question=$("question"),reference=$("reference"),confirmed=$("confirmed");
let photo=null, stream=null, cameraGeneration=0, photoGeneration=0, busy=false, revision=0, report=null, approved=null, ocrUsed=false, mode="automatic", rubricSource="Teacher supplied", cachedScheme=null;
const completedReports=[];
const studentRef=$("student-ref");
const workflow=[...document.querySelectorAll(".workflow span")];
const error=(id,message="")=>{$(id).textContent=message;$(id).hidden=!message};
const setStep=n=>workflow.forEach((x,i)=>x.classList.toggle("current",i===n));
const num=x=>x===null||x===""||!Number.isFinite(Number(x))?null:Number(x);
const half=x=>Math.abs(x*2-Math.round(x*2))<1e-8;
const fmt=n=>n===null?"—":String(Math.round(n*100)/100);
const fieldValues=()=>[...$("criteria").querySelectorAll(".criterion")].map(row=>({description:row.querySelector(".criterion-text").value.trim(),max_marks:num(row.querySelector(".criterion-max").value)}));
const maxTotal=()=>fieldValues().reduce((s,c)=>s+(c.max_marks||0),0);
const payload=()=>mode==="automatic"?{question:question.value.trim(),answer:answer.value.trim(),max_marks:num($("auto-max").value)}:({question:question.value.trim(),reference:reference.value.trim(),answer:answer.value.trim(),criteria:fieldValues()});
const needsConfirmation=()=>Boolean(photo||ocrUsed);
const cacheMatches=p=>mode==="automatic"&&cachedScheme&&cachedScheme.question===p.question&&cachedScheme.max_marks===p.max_marks;
const sessionReports=()=>approved?[...completedReports,approved]:[...completedReports];
const updateSession=()=>{
 const count=completedReports.length+(approved?1:0);
 $("session-summary").hidden=count===0;$("session-count").textContent=String(count);
 $("session-csv").disabled=count===0;$("session-export").disabled=count===0;
 $("next-answer").disabled=busy||!approved;
};
function updateCachedScheme(){
 const cached=cacheMatches(payload());
 $("cached-scheme").hidden=!cached;
 if(cached){
  $("cached-scheme-text").textContent=cachedScheme.reference+"\n\n"+cachedScheme.criteria.map(c=>c.description+" ("+fmt(c.max_marks)+" marks)").join("\n");
 }
 $("regenerate-scheme").disabled=busy;
}
const ready=()=>{const p=payload();if(!p.question||!p.answer||(needsConfirmation()&&!confirmed.checked))return false;
 if(mode==="automatic")return p.max_marks!==null&&p.max_marks>=.5&&p.max_marks<=300&&half(p.max_marks);
 return Boolean(p.reference&&p.criteria.length&&p.criteria.every(c=>c.description&&c.max_marks!==null&&c.max_marks>0&&c.max_marks<=100&&half(c.max_marks))&&maxTotal()<=300&&p.question.length+p.reference.length+p.answer.length+p.criteria.reduce((s,c)=>s+c.description.length,0)<=18000)};
function invalidate(){
 revision++;report=null;approved=null;$("grade-result").hidden=true;$("grade-empty").hidden=false;$("teacher-confirm").checked=false;
 $("authorship-result").hidden=true;setStep(0);error("grade-error");updateSession();
}
function update(){
 $("rubric-total").textContent=fmt(maxTotal());updateCachedScheme();updateSession();
 $("auto-fields").hidden=mode!=="automatic";$("rubric-fields").hidden=mode==="automatic";$("manual").hidden=mode==="automatic";
 $("mode-auto").setAttribute("aria-pressed",String(mode==="automatic"));$("mode-rubric").setAttribute("aria-pressed",String(mode==="rubric"));
 $("mode-auto").disabled=busy;$("mode-rubric").disabled=busy;
 $("ocr-confirm-line").hidden=!needsConfirmation();$("ocr-confirm-note").hidden=!needsConfirmation();
 $("grade").disabled=busy||!ready();$("manual").disabled=busy||!ready();
 $("transcribe").disabled=busy||!photo;
 $("open-camera").disabled=busy;$("photo-file").disabled=busy;
 $("clear-answer").disabled=busy;$("remove-photo").disabled=busy;
 $("grade-readiness").textContent=busy?"Local AI is working. This can take a moment on CPU.":ready()?(mode==="automatic"?(cacheMatches(payload())?"Ready to mark against your reviewed scheme.":"Ready to generate a scheme and suggest marks."):"Ready to suggest marks or mark manually."):(needsConfirmation()&&!confirmed.checked?"Confirm the transcription against the original.":mode==="automatic"?"Enter the question, maximum marks and student answer.":"Enter the question, marking guidance and criteria.");
 $("add-criterion").disabled=$("criteria").children.length>=12;
 for(const remove of $("criteria").querySelectorAll(".remove-criterion"))remove.disabled=$("criteria").children.length===1;
}
async function request(path,data){
 const resp=await fetch("/api/v1/"+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
 let out;try{out=await resp.json()}catch{throw Error("Local server returned an unreadable response.")}
 if(!resp.ok)throw Error(typeof out.detail==="string"?out.detail:"Check the input and try again.");
 return out;
}
async function health(){
 try{const r=await fetch("/api/v1/evaluation/health",{cache:"no-store"});if(!r.ok)throw Error();const data=await r.json();$("engine").className="engine "+(data.ready?"ready":"warn");$("engine-text").textContent=data.ready?"Local evaluator ready":"Ollama setup needed";$("engine").title=data.message;}
 catch{$("engine").className="engine warn";$("engine-text").textContent="Evaluator offline";}
}
function row(description="",maximum=2){
 const el=document.createElement("div");el.className="criterion";
 const desc=document.createElement("input");desc.className="criterion-text";desc.maxLength=500;desc.placeholder="e.g. Explains the key concept";desc.setAttribute("aria-label","Criterion description");desc.value=description;
 const marks=document.createElement("input");marks.className="criterion-max";marks.type="number";marks.min=".5";marks.max="100";marks.step=".5";marks.value=maximum;marks.setAttribute("aria-label","Maximum marks");
 const remove=document.createElement("button");remove.type="button";remove.className="remove-criterion";remove.textContent="×";remove.setAttribute("aria-label","Remove criterion");remove.addEventListener("click",()=>{el.remove();invalidate();update()});
 el.append(desc,marks,remove);$("criteria").append(el);return desc;
}
function changeMode(next){if(busy||mode===next)return;cachedScheme=null;mode=next;invalidate();update();}
 $("mode-auto").addEventListener("click",()=>changeMode("automatic"));
 $("mode-rubric").addEventListener("click",()=>changeMode("rubric"));
 $("auto-max").addEventListener("input",()=>{cachedScheme=null;invalidate();update()});
 $("regenerate-scheme").addEventListener("click",()=>{
  if(busy||!cachedScheme)return;
  if(report&&!window.confirm("Discard this report and generate a new scheme? Export or choose Next answer first to keep an approved report."))return;
  cachedScheme=null;invalidate();update();
 });
 row();$("add-criterion").addEventListener("click",()=>{const d=row("",1);invalidate();update();d.focus()});
$("criteria").addEventListener("input",()=>{invalidate();update()});
question.addEventListener("input",()=>{cachedScheme=null;invalidate();update()});
 reference.addEventListener("input",()=>{invalidate();update()});
 studentRef.addEventListener("input",()=>{if(report){unapprove();updateFinal()}});
answer.addEventListener("input",()=>{confirmed.checked=false;invalidate();update()});
confirmed.addEventListener("change",()=>{invalidate();update()});
function clearPhoto(){
 photoGeneration++;photo=null;$("scan-preview").removeAttribute("src");$("scan-preview").hidden=true;$("scan-placeholder").hidden=false;$("remove-photo").hidden=true;$("ocr-warnings").hidden=true;
 $("capture-status").textContent="Your photo stays on this device. Camera access requires permission.";error("scan-error");update();
}
$("remove-photo").addEventListener("click",()=>{clearPhoto();confirmed.checked=false;invalidate();update()});
function resetStudent(){
 clearPhoto();answer.value="";studentRef.value="";confirmed.checked=false;ocrUsed=false;
 $("feedback").value="";$("marked-criteria").replaceChildren();invalidate();update();
}
$("clear-answer").addEventListener("click",()=>{
 if(approved&&!window.confirm("Clear this approved answer without adding it to the session? Choose Next answer to keep it."))return;
 resetStudent();
});
function imageFromFile(file){
 return new Promise((resolve,reject)=>{const url=URL.createObjectURL(file),img=new Image();img.onload=()=>{URL.revokeObjectURL(url);resolve(img)};img.onerror=()=>{URL.revokeObjectURL(url);reject(Error("This image could not be opened."))};img.src=url});
}
function toPhoto(source,width,height){
 if(!width||!height)throw Error("The image is empty.");
 const scale=Math.min(1,1900/Math.max(width,height));
 const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
 const ctx=canvas.getContext("2d");ctx.fillStyle="white";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(source,0,0,canvas.width,canvas.height);
 const url=canvas.toDataURL("image/jpeg",.9);if(!url.startsWith("data:image/jpeg;base64,"))throw Error("Could not prepare the image.");
 if(url.length>6_900_000)throw Error("The photo is too large. Use a smaller image.");
 return url;
}
function showPhoto(url){
 photo=url;photoGeneration++;$("scan-preview").src=url;$("scan-preview").hidden=false;$("scan-placeholder").hidden=true;$("remove-photo").hidden=false;
 $("ocr-warnings").hidden=true;confirmed.checked=false;invalidate();error("scan-error");$("capture-status").textContent="Photo ready. Select Read handwriting to transcribe it, or type the answer yourself.";update();
}
$("photo-file").addEventListener("change",async event=>{
 const f=event.target.files[0];event.target.value="";if(!f)return;const generation=++photoGeneration;
 try{if(!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>18*1024*1024)throw Error("Choose a JPEG, PNG or WebP image under 18 MB.");
 const img=await imageFromFile(f);if(generation===photoGeneration)showPhoto(toPhoto(img,img.naturalWidth,img.naturalHeight));}
 catch(e){if(generation===photoGeneration)error("scan-error",e.message)}
});
const dialog=$("camera-dialog"),video=$("camera-video");
function stopCamera(){cameraGeneration++;if(stream){for(const t of stream.getTracks())t.stop();stream=null}video.srcObject=null;$("take-photo").disabled=true;}
function closeCamera(){stopCamera();if(dialog.open)dialog.close();}
dialog.addEventListener("close",stopCamera);dialog.addEventListener("cancel",stopCamera);
for(const id of ["close-camera","cancel-camera"])$(id).addEventListener("click",closeCamera);
window.addEventListener("pagehide",stopCamera);
$("open-camera").addEventListener("click",async()=>{
 error("scan-error");const generation=++cameraGeneration;
 $("camera-status").textContent="Waiting for your camera…";$("take-photo").disabled=true;dialog.showModal();
 try{
  if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw Error("Camera requires localhost or HTTPS. You can upload an image instead.");
  const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1920},height:{ideal:1080}},audio:false});
  if(generation!==cameraGeneration||!dialog.open){media.getTracks().forEach(t=>t.stop());return}
  stream=media;video.srcObject=stream;await video.play();
  if(generation!==cameraGeneration)return;
  $("camera-status").textContent="Hold still and capture the whole answer.";$("take-photo").disabled=!video.videoWidth;
 }catch(e){if(generation===cameraGeneration){stopCamera();$("camera-status").textContent=e.name==="NotAllowedError"?"Camera permission was denied. Allow access or upload a photo.":e.name==="NotFoundError"?"No camera found. Upload a photo instead.":e.message||"Camera unavailable. Upload a photo instead.";}}
});
$("take-photo").addEventListener("click",()=>{try{showPhoto(toPhoto(video,video.videoWidth,video.videoHeight));closeCamera()}catch(e){$("camera-status").textContent=e.message}});
$("transcribe").addEventListener("click",async()=>{
 if(busy||!photo)return;
 if(answer.value.trim()&&!window.confirm("Replace the existing answer text with a new transcription?"))return;
 const image=photo,generation=photoGeneration,answerBefore=answer.value;busy=true;update();error("scan-error");$("capture-status").textContent="Reading handwriting locally…";$("ocr-warnings").hidden=true;
 try{const data=await request("evaluation/transcribe",{image_base64:image.split(",")[1],mime:"image/jpeg"});
 if(generation!==photoGeneration||answer.value!==answerBefore)return;
 if(!data.text?.trim()){error("scan-error","No answer text was recognized. Retake the photo or type it manually.")}
 else{answer.value=data.text;ocrUsed=true;confirmed.checked=false;invalidate();$("capture-status").textContent="Transcription ready. Check every word against the photo.";answer.focus();}
 if(data.warnings?.length){$("ocr-warnings").textContent=data.warnings.join(" • ");$("ocr-warnings").hidden=false}
 }catch(e){error("scan-error",e.message);$("capture-status").textContent="You can retry or type the answer manually."}
 finally{busy=false;update();health()}
});
function reportRows(result,manual=false){
 const box=$("marked-criteria");box.replaceChildren();
 result.criteria.forEach(c=>{
  const el=document.createElement("article");el.className="mark-row";
  const header=document.createElement("header"),title=document.createElement("h3"),label=document.createElement("label"),input=document.createElement("input"),max=document.createElement("span");
  title.textContent=c.description;input.className="mark-input";input.type="number";input.min=0;input.max=c.max_marks;input.step=.5;input.required=true;input.setAttribute("aria-label","Final marks for "+c.description);
  input.value=c.suggested_marks===null?"":c.suggested_marks;max.textContent="/ "+fmt(c.max_marks);label.append(input,max);header.append(title,label);el.append(header);
  if(!manual){const proposed=document.createElement("p");proposed.className="ai-mark";proposed.textContent=c.suggested_marks===null?"Teacher score required":"AI suggested "+fmt(c.suggested_marks)+" / "+fmt(c.max_marks);el.append(proposed);}
  if(c.reason){const reason=document.createElement("p");reason.textContent=c.reason;el.append(reason);}
  if(c.evidence){const quote=document.createElement("blockquote");quote.textContent="“"+c.evidence+"”";el.append(quote);}
  input.addEventListener("input",()=>{unapprove();updateFinal()});box.append(el);
 });
}
function render(result,p,manual=false){
 report={data:result,inputs:{...p,reference:result.reference||p.reference},manual};
 $("generated-scheme").hidden=result.mode!=="automatic";
 $("generated-answer").textContent=result.reference||"";
 $("scheme-notes").textContent=result.scheme_notes||"Check the generated answer and criteria before approving.";approved=null;$("grade-empty").hidden=true;$("grade-result").hidden=false;
 $("report-label").textContent=manual?"Manual marking · teacher review required":"Suggested marks · teacher review required";
 $("mark-max").textContent=fmt(result.max_total);$("review-status").textContent="Draft";$("approval-status").textContent="Approval is required before export.";
 $("review-warning").textContent=result.needs_review?"Some evidence or reasoning requires extra teacher review.":"";
 $("feedback").value=result.feedback||"";$("teacher-confirm").checked=false;
 $("authorship-result").hidden=true;$("authorship-check").disabled=false;
 reportRows(result,manual);setStep(2);updateFinal();
 $("grade-report").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
}
$("grade").addEventListener("click",async()=>{
 if(busy||!ready())return;const p=payload(),id=revision;busy=true;update();error("grade-error");setStep(1);$("grade").textContent="Evaluating…";
 try{
  const scheme=cacheMatches(p)?cachedScheme:null;
  const result=scheme
   ? await request("evaluation/grade",{question:p.question,reference:scheme.reference,answer:p.answer,criteria:scheme.criteria})
   : await request(mode==="automatic"?"evaluation/grade-auto":"evaluation/grade",p);
  if(scheme)Object.assign(result,{mode:"automatic",reference:scheme.reference,scheme_notes:scheme.scheme_notes,
    reference_source:"AI-generated rubric reused after teacher review"});
  if(id===revision)render(result,p);
 }
 catch(e){if(id===revision){error("grade-error",e.message);setStep(0)}}
 finally{busy=false;$("grade").textContent="Suggest marks";update();health()}
});
$("reuse-scheme").addEventListener("click",()=>{
 if(!report||busy||report.data.mode!=="automatic")return;
 const d=report.data;if(!window.confirm("Use this generated scheme as an editable rubric? The current draft report will be cleared."))return;
 reference.value=d.reference;rubricSource="AI-generated, teacher-editable";$("criteria").replaceChildren();
 for(const c of d.criteria)row(c.description,c.max_marks);
 changeMode("rubric");reference.focus();
});
$("manual").addEventListener("click",()=>{
 if(busy||mode!=="rubric"||!ready())return;const p=payload();render({criteria:p.criteria.map((c,index)=>({...c,index,suggested_marks:null,evidence:"",reason:""})),max_total:maxTotal(),feedback:"",needs_review:false,model:null},p,true);
});
function marks(){
 if(!report)return null;
 const list=[...$("marked-criteria").querySelectorAll(".mark-input")].map((input,i)=>{const value=num(input.value),max=report.data.criteria[i].max_marks;return value!==null&&Number.isFinite(value)&&value>=0&&value<=max&&half(value)?value:null});
 return list.every(v=>v!==null)?list:null;
}
function unapprove(){approved=null;$("teacher-confirm").checked=false;$("review-status").textContent="Draft";$("approval-status").textContent="Approval is required before export.";$("report-label").textContent=report?.manual?"Manual marking · teacher review required":"Suggested marks · teacher review required";}
function updateFinal(){
 const list=marks(), total=list?list.reduce((s,n)=>s+n,0):null;
 $("mark-score").textContent=fmt(total);$("approve").disabled=!list||!$("teacher-confirm").checked;$("export").disabled=!approved;updateSession();
}
$("feedback").addEventListener("input",()=>{unapprove();updateFinal()});
$("teacher-confirm").addEventListener("change",()=>{if(!$("teacher-confirm").checked)unapprove();updateFinal()});
$("approve").addEventListener("click",()=>{
 const list=marks();if(!report||!list||!$("teacher-confirm").checked)return;
 approved={answer_number:completedReports.length+1,student_ref:studentRef.value.trim(),mode:report.manual?"manual":report.data.mode||"rubric",reference_source:report.data.reference_source||rubricSource,question:report.inputs.question,reference:report.inputs.reference,student_answer:report.inputs.answer,criteria:report.data.criteria.map((c,i)=>({...c,final_marks:list[i]})),final_total:list.reduce((s,v)=>s+v,0),maximum_total:report.data.max_total,feedback:$("feedback").value,model:report.data.model,teacher_approved:true,approved_at:new Date().toISOString()};
 $("review-status").textContent="Teacher approved";$("report-label").textContent="Final marks";$("approval-status").textContent="Marked and approved. Export is ready.";updateFinal();
});
function downloadFile(filename,content,type){
 const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$("export").addEventListener("click",()=>{
 if(approved)downloadFile("authorship-marking-report.json",JSON.stringify(approved,null,2),"application/json");
});
$("next-answer").addEventListener("click",()=>{
 if(busy||!approved||!report)return;
 if(mode==="automatic"&&report.data.mode==="automatic"){
  cachedScheme={question:approved.question,max_marks:approved.maximum_total,reference:approved.reference,
    criteria:report.data.criteria.map(({description,max_marks})=>({description,max_marks})),
    scheme_notes:report.data.scheme_notes||""};
 }
 completedReports.push(approved);resetStudent();
 $("capture-heading").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
 studentRef.focus({preventScroll:true});
});
$("session-export").addEventListener("click",()=>{
 const reports=sessionReports();if(!reports.length)return;
 downloadFile("authorship-marking-session.json",JSON.stringify({version:1,exported_at:new Date().toISOString(),reports},null,2),"application/json");
});
function csvCell(value){
 let text=String(value??"");
 // Avoid spreadsheet formula injection in teacher-entered text.
 if(typeof value==="string"&&(/^[\s\x00-\x1f]*[=+\-@]/.test(text)||/^[\t\r\n]/.test(text)))text="'"+text;
 return '"'+text.replace(/"/g,'""')+'"';
}
$("session-csv").addEventListener("click",()=>{
 const reports=sessionReports();if(!reports.length)return;
 const rows=[["Answer","Student reference","Question","Marks awarded","Maximum marks","Percentage","Approved at"],
  ...reports.map(r=>[r.answer_number,r.student_ref,r.question,r.final_total,r.maximum_total,
    Math.round(10000*r.final_total/r.maximum_total)/100,r.approved_at])];
 downloadFile("authorship-marks.csv","\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n"),"text/csv;charset=utf-8");
});
$("authorship-check").addEventListener("click",async()=>{
 if(!report||busy)return;const rev=revision,button=$("authorship-check");
 button.disabled=true;button.textContent="Checking…";const result=$("authorship-result");result.hidden=false;result.textContent="Reading AI-writing signal locally…";
 try{const data=await request("detect",{text:report.inputs.answer});if(rev!==revision)return;
 const signal=data.overall_score===null?"Insufficient text for DACTYL.":"Model signal: "+fmt(data.overall_score)+" / 100. Not proof of authorship.";
 result.textContent=signal+(ocrUsed?" Recognition errors may distort the signal.":"")+" This does not affect marks.";
 }catch(e){if(rev===revision)result.textContent=e.message}
 finally{button.disabled=false;button.textContent="Check AI-writing signal"}
});
const surface=$("grading-surface");if(!matchMedia("(prefers-reduced-motion: reduce)").matches){let raf=0,x=0,y=0;surface.addEventListener("pointermove",event=>{if(event.pointerType==="touch")return;const b=surface.getBoundingClientRect();x=event.clientX-b.left;y=event.clientY-b.top;if(!raf)raf=requestAnimationFrame(()=>{raf=0;surface.style.setProperty("--glow-x",x+"px");surface.style.setProperty("--glow-y",y+"px")})},{passive:true})}
update();health();
