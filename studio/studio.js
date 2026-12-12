'use strict';

const byId=id=>document.getElementById(id);
function element(tag,text){
  const node=document.createElement(tag);
  node.textContent=text;
  return node;
}

async function copy(button,text){
  const original=button.dataset.label ||= button.textContent;
  try{
    await navigator.clipboard.writeText(text);
    button.textContent='Copied';
  }catch{
    const range=document.createRange();
    const target=button.closest('dt')?.querySelector('code');
    if(target){
      range.selectNodeContents(target);
      const selection=window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }else byId('brief').select();
    button.textContent='Use manual copy';
  }
  setTimeout(()=>{button.textContent=original;},2400);
}

if(byId('layouts')){
  const buttons=[...byId('layouts').children];
  const titles={gaming:'Night Shift',creator:'Ink & Paper',education:'Study Hall'};
  const rooms=byId('rooms'),theme=byId('theme');
  let preset='gaming';
  function draw(){
    const {categories}=serverPreviews[preset][theme.value];
    const channels=categories.flatMap(c=>c.channels);
    const voice=channels.filter(c=>c.channelType==='voice').length;
    const heading=element('div','');
    heading.className='server-banner';
    heading.setAttribute('aria-live','polite');
    heading.append(element('h2',titles[preset]),element('span',
      categories.length+' categories · '+(channels.length-voice)+' text channels · '+voice+' voice rooms'));
    const tree=element('div','');
    tree.className='channel-tree';
    for(const category of categories){
      const group=document.createElement('details');
      group.open=true;
      group.append(element('summary',category.name));
      for(const channel of category.channels){
        const row=element('div','');
        const kind=channel.channelType==='voice'?'🔊':channel.access==='announcements'?'📣':'#';
        const symbol=element('span',kind);
        symbol.setAttribute('aria-label',kind==='🔊'?'Voice':kind==='📣'?'Announcement':'Text');
        row.append(symbol,element('span',channel.name));
        if(channel.access==='staff'){
          const lock=element('span','🔒');
          lock.setAttribute('aria-label','Private');
          row.append(lock);
        }
        if(channel.topic)row.title=channel.topic;
        group.append(row);
      }
      tree.append(group);
    }
    rooms.dataset.preset=preset;
    rooms.replaceChildren(heading,tree);
  }
  buttons.forEach(button=>button.onclick=()=>{
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    preset=button.dataset.preset;
    draw();
  });
  theme.onchange=draw;
  draw();
}

if(byId('search')){
  const search=byId('search'),category=byId('category');
  const groups=[...document.querySelectorAll('.commands')].map(list=>{
    const section=list.closest('section'),name=section.querySelector('h2').textContent;
    category.add(new Option(name,name));
    const rows=[...list.querySelectorAll('dt')].map(term=>{
      const command=term.querySelector('code').textContent;
      const detail=term.nextElementSibling;
      const button=element('button','Copy');
      button.setAttribute('aria-label','Copy '+command);
      button.onclick=()=>copy(button,command);
      term.append(button);
      return {term,detail,text:(command+' '+detail.textContent).toLowerCase()};
    });
    return {section,name,rows};
  });
  function filter(){
    let count=0;
    const words=search.value.toLowerCase().trim().split(/\s+/);
    for(const {section,name,rows} of groups){
      const before=count;
      for(const {term,detail,text} of rows){
        term.hidden=detail.hidden=!!((category.value&&category.value!==name)||!words.every(w=>text.includes(w)));
        if(!term.hidden)count++;
      }
      section.hidden=count===before;
    }
    byId('count').textContent=count?count+' command'+(count===1?'':'s'):'No matches. Try another service or reset the search.';
  }
  search.oninput=category.onchange=filter;
  byId('reset').onclick=()=>{category.value=search.value='';filter();search.focus();};
  document.querySelector('.tools').hidden=false;
  filter();
}

if(byId('report')){
  const file=byId('report'),records=byId('records'),summary=byId('summary');
  const types={new:'New server',renovation:'Renovation',makeover:'Makeover',advice:'Advice',recovery:'Recovery support'};
  const status=s=>typeof s==='string'&&/^[a-z_]{1,40}$/.test(s);
  const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s));
  const count=n=>Number.isSafeInteger(n)&&n>=0;
  let generation=0;
  function clear(){
    generation++;
    file.value='';
    records.replaceChildren();
    summary.textContent='No report open.';
  }
  function render(data,sample=false){
    const {requests,total,generatedAt,format}=data;
    if(format!=='disstruct-dashboard-v1'||!date(generatedAt)||!count(total)||!Array.isArray(requests)||
       !requests.length||requests.length!==Math.min(total,50))throw Error();
    const cards=requests.map(({id,type,status:state,createdAt,build})=>{
      if(typeof id!=='string'||!/^\d{15,25}$/.test(id)||typeof type!=='string'||!Object.hasOwn(types,type)||
         !status(state)||!date(createdAt))throw Error();
      const card=element('article','');
      card.className='card';
      card.append(element('h3',types[type]),element('small',sample?'Example request':'Request '+id),
        element('p',state.replaceAll('_',' ')+' · '+new Date(createdAt).toLocaleDateString()));
      if(build!==null){
        if(!status(build.status)||!count(build.done)||!count(build.total)||build.done>build.total)throw Error();
        card.append(element('strong','Build · '+build.status.replaceAll('_',' ')),
          element('p',build.done+' of '+build.total+' operations completed'));
        if(build.total){
          const bar=document.createElement('progress');
          bar.max=build.total;
          bar.value=build.done;
          bar.setAttribute('aria-label','Build operations completed');
          card.append(bar);
        }
      }
      return card;
    });
    records.replaceChildren(...cards);
    summary.textContent=(sample?'Sample data · ':'Report generated '+new Date(generatedAt).toLocaleString()+' · ')+cards.length+' of '+total+' requests';
  }
  file.onchange=async()=>{
    const input=file.files[0];
    clear();
    if(!input)return;
    const current=generation;
    summary.textContent='Reading report';
    try{
      if(input.size>65536)throw Error();
      const raw=await input.text();
      if(current===generation)render(JSON.parse(raw));
    }catch{
      if(current===generation)summary.textContent='Unable to read this report. Choose a fresh disstruct-dashboard.json from /studio.';
    }
  };
  byId('clear').onclick=clear;
  byId('demo').onclick=()=>{
    clear();
    const now=new Date().toISOString();
    render({format:'disstruct-dashboard-v1',generatedAt:now,total:2,requests:[
      {id:'100000000000000001',createdAt:now,type:'new',status:'open',build:{status:'running',done:18,total:30}},
      {id:'100000000000000002',createdAt:now,type:'advice',status:'closed',build:null}
    ]},true);
  };
  const brief=byId('brief'),service=byId('service'),button=byId('copyBrief');
  service.onchange=()=>{
    byId('prompt').textContent=[
      'Who is the server for and which channels will they need?',
      'What should we add and what must stay unchanged?',
      'Which names should change and what style do you prefer?',
      'Which version do you need help with and what went wrong?',
      'What would you like help with?'
    ][service.selectedIndex];
  };
  brief.oninput=()=>{
    const size=brief.value.trim().length;
    byId('length').textContent=brief.value.length+' / 1800'+(size<20?' · Minimum 20 characters':'');
    button.disabled=size<20||size>1800;
  };
  button.onclick=()=>copy(button,brief.value.trim());
  service.onchange();
  brief.oninput();
  window.addEventListener('pagehide',()=>{clear();brief.value='';brief.oninput();});
}
