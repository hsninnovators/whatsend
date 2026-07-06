const $ = (id) => document.getElementById(id);
const els = ['csvFile','csvCount','template','defaultMessage','delay','randomDelay','dailyLimit','startBtn','pauseBtn','resumeBtn','stopBtn','exportBtn','progressBar','stateLabel','total','pending','sent','failed','skipped','status','reportBody','connectionBadge','confirmDialog','consentCheck','confirmStart'].reduce((a,id)=>(a[id]=$(id),a),{});
let contacts = [], report = [], running = false, paused = false, stopped = false, stats = {total:0,pending:0,sent:0,failed:0,skipped:0};
const SETTINGS_KEY = 'consentSenderSettings';

init();
function init(){ loadSettings(); bind(); checkTab(); updateStats(); }
function bind(){
  ['template','defaultMessage','delay','randomDelay','dailyLimit'].forEach(id=>els[id].addEventListener('input', saveSettings));
  els.csvFile.addEventListener('change', handleFile);
  els.startBtn.addEventListener('click', () => { if(validateStart()) { els.consentCheck.checked=false; els.confirmStart.disabled=true; els.confirmDialog.showModal(); }});
  els.consentCheck.addEventListener('change', () => els.confirmStart.disabled = !els.consentCheck.checked);
  els.confirmDialog.addEventListener('close', () => { if(els.confirmDialog.returnValue === 'confirm') startSending(); });
  els.pauseBtn.addEventListener('click', () => { paused=true; setState('Paused'); toggleButtons(); });
  els.resumeBtn.addEventListener('click', () => { paused=false; setState('Running'); toggleButtons(); });
  els.stopBtn.addEventListener('click', () => { stopped=true; paused=false; setState('Stopping…'); toggleButtons(); });
  els.exportBtn.addEventListener('click', exportReport);
}
function loadSettings(){ const s = JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}'); els.template.value=s.template||'Hi {name}, {message}'; els.defaultMessage.value=s.defaultMessage||'Hello {name}'; els.delay.value=s.delay||30; els.randomDelay.value=s.randomDelay||0; els.dailyLimit.value=s.dailyLimit||''; }
function saveSettings(){ if(+els.delay.value < 15) els.delay.value = 15; localStorage.setItem(SETTINGS_KEY, JSON.stringify({template:els.template.value,defaultMessage:els.defaultMessage.value,delay:els.delay.value,randomDelay:els.randomDelay.value,dailyLimit:els.dailyLimit.value})); }
async function checkTab(){ const [tab] = await chrome.tabs.query({active:true,currentWindow:true}); const ok = tab?.url?.startsWith('https://web.whatsapp.com/'); els.connectionBadge.textContent = ok ? 'WhatsApp tab ready' : 'Open WhatsApp Web'; els.connectionBadge.style.background = ok ? 'rgba(37,211,102,.26)' : 'rgba(255,190,80,.28)'; }
function handleFile(e){ const file=e.target.files[0]; if(!file) return; const reader=new FileReader(); reader.onload=()=>{ try{ contacts=parseCsv(String(reader.result)); report=[]; resetStats(); renderReport(); els.csvCount.textContent=`${contacts.length} rows loaded`; setStatus(`Loaded ${contacts.length} CSV rows. Duplicates will be skipped per session.`); }catch(err){ setStatus(err.message,true); } }; reader.readAsText(file); }
function parseCsv(text){ const rows=[]; let row=[], cur='', q=false; for(let i=0;i<text.length;i++){ const c=text[i], n=text[i+1]; if(c==='"'&&q&&n==='"'){cur+='"';i++;} else if(c==='"') q=!q; else if(c===','&&!q){row.push(cur);cur='';} else if((c==='\n'||c==='\r')&&!q){ if(c==='\r'&&n==='\n') i++; row.push(cur); if(row.some(v=>v.trim())) rows.push(row); row=[]; cur=''; } else cur+=c; } row.push(cur); if(row.some(v=>v.trim())) rows.push(row); if(!rows.length) return []; const headers=rows.shift().map(h=>h.trim().toLowerCase()); ['name','phone','message'].forEach(h=>{ if(!headers.includes(h)) throw new Error(`CSV missing required column: ${h}`); }); return rows.map(r=>Object.fromEntries(headers.map((h,i)=>[h,(r[i]||'').trim()]))); }
function validatePhone(phone){ const clean=phone.replace(/[\s().-]/g,''); return /^\+[1-9]\d{7,14}$/.test(clean) ? clean : null; }
function formatMessage(c){ const msg = c.message || els.defaultMessage.value; return els.template.value.replaceAll('{name}', c.name||'').replaceAll('{phone}', c.phone||'').replaceAll('{message}', msg||''); }
function validateStart(){ saveSettings(); if(!contacts.length) return setStatus('Please import a CSV first.',true),false; if(+els.delay.value<15) return setStatus('Minimum delay is 15 seconds.',true),false; return true; }
async function startSending(){ running=true; paused=false; stopped=false; resetStats(); report=[]; renderReport(); toggleButtons(); setState('Running'); const seen=new Set(); const limit=+els.dailyLimit.value||Infinity; let attempted=0; for(const [i,c] of contacts.entries()){ if(stopped) break; await waitWhilePaused(); const phone=validatePhone(c.phone); if(!phone){ addReport(i,c,'failed','Invalid phone number. Use international format like +923001234567.'); stats.failed++; stats.pending--; updateStats(); continue; } if(seen.has(phone)){ addReport(i,c,'skipped','Duplicate number in this session.'); stats.skipped++; stats.pending--; updateStats(); continue; } if(attempted>=limit){ addReport(i,c,'skipped','Daily sending limit reached.'); stats.skipped++; stats.pending--; updateStats(); continue; } seen.add(phone); attempted++; setStatus(`Sending to ${phone}…`); const result=await sendToContent({phone,message:formatMessage({...c,phone})}); addReport(i,{...c,phone},result.ok?'sent':'failed',result.detail); stats[result.ok?'sent':'failed']++; stats.pending--; updateStats(); if(i < contacts.length-1 && !stopped) await sleep(delayMs()); }
  running=false; paused=false; stopped=false; setState('Finished'); toggleButtons(); setStatus('Session finished. Review and export the report if needed.'); }
