/* Optional Statcounter adapter for PDF Reader Automator.
 * Configured for your Statcounter project 6631121.
 * Save beside generic.html/generated.html under the exact name statcounter.js.
 * Plain JavaScript only: do not wrap it in HTML <script> or <noscript> tags.
 * Remove this file to disable tracking on subsequent page loads.
 * The reader calls readerStatcounter once per page load and genuine click.
 * This example uses Statcounter's normal initial hit and records clicks as
 * additional tagged pageviews. Do not also install another tracking snippet.
 * See ANALYTICS.md for setup, queues, offline behavior and verification.
 */
'use strict';
(() => {
 const PROJECT_ID=6631121;
 const SECURITY_CODE='dfac9883';
 const pending=[];
 const maximumPendingClicks=64;
 let loading=false,ready=false,failed=false;
 function record(activity){
  try{
   const counter=window._statcounter;
   if(typeof counter?.push!=='function'||typeof counter?.record_pageview!=='function')return;
   counter.push({tags:{event_name:'reader click',reader_surface:activity.surface,
    reader_target_id:activity.targetId,reader_target_tag:activity.targetTag}});
   counter.record_pageview();
  }catch{/* Tracking is optional and cannot prevent the reader action. */}
 }
 function initialize(){
  if(loading||failed||!Number.isSafeInteger(PROJECT_ID)||PROJECT_ID<=0
   ||!SECURITY_CODE||SECURITY_CODE==='REPLACE_WITH_YOUR_SECURITY_CODE')return;
  loading=true;
  window.sc_project=PROJECT_ID;window.sc_security=SECURITY_CODE;window.sc_invisible=1;
  window.sc_download_type='7z|tgz|aac|avi|csv|doc|exe|flv|gif|gz|jpe?g|js|mp(3|4|e?g)|mov|msi|pdf|phps|png|ppt|rar|sit|tar|torrent|txt|wma|wmv|xls|xml|zip';
  try{
   const script=document.createElement('script');script.async=true;
   script.addEventListener('load',()=>{
    ready=true;
    // The provider script has already recorded the normal initial pageview.
    // Only queued clicks need manual additional hits here.
    for(const item of pending.splice(0))record(item);
   },{once:true});
   script.addEventListener('error',()=>{failed=true;pending.length=0;script.remove()},{once:true});
   script.src='https://www.statcounter.com/counter/counter.js';
   (document.head||document.body||document.documentElement).appendChild(script);
  }catch{failed=true;pending.length=0}
 }
 window.readerStatcounter=activity=>{
  if(!activity||!['page-load','click'].includes(activity.kind)||failed)return;
  initialize();
  if(activity.kind!=='click'||!loading)return;
  if(ready)record(activity);
  else if(pending.length<maximumPendingClicks)pending.push(activity);
 };
})();
