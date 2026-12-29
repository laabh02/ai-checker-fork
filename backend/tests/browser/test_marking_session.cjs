"use strict";
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve(__dirname, "../../web");
const QUESTION = "What is photosynthesis?";
const REFERENCE = "Step 1: Plants convert light energy to chemical energy.";
const CRITERIA = [{ description: "Step 1: Explains photosynthesis", max_marks: 2 }];
const FIRST = "Plants use light to make glucose.";
const SECOND = "Plants make glucose using sunlight.";
const THIRD = "Plants absorb light.";
(async () => {
 const browser = await chromium.launch({
   headless:true, ...(process.env.CHROME_EXECUTABLE ? {executablePath:process.env.CHROME_EXECUTABLE}:{}),
   args:["--disable-crashpad","--disable-crash-reporter","--no-first-run"]
 });
 try {
   const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:"reduce",acceptDownloads:true});
   const requests=[], errors=[];
   page.on("pageerror",e=>errors.push(e.message));
   await page.route("http://localhost:7895/**",async route=>{
      const url=new URL(route.request().url()).pathname;
      if(url==="/api/v1/evaluation/health") return route.fulfill({json:{ready:true,message:"Ready"}});
      if(["/api/v1/evaluation/grade-auto","/api/v1/evaluation/grade"].includes(url)){
         const req=route.request().postDataJSON();
         requests.push({url,req});
         const criteria=req.criteria||CRITERIA;
         const result={model:"qwen3.5:4b",criteria:criteria.map((c,index)=>({...c,index,suggested_marks:1,evidence:req.answer,reason:"Partial credit."})),
           suggested_total:criteria.length,max_total:criteria.reduce((n,c)=>n+c.max_marks,0),feedback:"Add a fuller explanation.",needs_review:false,note:"Suggested marks only."};
         if(url.endsWith("grade-auto")) Object.assign(result,{mode:"automatic",reference:REFERENCE,scheme_notes:"",reference_source:"AI-generated; verify before approving"});
         return route.fulfill({json:result});
      }
      const f=path.join(root,url==="/grade"?"grade.html":url.startsWith("/assets/")?url.slice(8):"index.html");
      if(!fs.existsSync(f))return route.fulfill({status:404});
      return route.fulfill({body:fs.readFileSync(f),contentType:f.endsWith(".js")?"text/javascript":f.endsWith(".css")?"text/css":f.endsWith(".png")?"image/png":"text/html"});
   });
   const $=id=>page.locator("#"+id);
   const waitReport=async()=>{await $("grade-result").waitFor({state:"visible"});await page.waitForFunction(()=>document.querySelector("#grade").textContent!=="Evaluating.")};
   const grade=async()=>{await $("grade").click(); await waitReport()};
   const approve=async()=>{await $("teacher-confirm").check();await $("approve").click()};
   const download=async id=>{const pending=page.waitForEvent("download");await $(id).click();const d=await pending;return fs.readFileSync(await d.path(),"utf8")};
   await page.goto("http://localhost:7895/grade");
   assert.equal(await $("next-answer").count(),1,"Missing Next answer action");
   assert(await $("session-summary").isHidden());
   await $("question").fill(QUESTION);
   await $("student-ref").fill("Roll 01");
   await $("student-answer").fill(FIRST);
   await grade();
   assert(await $("next-answer").isDisabled(),"Do not advance an unapproved report");
   assert(await $("session-export").isDisabled(),"Do not export an unapproved report");
   assert.deepEqual(requests[0],{url:"/api/v1/evaluation/grade-auto",req:{question:QUESTION,answer:FIRST,max_marks:2}});
   await approve();
   assert(await $("next-answer").isEnabled());
   await $("next-answer").click();
   assert.equal(await $("student-answer").inputValue(),"");
   assert.equal(await $("student-ref").inputValue(),"");
   assert.equal(await $("question").inputValue(),QUESTION);
   assert.equal(await $("auto-max").inputValue(),"2");
   assert(await $("cached-scheme").isVisible(),"The teacher-reviewed rubric should be kept");
   assert(await $("grade-result").isHidden());
   assert.equal(await $("session-count").textContent(),"1");
   await $("student-ref").fill("=2+2");
   await $("student-answer").fill(SECOND);
   await grade();
   assert.deepEqual(requests[1],{url:"/api/v1/evaluation/grade",req:{question:QUESTION,reference:REFERENCE,answer:SECOND,criteria:CRITERIA}});
   assert.equal(requests.length,2,"The second answer skips automatic scheme generation");
   assert(await $("generated-scheme").isVisible());
   assert.equal(await $("generated-answer").textContent(),REFERENCE);
   assert.equal(await $("session-count").textContent(),"1","Draft cannot be counted");
   await page.locator(".mark-input").fill("1.5");
   await approve();
   assert.equal(await $("session-count").textContent(),"2");
   if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,"marking-session.png"),fullPage:true});
   const json=JSON.parse(await download("session-export"));
   assert.equal(json.reports.length,2);
   assert.deepEqual(json.reports.map(r=>[r.student_ref,r.final_total,r.maximum_total,r.teacher_approved]),[["Roll 01",1,2,true],["=2+2",1.5,2,true]]);
   assert.match(json.reports[1].reference_source,/reused/i);
   const csv=await download("session-csv");
   assert(csv.includes('"Roll 01"')); assert(csv.includes('"\'=2+2"'),"Spreadsheet formula injection must be neutralized");
   assert(csv.includes('"1.5"'));
   await page.locator(".mark-input").fill("0.5");
   assert.equal(await $("session-count").textContent(),"1","Editing a grade must remove that unapproved score from the export");
   assert(await $("next-answer").isDisabled());
   await approve();
   await $("next-answer").click();
   assert.equal(await $("session-count").textContent(),"2");
   await $("question").fill("What is respiration?");
   assert(await $("cached-scheme").isHidden(),"Question changes must discard the old scheme");
   await $("student-answer").fill(THIRD);
   await grade();
   assert.equal(requests[2].url,"/api/v1/evaluation/grade-auto");
   assert.equal(requests[2].req.question,"What is respiration?");
   await approve();
   await $("next-answer").click();
   assert(await $("cached-scheme").isVisible());
   await $("regenerate-scheme").click();
   assert(await $("cached-scheme").isHidden());
   await $("student-answer").fill("A different answer.");
   await grade();
   assert.equal(requests[3].url,"/api/v1/evaluation/grade-auto");
   await page.setViewportSize({width:390,height:844});
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),"No mobile overflow");
   assert.equal(errors.length,0,errors.join("; "));
   console.log("PASS: teacher-approved reusable scheme, isolated student answers, next answer, session counts, JSON/CSV export, formula safety, approval invalidation, question change and regeneration.");
 } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