function sendToContent(payload){ return new Promise(async(resolve)=>{ try{ const [tab]=await chrome.tabs.query({active:true,currentWindow:true}); if(!tab?.url?.startsWith('https://web.whatsapp.com/')) return resolve({ok:false,detail:'Active tab is not WhatsApp Web.'}); chrome.tabs.sendMessage(tab.id,{type:'SEND_WHATSAPP_MESSAGE',payload},res=>{ if(chrome.runtime.lastError) resolve({ok:false,detail:'Content script unavailable. Refresh WhatsApp Web and try again.'}); else resolve(res||{ok:false,detail:'No response from content script.'}); }); }catch(e){ resolve({ok:false,detail:e.message}); } }); }
function delayMs(){ return ((+els.delay.value||15)+Math.floor(Math.random()*(+els.randomDelay.value||0)+1))*1000; }
function sleep(ms){ return new Promise(r=>setTimeout(r,ms)); }
async function waitWhilePaused(){ while(paused&&!stopped) await sleep(400); }
function resetStats(){ stats={total:contacts.length,pending:contacts.length,sent:0,failed:0,skipped:0}; updateStats(); }
function updateStats(){ Object.entries(stats).forEach(([k,v])=>els[k].textContent=v); const done=stats.total?stats.total-stats.pending:0; els.progressBar.style.width=`${stats.total?(done/stats.total)*100:0}%`; }
function addReport(i,c,status,detail){ report.push({index:i+1,name:c.name||'',phone:c.phone||'',status,detail}); renderReport(); els.exportBtn.disabled=false; }
function renderReport(){ els.reportBody.innerHTML = report.length ? report.map(r=>`<tr><td>${r.index}</td><td>${esc(r.name)}</td><td>${esc(r.phone)}</td><td>${r.status}</td><td>${esc(r.detail)}</td></tr>`).join('') : '<tr><td colspan="5" class="empty">No report yet.</td></tr>'; }
function exportReport(){ const rows=[['index','name','phone','status','detail'],...report.map(r=>[r.index,r.name,r.phone,r.status,r.detail])]; const csv=rows.map(r=>r.map(v=>`"${String(v).replaceAll('"','""')}"`).join(',')).join('\n'); const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'})); a.download=`whatsapp-report-${new Date().toISOString().slice(0,10)}.csv`; a.click(); URL.revokeObjectURL(a.href); }
function setStatus(msg,err=false){ els.status.textContent=msg; els.status.style.color=err?'#d64545':'#65738a'; return false; }
function setState(s){ els.stateLabel.textContent=s; }
function toggleButtons(){ els.startBtn.disabled=running; els.pauseBtn.disabled=!running||paused; els.resumeBtn.disabled=!running||!paused; els.stopBtn.disabled=!running; }
function esc(s){ return String(s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m])); }
