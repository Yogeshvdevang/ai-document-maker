const $=id=>document.getElementById(id);let project,current=0,selected='',proposal=null,saveTimer,dirty=false,revision=0,queue=Promise.resolve();
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function clean(html){const t=document.createElement('template');t.innerHTML=html;const tags=new Set('P DIV SPAN H1 H2 H3 H4 H5 H6 STRONG B EM I U S SUB SUP BR HR UL OL LI FIGURE FIGCAPTION IMG TABLE THEAD TBODY TFOOT TR TD TH BLOCKQUOTE A PRE CODE'.split(' '));for(const el of [...t.content.querySelectorAll('*')]){if(!tags.has(el.tagName)){el.remove();continue;}for(const a of [...el.attributes]){if(!['src','alt','title','class','colspan','rowspan','href'].includes(a.name))el.removeAttribute(a.name);if(a.name==='src'&&!/^(ASSET:|data:image\/(png|jpeg|gif|webp);base64,)/i.test(a.value))el.removeAttribute(a.name);if(a.name==='href'&&!/^https?:\/\//i.test(a.value))el.removeAttribute(a.name);}}return t.innerHTML;}
function resolve(html){const t=document.createElement('template');t.innerHTML=clean(html);for(const img of t.content.querySelectorAll('img')){const src=img.getAttribute('src')||'';if(src.startsWith('ASSET:')){let name;try{name=decodeURIComponent(src.slice(6));}catch{name=src.slice(6);}if(project.assets[name]){img.src=project.assets[name];img.dataset.asset=name;img.alt=img.alt||name;}}}return t.innerHTML;}
function editorHtml(html){
  const template=document.createElement('template');
  template.innerHTML=resolve(html);
  let paragraph;
  for(const node of [...template.content.childNodes]){
    const block=node.nodeType===Node.ELEMENT_NODE&&node.matches(
      'p,div,h1,h2,h3,h4,h5,h6,hr,ul,ol,figure,table,blockquote,pre'
    );
    if(block){
      paragraph=null;
    }else if(paragraph){
      paragraph.append(node);
    }else if(node.nodeType!==Node.TEXT_NODE||node.textContent.trim()){
      paragraph=document.createElement('p');
      template.content.insertBefore(paragraph,node);
      paragraph.append(node);
    }
  }
  return template.innerHTML;
}
function compact(html){const t=document.createElement('template');t.innerHTML=html;for(const img of t.content.querySelectorAll('img[data-asset]')){img.setAttribute('src','ASSET:'+encodeURIComponent(img.dataset.asset));img.removeAttribute('data-asset');}return clean(t.innerHTML);}
const pageRules=document.createElement('style');
pageRules.media='screen';
document.head.append(pageRules);
let paginationFrame;
function schedulePagination(){
  cancelAnimationFrame(paginationFrame);
  paginationFrame=requestAnimationFrame(paginateEditor);
}
function paginateEditor(){
  const editor=$('editor');
  pageRules.textContent='';
  const bounds=editor.getBoundingClientRect();
  const styles=getComputedStyle(editor);
  const pageHeight=297*96/25.4;
  const gap=parseFloat(styles.getPropertyValue('--sheet-gap'));
  const topMargin=parseFloat(styles.paddingTop);
  const bottomMargin=parseFloat(styles.paddingBottom);
  const usableHeight=pageHeight-topMargin-bottomMargin;
  const step=pageHeight+gap;
  const blocks=[...editor.children];
  const positions=blocks.map(block=>block.getBoundingClientRect());
  const rules=[];
  let offset=0;
  let page=0;
  for(let index=0;index<blocks.length;index++){
    const rect=positions[index];
    const next=positions[index+1];
    const keepWithNext=next&&(blocks[index].matches('h1,h2,h3,h4,h5,h6')||
      (blocks[index].matches('p')&&blocks[index].nextElementSibling.matches('ul,ol')&&
        blocks[index].textContent.trim().endsWith(':')));
    const groupHeight=keepWithNext?next.bottom-rect.top:rect.height;
    const height=groupHeight<=usableHeight?groupHeight:rect.height;
    const top=rect.top-bounds.top;
    const pageBottom=page*step+pageHeight-bottomMargin;
    if(top+offset+height>pageBottom+0.5&&height<=usableHeight){
      page++;
      const extra=page*step+topMargin-top-offset;
      const margin=parseFloat(getComputedStyle(blocks[index]).marginTop);
      rules.push(`#editor > :nth-child(${index+1}) { margin-top: ${margin+extra}px; }`);
      offset+=extra;
    }
    page=Math.max(page,Math.floor((rect.bottom-bounds.top+offset)/step));
  }
  editor.style.setProperty('--editor-height',`${page*step+pageHeight}px`);
  pageRules.textContent=rules.join('\n');
}
function formatImportedTitle(doc){
  if(!doc.source)return doc.html;
  return doc.html.replace(
    /^\s*(?:<p>(?:margin=1in|center)<\/p>\s*)?<p>\s*(?:center\s+)?(<strong>[^<]+<\/strong>)\s+center\s*<\/p>/,
    '<p class="document-title">$1</p>'
  );
}
$('editor').addEventListener('load',schedulePagination,true);
window.addEventListener('resize',schedulePagination);
document.fonts.ready.then(schedulePagination);
function sync(){project.documents[current].html=compact($('editor').innerHTML);}
function nice(name){return name.replace(/\.(tex|tcxt)$/i,'').replace(/\s*-\s*t\d+$/i,'').replace(/^main$/i,'Overview of drone test rigs');}
function list(){const q=$('search').value.toLowerCase();$('documents').innerHTML=project.documents.map((d,i)=>({d,i})).filter(({d})=>nice(d.name).toLowerCase().includes(q)).map(({d,i})=>`<button class="${i===current?'active':''}" data-index="${i}"><span class="doc-num">${String(i+1).padStart(2,'0')}</span>${esc(nice(d.name))}</button>`).join('');}
function openDoc(i){if(project&&$('editor').innerHTML)sync();current=i;selected='';$('selectionHint').textContent='Select text in the document to target an edit.';$('docTitle').textContent=nice(project.documents[i].name);$('editor').innerHTML=editorHtml(formatImportedTitle(project.documents[i]));$('editor').closest('.canvas').scrollTop=0;list();counts();}
function counts(){schedulePagination();const text=$('editor').innerText.trim();$('wordCount').textContent=(text?text.split(/\s+/).length:0).toLocaleString()+' words';$('imageStatus').textContent=$('editor').querySelectorAll('img').length+' images in this document';$('assetCount').textContent=Object.keys(project.assets).length+' original + added images';}
function toast(s){$('toast').textContent=s;$('toast').style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').style.display='none',3500);}
async function request(url,body){const r=await fetch(url,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.error||'Request failed');return d;}
function changed(){dirty=true;revision++;sync();counts();$('saveState').textContent='Unsaved changes';clearTimeout(saveTimer);saveTimer=setTimeout(()=>save().catch(e=>toast(e.message)),1200);}
function save(){sync();const snapshot=JSON.parse(JSON.stringify(project)),rev=revision;queue=queue.catch(()=>{}).then(async()=>{await request('/api/documents',snapshot);if(revision===rev){dirty=false;$('saveState').textContent='All changes saved locally';}});return queue;}
function modal(title,html){$('modalTitle').textContent=title;$('modalBody').innerHTML=html;if(!$('modal').open)$('modal').showModal();}
function download(name,content,type){const u=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),10000);}
function msg(text,error=false){const div=document.createElement('div');div.className='message'+(error?' error':'');div.textContent=text;$('messages').append(div);div.scrollIntoView({block:'nearest'});}
async function status(){const s=await request('/api/status');$('connectionLabel').textContent=s.ready?'AI connected':'API key needed';$('connectionDot').style.background=s.ready?'#347355':'#c49342';}
function gallery(){modal('Image library · '+Object.keys(project.assets).length+' assets','<p>Select an image to insert it at the end of the document.</p><div class="gallery">'+Object.entries(project.assets).map(([name,src],i)=>`<button data-asset-index="${i}"><img src="${src}" alt="${esc(name)}"><span>${esc(name)}</span></button>`).join('')+'</div>');for(const b of $('modalBody').querySelectorAll('[data-asset-index]'))b.onclick=()=>{const name=Object.keys(project.assets)[+b.dataset.assetIndex];$('editor').insertAdjacentHTML('beforeend',resolve(`<figure class="doc-figure"><img src="ASSET:${encodeURIComponent(name)}" alt="${esc(name)}"><figcaption>${esc(name)}</figcaption></figure>`));changed();$('modal').close();};}
$('closeModal').onclick=()=>$('modal').close();$('search').oninput=list;$('documents').onclick=e=>{const b=e.target.closest('[data-index]');if(b)openDoc(+b.dataset.index);};$('editor').oninput=changed;
document.addEventListener('selectionchange',()=>{const s=window.getSelection();if(s.rangeCount&&$('editor').contains(s.anchorNode)&&$('editor').contains(s.focusNode)&&s.toString().trim()){selected=s.toString();$('selectionHint').textContent=selected.length+' characters selected';}});
for(const b of document.querySelectorAll('[data-cmd]')){b.onmousedown=e=>e.preventDefault();b.onclick=()=>{$('editor').focus();document.execCommand(b.dataset.cmd);changed();};}
$('block').onchange=()=>{$('editor').focus();document.execCommand('formatBlock',false,$('block').value);changed();};
$('editor').addEventListener('paste',e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));changed();});
$('save').onclick=()=>save().then(()=>toast('Project saved')).catch(e=>toast(e.message));$('backup').onclick=()=>{sync();download('rig-studio-backup.json',JSON.stringify(project,null,2),'application/json');};
$('export').onclick=()=>{sync();download(nice(project.documents[current].name)+'.html',`<!doctype html><html><head><meta charset="utf-8"><title>${esc(nice(project.documents[current].name))}</title><style>.document-title{text-align:center}body{max-width:850px;margin:40px auto;padding:20px;font:16px/1.7 Georgia}img{max-width:100%;height:auto}.figure-grid{display:flex;flex-wrap:wrap;gap:20px;justify-content:center}.doc-figure{max-width:46%;margin:15px 0}figcaption{font:12px Arial;color:#666}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ddd;padding:10px}@media print{body{margin:0}}</style></head><body>${resolve(project.documents[current].html)}</body></html>`,'text/html');};
$('print').onclick=()=>window.print();$('images').onclick=gallery;$('insertImage').onclick=()=>$('imageUpload').click();
$('imageUpload').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(!/^image\/(png|jpeg|gif|webp)$/.test(f.type))throw Error('Choose a PNG, JPEG, GIF or WebP image.');if(f.size>10000000)throw Error('Choose an image smaller than 10 MB.');const src=await new Promise((r,j)=>{const reader=new FileReader();reader.onload=()=>r(reader.result);reader.onerror=j;reader.readAsDataURL(f);});const name=Date.now()+'-'+f.name;project.assets[name]=src;$('editor').insertAdjacentHTML('beforeend',resolve(`<figure><img src="ASSET:${encodeURIComponent(name)}" alt="${esc(f.name)}"><figcaption>${esc(f.name)}</figcaption></figure>`));changed();}catch(e){toast(e.message);}finally{$('imageUpload').value='';}};
$('sources').onclick=()=>modal('Original source · '+project.documents[current].name,'<p>This is the preserved source. Visual edits are saved separately in the project.</p><pre>'+esc(project.documents[current].source||'No original source for this document.')+'</pre>');
$('newDoc').onclick=()=>{sync();project.documents.push({id:'doc-'+Date.now(),name:'Untitled document '+project.documents.length,source:'',html:'<h2>New engineering document</h2><p>Start writing here.</p>'});openDoc(project.documents.length-1);changed();};
$('settings').onclick=()=>{modal('AI settings','<div class="settings-form"><p>Connect an OpenAI API key for real document editing. It is held in server memory for this session and is never saved in project files.</p><label>API key<input id="apiKey" type="password" autocomplete="off" placeholder="Enter your API key"></label><label>Model<input id="model" value="'+esc(sessionStorage.getItem('rig-model')||'gpt-4.1')+'"></label><button class="primary" id="connect">Connect AI</button><p><small>You can also start the server with OPENAI_API_KEY set. API usage is billed to your OpenAI account.</small></p></div>');$('connect').onclick=async()=>{try{const key=$('apiKey').value.trim();if(!key)throw Error('Enter an API key.');sessionStorage.setItem('rig-model',$('model').value.trim()||'gpt-4.1');await request('/api/key',{key});await status();$('modal').close();toast('Key connected. Generate an edit to test access.');}catch(e){toast(e.message);}};};
for(const b of document.querySelectorAll('.suggestions button'))b.onclick=()=>{$('instruction').value=b.textContent;$('instruction').focus();};
$('generate').onclick=async()=>{const instruction=$('instruction').value.trim();if(!instruction)return toast('Describe the change first.');if($('selectionOnly').checked&&!selected)return toast('Select a passage in the document first.');sync();const index=current,original=project.documents[index].html;const selection=$('selectionOnly').checked?selected:'';const button=$('generate');button.disabled=true;button.textContent='Generating proposal…';msg(instruction);try{const result=await request('/api/ai-edit',{instruction,html:original,selection,documentName:project.documents[index].name,model:sessionStorage.getItem('rig-model')||'gpt-4.1'});proposal={index,original,html:clean(result.html),message:result.message||'Proposed edit is ready.'};const originalImages=[...original.matchAll(/src="([^"]+)"/g)].map(m=>m[1]);const retained=[...proposal.html.matchAll(/src="([^"]+)"/g)].map(m=>m[1]);const missing=originalImages.filter(x=>!retained.includes(x));modal('Review proposed edit',`<p>${esc(proposal.message)}</p>${missing.length?'<p style="color:#a6441b">Warning: '+missing.length+' image references were removed. Reject this edit if that was unintended.</p>':''}<div class="review-grid"><div><h3>Current document</h3><article>${resolve(original)}</article></div><div><h3>Proposed document</h3><article>${resolve(proposal.html)}</article></div></div><div class="review-actions"><button id="reject">Reject</button><button id="accept" class="primary">Accept edit</button></div>`);$('reject').onclick=()=>{$('modal').close();proposal=null;msg('Proposal rejected. Your document is unchanged.');};$('accept').onclick=()=>{sync();if(project.documents[index].html!==original){toast('Document changed while AI was working. Generate a new proposal.');return;}const before=original;project.documents[index].html=proposal.html;if(current===index)$('editor').innerHTML=editorHtml(proposal.html);revision++;dirty=true;save().catch(e=>toast(e.message));counts();$('modal').close();msg('AI edit accepted.');const undo=document.createElement('button');undo.textContent='Undo this AI edit';$('messages').append(undo);const accepted=project.documents[index].html;undo.onclick=()=>{sync();if(project.documents[index].html!==accepted)return toast('Later edits exist; undo those first to restore this version.');project.documents[index].html=before;if(current===index)$('editor').innerHTML=editorHtml(before);revision++;save().catch(e=>toast(e.message));counts();undo.remove();toast('AI edit undone');};proposal=null;};}catch(e){msg(e.message,true);}finally{button.disabled=false;button.textContent='✦ Generate proposed edit';}};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();$('save').click();}});
(async()=>{try{project=await request('/api/documents');openDoc(0);$('saveState').textContent='All changes saved locally';await status();}catch(e){toast('Could not open project: '+e.message);}})();
