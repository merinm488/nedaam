import { messages } from './i18n.js';
import { profilePictureURL } from './lib/avatar.js';
import { requiresApplication } from './lib/application.js';
import { historyTable } from './lib/tables.js';
import { schemeReading } from './lib/source-content.js';
import { matchScheme, rankSchemes } from './lib/matching.js';
import { searchSchemes } from './lib/search.js';
import { localize,schemeURL,sourceDate,criteriaContent,detailsForLanguage } from './lib/localization.js';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const categories=['education','seniors','women','disability','employment','agriculture','fisheries','housing','health','transgender'];
const iconPaths={sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-6v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',system:'M3 4h18v13H3V4Zm5 17h8m-4-4v4',moon:'M20.8 13A9 9 0 0 1 11 3.2 9 9 0 1 0 20.8 13Z',refresh:'M20 7V3l-3 3a8 8 0 1 0 3 9M20 3h-5',search:'m21 21-5-5M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15Z',arrow:'M5 12h14m-6-6 6 6-6 6',check:'m5 12 4 4L19 6',shield:'m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Zm-4 9 3 3 5-5',bookmark:'M6 3h12v18l-6-4-6 4V3Z',note:'M14 3H4v18h16V11M17 2l5 5-10 10-6 1 1-6L17 2Zm-10 9 5 5',education:'m2 9 10-5 10 5-10 5L2 9Zm4 3v5l6 3 6-3v-5m4-3v8',seniors:'M8 21v-8m0 3-3 5m3-8 5 3 2 5M7 4a2 2 0 1 0 4 0 2 2 0 0 0-4 0Zm2 4-2 5m2-5 4 4h4m0 0v9',women:'M9 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-6 13v-5a6 6 0 0 1 12 0v5m3-9a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm0 3c3 0 4 3 4 6',disability:'M13 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-1 3v6h6l3 6M12 9h5M8 10a6 6 0 1 0 8 8',employment:'M3 7h18v14H3V7Zm5 0V3h8v4M3 12l9 3 9-3m-9 0v4',agriculture:'M12 21V9m0 7C2 16 3 5 3 5s10 0 9 11Zm0-4c0-9 9-10 9-10s1 10-9 10Z',fisheries:'M3 12c5-8 12-8 16-3l3-4v14l-3-4c-4 5-11 5-16-3Zm5-1v2',housing:'m2 11 10-9 10 9M5 9v12h14V9m-10 12v-8h6v8',health:'M12 21S2 14 2 8c0-6 8-7 10-1 2-6 10-5 10 1 0 6-10 13-10 13Z',transgender:'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 0v5m-3-2h6m1-12 5-5m-5 0h5v5M8 8 3 3m0 5V3h5',close:'m6 6 12 12M6 18 18 6',external:'M14 3h7v7m0-7L10 14M11 3H3v18h18v-8',clock:'M12 8v5l3 2m-3 7a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z',plus:'M12 4v16M4 12h16',info:'M12 11v6m0-10v1m0 14a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z',globe:'M2 12h20M12 2c-7 7-7 13 0 20 7-7 7-13 0-20Zm0 20a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z',user:'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 11v-3a8 8 0 0 1 16 0v3'};
const icon=(name,cls='')=>`<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${iconPaths[name]||iconPaths.info}"/></svg>`;
let storedLang='en';try{storedLang=localStorage.getItem('nedaam-language')||'en';}catch{}
const state={lang:storedLang==='ml'?'ml':'en',view:'home',category:'all',department:'all',scope:'all',query:'',catalogue:null,me:null,saved:new Map(),profiles:[],active:0,error:false,accountLoading:true,accountError:false,savedLoading:false,savedError:false,finder:null,detail:null,noteOpen:false,busy:false};
const t=key=>messages[state.lang][key]??messages.en[key]??key;
const localized=v=>localize(v,state.lang);
const department=k=>t('departmentNames')[k]||k;
const date=s=>s?new Intl.DateTimeFormat(state.lang==='ml'?'ml-IN':'en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'}).format(new Date(s)):t('neverChecked');
const profile=()=>state.profiles[state.active];
const findScheme=id=>state.catalogue?.schemes.find(s=>s.id===id)||state.saved.get(id)?.scheme;
let toastTimer;
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),4500);}
async function api(path,options={}){
 const response=await fetch(path,{credentials:'same-origin',...options,headers:{...(options.body?{'Content-Type':'application/json'}:{}),...options.headers}});
 const body=await response.json();
 if(!response.ok){const e=new Error(body.error||'REQUEST_FAILED');e.status=response.status;e.payload=body;throw e;}return body;
}
function nav(view){state.view=view;state.detail=null;location.hash=view==='home'?'':view;render();window.scrollTo({top:0,behavior:'instant'});$('#main')?.focus({preventScroll:true});}
function themeSwitch(){return `<div class="theme-row"><span>${t('theme')}</span><div class="theme-switch" role="group" aria-label="${esc(t('theme'))}">${[['light','sun','themeLight'],['system','system','themeSystem'],['dark','moon','themeDark']].map(([value,glyph,label])=>`<button type="button" data-action="theme" data-theme="${value}" aria-label="${esc(t(label))}" title="${esc(t(label))}" aria-pressed="${window.nedaamTheme.get()===value}">${icon(glyph)}</button>`).join('')}</div></div>`;}
const failedAvatarURLs=new Set();
function accountPicture(){
 if(state.accountLoading||state.accountError)return '';
 const url=profilePictureURL(state.me?.member?.picture,location.origin);
 return failedAvatarURLs.has(url)?'':url;
}
function accountAvatar(){
 const picture=accountPicture();
 return icon('user')+(picture?`<img class="account-avatar" src="${esc(picture)}" alt="" width="42" height="42" referrerpolicy="no-referrer">`:'');
}
$('#app').addEventListener('load',event=>{
 if(event.target.matches('.account-avatar'))event.target.classList.add('is-loaded');
},true);
$('#app').addEventListener('error',event=>{
 if(event.target.matches('.account-avatar')){failedAvatarURLs.add(event.target.getAttribute('src'));event.target.remove();}
},true);
function sessionControls(){
 if(state.accountLoading)return `<div class="account-pending" role="status" aria-label="${t('loadingAccount')}"><span class="skeleton skeleton-line" aria-hidden="true"></span></div>`;
 if(state.accountError)return `<button class="account-link" data-action="retry-account">${icon('refresh')}<span>${t('retryAccount')}</span></button>`;
 return state.me?.member?`<a class="account-link" href="${esc(state.me.accountURL)}">${icon('user')}<span>${t('account')}</span></a><button data-action="logout">${icon('external')}<span>${t('signOut')}</span></button>`:`<a class="account-link" href="${esc(state.me?.loginURL||'/auth/login?redirect=/')}">${icon('user')}<span>${t('signIn')}</span></a>`;
}
function header(){return `<header class="header"><div class="nav-wrap"><a class="brand" href="#" data-action="nav" data-view="home" aria-label="Nedaam"><img src="/favicon.svg" alt="" width="38" height="38"><span class="brand-name">Nedaam<span class="brand-ml">നേടാം</span></span></a><nav aria-label="${esc(t('menu'))}"><button class="nav-link ${state.view==='discover'?'active':''}" data-action="nav" data-view="discover">${t('discover')}</button></nav><div class="header-actions"><details class="account-menu"><summary aria-label="${esc(t('accountMenu'))}">${accountAvatar()}</summary><div class="account-dropdown"><button class="language-button" data-action="language" aria-label="${state.lang==='en'?'മലയാളത്തിലേക്ക് മാറ്റുക':'Switch to English'}">${icon('globe')}<span>${state.lang==='en'?'മലയാളം':'English'}</span></button><button data-action="nav" data-view="saved">${icon('bookmark')}<span>${t('saved')}</span>${state.saved.size?`<span class="count">${state.saved.size}</span>`:''}</button>${themeSwitch()}<div class="account-session">${sessionControls()}</div></div></details></div></div></header>`;}
function catalogueUpdated(){return state.catalogue?.generatedAt?`${t('lastUpdated')}: <time datetime="${esc(state.catalogue.generatedAt)}">${date(state.catalogue.generatedAt)}</time>`:'';}
function footer(){return `<div class="site-notice"><p class="catalogue-updated">${catalogueUpdated()}</p></div><footer><p class="site-disclaimer">${t('disclaimer')}</p><div class="footer-links"><button data-action="nav" data-view="sources">${t('sources')}</button></div></footer>`;}
function home(){return `<section class="hero"><div class="hero-copy"><div class="eyebrow"><span class="dot"></span>${t('eyebrow')}</div><h1>${t('heroTitle').split('\n').map(esc).join('<br>')}</h1><p class="hero-description">${t('heroText')}</p><div class="hero-buttons"><button class="button primary" data-action="finder">${t('start')}${icon('arrow')}</button><button class="text-button" data-action="nav" data-view="discover">${t('browse')}</button></div></div><img class="hero-image" src="/hero-art.webp?v=hair-2" alt="" width="1280" height="853" fetchpriority="high" decoding="async"></section><section class="categories-section"><div class="eyebrow">${t('categoryEyebrow')}</div><h2>${t('categoryTitle')}</h2><div class="category-grid">${categories.map(c=>`<button class="category-tile ${c}" data-action="category" data-category="${c}"><span class="category-icon">${icon(c)}</span><span>${t(c)}</span>${icon('arrow','tile-arrow')}</button>`).join('')}</div></section>`;}
function empty(title,description='',button=true){return `<div class="empty-state">${icon('search')}<h3>${esc(title)}</h3><p>${esc(description)}</p>${button?`<button class="button secondary" data-action="nav" data-view="discover">${t('browse')}</button>`:''}</div>`;}
function bookmark(s){const saved=state.saved.has(s.id);return `<button ${state.accountLoading||state.accountError||state.savedLoading||state.savedError?'disabled':''} class="bookmark-button ${saved?'is-saved':''}" data-action="bookmark" data-id="${s.id}" aria-label="${esc(t(saved?'removeSave':'save'))}" aria-pressed="${saved}">${icon('bookmark')}</button>`;}
function schemeActions(s,inDetail=false){
 const hasNote=!!state.saved.get(s.id)?.note,label=t(hasNote?'editNote':'addNote');
 return `<div class="scheme-actions">${bookmark(s)}<button type="button" class="note-button ${hasNote?'has-note':''}" data-action="note" data-id="${esc(s.id)}" aria-label="${esc(label)}" title="${esc(label)}" ${inDetail?`aria-controls="scheme-note" aria-expanded="${state.noteOpen}"`:'aria-haspopup="dialog"'}>${icon('note')}</button></div>`;
}
function noteEditor(id){
 if(state.accountLoading||state.savedLoading)return `<p class="muted" data-note-pending role="status">${t('loadingSaved')}</p>`;
 if(state.accountError||state.savedError)return `<div data-note-pending>${loadFailure(state.accountError?'accountLoadError':'savedLoadError',state.accountError?'retry-account':'retry-saved')}</div>`;
 if(!state.me?.member)return `<p>${t('signInToNote')}</p><a class="button secondary" href="${esc(state.me?.loginURL||'/auth/login?redirect=/')}">${t('signIn')}${icon('arrow')}</a>`;
 const saved=state.saved.get(id);
 return `<form id="note-form"><label for="private-note">${t('note')}</label><textarea id="private-note" maxlength="4000" rows="4" ${state.busy?'readonly':''} data-saved="${esc(saved?.note||'')}" placeholder="${esc(t('notePlaceholder'))}" aria-describedby="note-hint">${esc(saved?.note||'')}</textarea><p id="note-hint" class="muted">${t('noteHint')}</p><button class="button secondary" type="submit" ${state.busy?'disabled':''}>${t(state.busy?'saving':'saveNote')}</button></form>`;
}
function notePanel(id){return `<div id="scheme-note" class="note-panel" ${state.noteOpen?'':'hidden'}>${state.noteOpen?noteEditor(id):''}</div>`;}
function discardNote(){const input=$('#private-note');return !input||input.value===input.dataset.saved||confirm(t('unsavedNote'));}
function toggleNote(id){
 if(state.detail!==id){if(!discardNote())return;showDetail(id,true);}
 else{
  if(state.noteOpen&&!discardNote())return;
  state.noteOpen=!state.noteOpen;
  const panel=$('#scheme-note');panel.hidden=!state.noteOpen;panel.innerHTML=state.noteOpen?noteEditor(id):'';
  $('#dialog .note-button').setAttribute('aria-expanded',String(state.noteOpen));
 }
 if(state.noteOpen)$('#private-note')?.focus();else $('#dialog .note-button')?.focus();
}

function freshness(s){if(s.verification==='changed')return 'sourceChanged';if(s.verification==='unavailable')return 'sourceUnavailable';if(!sourceDate(s,state.lang) || Date.now()-Date.parse(sourceDate(s,state.lang))>7*86400000)return 'sourceStale';return 'sourceChecked';}
function scopeTag(s){return ['state','central'].includes(s.scope)?`<span class="tag scope-tag">${t(s.scope)}</span>`:'';}
function card(s,match=null){return `<article class="scheme-card"><div class="card-top"><span class="scheme-icon category-icon ${s.categories[0]||'education'}">${icon(s.categories[0]||'info')}</span>${schemeActions(s)}</div><div class="card-meta">${esc(department(s.department))}</div><h3><button data-action="detail" data-id="${s.id}">${esc(localized(s.title))}</button></h3><p class="card-summary">${esc(localized(s.summary))}</p>${!s.title[state.lang]||!s.summary[state.lang]?`<p class="original-language-note">${t('originalLanguageNotice')}</p>`:''}<div class="tags">${s.categories.slice(0,2).map(c=>`<span>${t(c)}</span>`).join('')}${scopeTag(s)}</div>${match?`<div class="match-info"><span class="status ${match.status}">${icon(match.status==='likely'?'check':'info')}${t(match.status)}</span><p>${esc(match.checks.find(c=>c.state==='pass')?localized(match.checks.find(c=>c.state==='pass').label):t(match.status==='not_matched'?'knownMismatch':'noKnownMismatch'))}</p></div>`:''}<div class="card-bottom"><span title="${esc(t(freshness(s)==='sourceChecked'?'sourceCheckedHelp':freshness(s)))}" class="source-badge ${s.verification!=='source_confirmed'?'warning':''}">${icon(s.verification==='source_confirmed'?'clock':'info')}${t(freshness(s))}</span><button class="card-link" data-action="detail" data-id="${s.id}" aria-label="${esc(t('viewDetails')+': '+localized(s.title))}">${icon('arrow')}</button></div></article>`;}
function pendingCards(label='loadingSchemes',columns='two-columns'){
 return `<div class="data-loading" role="status" aria-label="${t(label)}"><span class="sr-only">${t(label)}</span><div class="cards ${columns}" aria-hidden="true">${Array.from({length:6},()=>'<div class="skeleton-card"><span class="skeleton skeleton-icon"></span><span class="skeleton skeleton-line short"></span><span class="skeleton skeleton-title"></span><span class="skeleton skeleton-line"></span><span class="skeleton skeleton-line"></span><span class="skeleton skeleton-line short"></span></div>').join('')}</div></div>`;
}
function loadFailure(message='loadError',action='retry'){
 return `<div class="load-error" role="alert">${icon('info')}<div><p>${t(message)}</p><button class="text-button" data-action="${action}">${t('retry')}${icon('refresh')}</button></div></div>`;
}
function cataloguePending(columns='two-columns'){return state.error?loadFailure():pendingCards('loadingSchemes',columns);}
function discoverView(){
 return `<section class="page-heading"><div class="eyebrow">${t('discover')}</div><h1>${t('exploreTitle')}</h1><p>${t('exploreText')}</p></section><section class="explore-layout"><aside class="filter-panel"><h3>${t('interests')}</h3><button class="filter-option ${state.category==='all'?'selected':''}" data-action="filter" data-category="all">${icon('globe')}${t('all')}</button>${categories.map(c=>`<button class="filter-option ${state.category===c?'selected':''}" data-action="filter" data-category="${c}">${icon(c)}${t(c)}</button>`).join('')}</aside><div class="explore-results"><form id="search-form" class="search-box" role="search">${icon('search')}<input id="search-input" name="q" type="search" value="${esc(state.query)}" maxlength="300" placeholder="${esc(t('searchPlaceholder'))}" aria-label="${esc(t('searchLabel'))}"></form><div id="search-results">${discoverResults()}</div></div></section>`;
}
function discoverResults(){
 let schemes=(state.catalogue?.schemes||[]).filter(s=>(state.scope==='all'||s.scope==='state')&&(state.category==='all'||s.categories.includes(state.category))&&(state.department==='all'||s.department===state.department));
 const result=searchSchemes(schemes,state.query);const selected=state.query?result.exact:schemes;
 return `<div class="filter-row"><span class="result-count" role="status" aria-live="polite">${state.catalogue?`${selected.length} ${t('schemeCount')}`:`<span class="skeleton skeleton-count" aria-hidden="true"></span>`}</span><select id="scope-filter" aria-label="${esc(t('allScopes'))}"><option value="state" ${state.scope==='state'?'selected':''}>${t('stateOnly')}</option><option value="all" ${state.scope==='all'?'selected':''}>${t('allScopes')}</option></select><select id="department-filter" aria-label="${esc(t('anyDepartment'))}"><option value="all">${t('anyDepartment')}</option>${[...new Set(state.catalogue?.schemes.map(s=>s.department))].map(d=>`<option value="${d}" ${d===state.department?'selected':''}>${esc(department(d))}</option>`).join('')}</select></div>${!state.catalogue?cataloguePending():selected.length?`<div class="cards two-columns">${selected.map(s=>card(s)).join('')}</div>`:empty(t(state.query?'noResults':'emptyCategory'),t(state.query?'noResultsText':'emptyCategoryText'),false)}${state.query&&result.related.length?`<h2 class="related-title">${t('related')}</h2><p class="muted">${t('noResultsText')}</p><div class="cards two-columns">${result.related.map(s=>card(s)).join('')}</div>`:''}`;
}
// Keep the search field mounted so typing, selection and IME composition are uninterrupted.
function refreshSearchResults(){
 const results=$('#search-results');if(!results)return;
 const focused=results.contains(document.activeElement)?document.activeElement.id:null;
 results.innerHTML=discoverResults();
 if(focused)document.getElementById(focused)?.focus({preventScroll:true});
}
function updateSearch(){
 const input=$('#search-input');if(!input)return;
 state.query=input.value;refreshSearchResults();
}
function resultsView(){
 const p=profile();if(!p)return empty(t('finderTitle'),t('finderIntro'));
 const ranked=rankSchemes(state.catalogue?.schemes||[],p);
 const relevant=ranked.filter(r=>r.relevant && r.match.status!=='not_matched');
 const mismatches=ranked.filter(r=>r.relevant && r.match.status==='not_matched');
 return `<section class="page-heading"><div class="eyebrow">${t('forPerson')} ${esc(p.name||t('myself'))}</div><h1>${t('dashboard')}</h1></section><div class="family-bar"><div class="family-tabs">${state.profiles.map((person,index)=>`<button class="family-tab ${state.active===index?'selected':''}" data-action="person" data-index="${index}">${icon('user')}${esc(person.name||t('myself'))}</button>`).join('')}<button class="text-button" data-action="add-person">${icon('plus')}${t('addPerson')}</button></div><button class="text-button" data-action="edit-person">${t('editAnswers')}</button><button class="text-button" data-action="reset">${t('reset')}</button></div><section class="results-section">${!state.catalogue?cataloguePending(''):`<div class="cards">${relevant.map(({scheme,match})=>card(scheme,match)).join('')||empty(t('emptyCategory'),t('emptyCategoryText'))}</div>${mismatches.length?`<details class="mismatches"><summary>${t('notMatchedTitle')} (${mismatches.length})</summary><div class="cards">${mismatches.map(({scheme,match})=>card(scheme,match)).join('')}</div></details>`:''}`}</section>`;
}
function savedView(){
 const heading=`<section class="page-heading"><div class="eyebrow">${t('saved')}</div><h1>${t('savedTitle')}</h1></section>`;
 if(state.accountLoading||state.savedLoading)return heading+pendingCards('loadingSaved','');
 if(state.accountError)return heading+loadFailure('accountLoadError','retry-account');
 if(state.savedError)return heading+loadFailure('savedLoadError','retry-saved');
 if(!state.me?.member)return `<section class="login-panel"><h1>${t('loginTitle')}</h1><p>${t('loginText')}</p><div class="login-actions"><a class="button primary" href="${esc(state.me?.loginURL||'/auth/login?redirect=/')}">${t('signIn')}</a><button class="text-button" data-action="nav" data-view="discover">${t('browse')}</button></div></section>`;
 const entries=[...state.saved.values()];
 return `${heading}<div class="cards saved-cards">${entries.map(item=>{const s=findScheme(item.schemeId);const archived=state.catalogue?!state.catalogue.schemes.some(s=>s.id===item.schemeId):item.archived===true;return `<div>${archived?`<p class="original-language-note">${t('archivedSchemeNote')}</p>`:''}${s?card(s):`<article class="scheme-card"><div class="card-top">${schemeActions({id:item.schemeId})}</div><h3><button data-action="detail" data-id="${esc(item.schemeId)}">${t('archivedScheme')}</button></h3><p class="muted">${esc(item.schemeId)}</p></article>`}${item.note?`<button class="note-preview" data-action="note" data-id="${esc(item.schemeId)}"><strong>${t('note')}</strong><span>${esc(item.note)}</span></button>`:''}</div>`;}).join('')||empty(t('savedEmpty'),t('savedEmptyText'))}</div>`;
}
function sourcesView(){
 const heading=`<section class="page-heading"><h1>${t('sources')}</h1></section>`;
 if(!state.catalogue)return heading+cataloguePending();
 // List contributing websites, not crawl attempts. A later failed page does not remove a retained source.
 const sources=state.catalogue.sources.filter(s=>s.lastCheckedAt||state.catalogue.schemes.some(scheme=>scheme.sourceId===s.id));
 return heading+`<div class="source-list">${sources.map(s=>`<article class="source-row"><span class="source-logo">${icon('globe')}</span><div><h3><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name)}${icon('external')}</a></h3><span class="muted source-host">${esc(new URL(s.url).hostname)}</span></div></article>`).join('')}</div>`;
}
function pageContent(){
 return ({home,discover:discoverView,saved:savedView,results:resultsView,sources:sourcesView}[state.view]||home)();
}
function render(){
 $('#app').classList.toggle('sources-page',state.view==='sources');
 document.documentElement.lang=state.lang;document.title=state.lang==='ml'?'നേടാം — കേരളത്തിലെ ആനുകൂല്യങ്ങൾ':'Nedaam — Kerala benefits, made simple';
 $('#app').innerHTML=header()+`<main id="main" tabindex="-1" class="main ${state.view==='home'?'home-main':''}">${pageContent()}</main>`+footer();
}
// Background requests must not replace the home page, close the avatar menu,
// steal focus, or discard a search/finder/note draft.
function refreshLoadedContent(kind){
 if(kind==='catalogue')$('.catalogue-updated').innerHTML=catalogueUpdated();
 if(kind==='account'){
  const session=$('.account-session'),content=sessionControls();if(session.innerHTML!==content)session.innerHTML=content;
  const summary=$('.account-menu summary');
  if((summary.querySelector('.account-avatar')?.getAttribute('src')||'')!==accountPicture())summary.innerHTML=accountAvatar();
 }
 const savedButton=$('.account-menu [data-view="saved"]');
 savedButton.querySelector('.count')?.remove();
 if(state.saved.size)savedButton.insertAdjacentHTML('beforeend',`<span class="count">${state.saved.size}</span>`);
 if(kind==='catalogue'&&state.view==='discover')refreshSearchResults();
 else if(state.view==='saved'||(kind==='catalogue'&&['sources','results'].includes(state.view))){
  const focused=document.activeElement,focusId=$('#main').contains(focused)?focused.id:null;
  $('#main').innerHTML=pageContent();
  if(focusId)document.getElementById(focusId)?.focus({preventScroll:true});
 }
 $$('.bookmark-button').forEach(button=>{
  const saved=state.saved.has(button.dataset.id);
  button.disabled=state.accountLoading||state.accountError||state.savedLoading||state.savedError;
  button.classList.toggle('is-saved',saved);button.setAttribute('aria-pressed',String(saved));button.setAttribute('aria-label',t(saved?'removeSave':'save'));
 });
 $$('.note-button').forEach(button=>{const hasNote=!!state.saved.get(button.dataset.id)?.note,label=t(hasNote?'editNote':'addNote');button.classList.toggle('has-note',hasNote);button.setAttribute('aria-label',label);button.title=label;});
 if(state.noteOpen&&$('#scheme-note [data-note-pending]'))$('#scheme-note').innerHTML=noteEditor(state.detail);
}
function openDialog(html,kind){state.dialogKind=kind;$('#dialog').innerHTML=html;if(!$('#dialog').open)$('#dialog').showModal();$('#dialog').scrollTop=0;}
function dialogHeader(title,eyebrow=''){return `<div class="dialog-header"><div>${eyebrow?`<div class="eyebrow">${esc(eyebrow)}</div>`:''}<h2 id="dialog-title">${esc(title)}</h2></div><button class="close-button" data-action="close-dialog" aria-label="${t('close')}">${icon('close')}</button></div>`;}
function closeDialog(force=false){if(!force&&!discardNote())return;$('#dialog').close();state.detail=null;state.noteOpen=false;state.dialogKind=null;state.finder=null;}
function startFinder(edit=false,family=false){if(!edit&&state.profiles.length>=8){toast(t('familyLimit'));return;}state.finder={step:1,name:edit?profile().name:family?'':t('myself'),interests:edit?[...profile().interests]:[],facts:edit?{...profile().facts}:{},editing:edit?state.active:null,who:family?'family':'myself'};renderFinder();}
function boolField(key,label){const value=state.finder.facts[key];return `<label class="field"><span>${t(label)}</span><select name="${key}"><option value="">${t('unknown')}</option><option value="true" ${value===true?'selected':''}>${t('yes')}</option><option value="false" ${value===false?'selected':''}>${t('no')}</option></select></label>`;}
function renderFinder(){
 const f=state.finder;
 const i=f.interests;
 const relevant=(...values)=>values.some(x=>i.includes(x));
 let content;
 if(f.step===1)content=`<fieldset><legend>${t('who')}</legend><div class="choice-row"><label class="choice"><input type="radio" name="who" value="myself" ${f.who==='myself'?'checked':''}>${t('myself')}</label><label class="choice"><input type="radio" name="who" value="family" ${f.who==='family'?'checked':''}>${t('family')}</label></div></fieldset><label class="field"><span>${t('name')} <small>(${t('optional')})</small></span><input name="name" maxlength="40" value="${esc(f.name)}" placeholder="${esc(t('namePlaceholder'))}" autocomplete="off"></label><fieldset><legend>${t('interests')}</legend><p class="muted">${t('selectMany')}</p><div class="finder-categories">${categories.map(c=>`<label class="finder-choice ${i.includes(c)?'chosen':''}"><input type="checkbox" name="interest" value="${c}" ${i.includes(c)?'checked':''}>${icon(c)}<span>${t(c)}</span></label>`).join('')}</div></fieldset>`;
 else content=`<div class="form-grid"><label class="field"><span>${t('age')} <small>(${t('optional')})</small></span><input type="number" name="age" min="0" max="120" step="1" inputmode="numeric" value="${f.facts.age??''}"></label>${relevant('women','transgender')?`<label class="field"><span>${t('gender')}</span><select name="gender"><option value="">${t('unknown')}</option>${[['woman','woman'],['man','man'],['transgender','transgenderPerson'],['other','other']].map(([v,k])=>`<option value="${v}" ${f.facts.gender===v?'selected':''}>${t(k)}</option>`).join('')}</select></label>`:''}${boolField('resident','resident')}${relevant('education')?boolField('student','student'):''}${relevant('education','disability','health')?boolField('disability','disabilityQuestion'):''}${relevant('education','disability')?boolField('parentDisability','parentDisability'):''}${relevant('disability','seniors','women','employment')?boolField('bpl','bpl'):''}${relevant('women')?boolField('widow','widow'):''}${relevant('employment')?boolField('unemployed','unemployed'):''}${relevant('housing')?boolField('homeless','homeless'):''}${relevant('agriculture')?boolField('farmer','farmer'):''}${relevant('fisheries')?boolField('fisher','fisher'):''}</div>`;
 openDialog(`${dialogHeader(t(f.step===1?'finderTitle':'aboutPerson'),t('finderStep')+' '+f.step+' / 2')}<div class="progress"><span class="${f.step===2?'complete':''}"></span></div><form id="finder-form"><div class="dialog-body">${content}<p id="finder-error" class="error-message" role="alert"></p></div><div class="dialog-footer">${f.step===2?`<button class="text-button" type="button" data-action="finder-back">${t('back')}</button>`:''}<button class="button primary" type="submit">${t(f.step===1?'next':'showMatches')}${icon('arrow')}</button></div></form>`,'finder');
}
function captureFinder(){
 const form=$('#finder-form');if(!form)return true;
 const data=new FormData(form),f=state.finder;
 if(f.step===1){f.name=String(data.get('name')||'').trim();f.who=data.get('who');f.interests=data.getAll('interest');return f.interests.length>0;}
 for(const [key,value] of data.entries()){
  if(key==='age'){if(value!==''&&(!Number.isInteger(Number(value))||Number(value)<0||Number(value)>120)){toast(t('invalidAge'));return false;}f.facts.age=value===''?null:Number(value);}
  else if(key==='gender')f.facts[key]=value||null;
  else f.facts[key]=value===''?null:value==='true';
 }
 return true;
}
function readingText(text,language){
 const lines=text.split(/\n+/).map(line=>line.trim()).filter(Boolean);
 return lines.length>1&&lines.every(line=>/^\d+\s*[.)]/.test(line))?
  `<ul class="source-excerpt" lang="${language}" dir="auto">${lines.map(line=>`<li>${esc(line.replace(/^\d+\s*[.)]\s*/,''))}</li>`).join('')}</ul>`:
  `<p class="source-excerpt" lang="${language}" dir="auto">${esc(text)}</p>`;
}
function amountTable(detail){
 const table=historyTable(detail);if(!table)return readingText(detail.text,detail.language);
 return `<div class="history-table-wrap" role="region" aria-label="${esc(t('amountHistory'))}" tabindex="0"><table class="history-table" lang="${detail.language}" dir="auto"><caption class="sr-only">${esc(detail.label||t('amountHistory'))}</caption><thead><tr>${table.headers.map((heading,index)=>`<th scope="col">${esc(heading||t('tableColumn')+' '+(index+1))}</th>`).join('')}</tr></thead><tbody>${table.rows.map(row=>`<tr>${row.map(cell=>`<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function readingDetails(items){return items.map(detail=>`${items.length>1?`<h4>${esc(detail.label)}</h4>`:''}${detail.kind==='amount'?amountTable(detail):readingText(detail.text,detail.language)}${detail.language!==state.lang?`<p class="translation-notice">${t('originalLanguageNotice')}</p>`:''}`).join('');}
function readingArticle(reading,amounts,description=false){
 const groups=[{heading:'',blocks:[]}];
 for(const block of reading.blocks){
  if(block.kind==='heading')groups.push({heading:block.text,blocks:[]});
  else groups.at(-1).blocks.push(block);
 }
 return groups.map((group,index)=>{
  if(!group.heading&&!group.blocks.length&&!amounts.length)return '';
  const body=group.blocks.map((block,i)=>block.kind==='li'?`${group.blocks[i-1]?.kind!=='li'?'<ul>':''}<li class="source-body-block">${esc(block.text)}</li>${group.blocks[i+1]?.kind!=='li'?'</ul>':''}`:`<p class="source-body-block">${esc(block.text)}</p>`).join('');
  return `<section class="${group.heading?'source-section':'benefit-section'}" lang="${reading.language}" dir="auto"><h3${group.heading?' class="source-body-block"':''}>${esc(group.heading||t(description?'description':'benefit'))}</h3>${body}${index===0&&amounts.length?`<details class="amount-history"><summary>${t('amountHistory')}</summary>${readingDetails(amounts)}</details>`:''}</section>`;
 }).join('')+(reading.blocks.length&&reading.language!==state.lang?`<p class="translation-notice">${t('originalLanguageNotice')}</p>`:'');
}
function showDetail(id,notes=false){
 const s=findScheme(id);state.noteOpen=notes;
 if(!s){
  if(!state.saved.has(id))return;state.detail=id;
  openDialog(`${dialogHeader(t('archivedScheme'))}<div class="dialog-body"><div class="detail-badges">${schemeActions({id},true)}</div>${notePanel(id)}<p>${t('archivedSchemeNote')}</p></div>`,'detail');return;
 }
 state.detail=id;
 const match=profile()?matchScheme(s,profile().facts):null,known=match?.checks||[];
 const reading=schemeReading(s,state.lang),articleOnly=s.sourceId!=='pension';
 const detailItems=detailsForLanguage((s.collectedDetails||[]).filter(d=>d.text?.trim()||(d.kind==='amount'&&historyTable(d))),state.lang);
 // Article headings and their content already appear once, in source order.
 // Only separately collected controls (such as pension FAQs) need UI headings.
 const criteria=articleOnly?'':criteriaContent(s,state.lang).trim(),criteriaDetails=articleOnly?[]:detailItems.filter(d=>d.kind==='criteria');
 const hasCriteria=!!criteria||criteriaDetails.length>0;
 const documents=articleOnly?[]:detailItems.filter(d=>d.kind==='documents'),amounts=detailItems.filter(d=>d.kind==='amount');
 const documentItems=articleOnly?[]:s.documents.map(localized).filter(text=>text.trim());
 const criteriaLanguage=s.criteriaText?.[state.lang]?state.lang:s.criteriaText?.en?'en':'ml';
 const application=requiresApplication(s),specificSteps=(s.steps||[]).map(localized).filter(text=>text.trim());
 const steps=specificSteps.length?specificSteps:['guidanceOne','guidanceTwo','guidanceThree','guidanceFour'].map(t);
 openDialog(`${dialogHeader(localized(s.title),department(s.department))}<div class="dialog-body scheme-detail">
  <div class="detail-badges">${match?`<span class="status ${match.status}">${t(match.status)}</span>`:''}${scopeTag(s)}${schemeActions(s,true)}</div>
  ${notePanel(id)}
  ${s.verification!=='source_confirmed'?`<div class="results-notice">${icon('info')}<p>${t(freshness(s))}</p></div>`:''}
  ${s.collectionNote?'<p class="notice-text">'+esc(localized(s.collectionNote))+'</p>':''}
  ${readingArticle(reading,amounts,articleOnly)}
  ${(s.additionalSources||[]).map(additional=>'<div class="additional-source"><h2>'+esc(localized(additional.title))+'</h2><p><a href="'+esc(additional.sourceUrl)+'" target="_blank" rel="noopener noreferrer">'+esc(additional.sourceUrl)+'</a></p>'+(additional.collectionNote?'<p class="notice-text">'+esc(localized(additional.collectionNote))+'</p>':'')+readingArticle(schemeReading(additional,state.lang),[],true)+'</div>').join('')}
  ${hasCriteria||known.length?`<section class="${hasCriteria?'criteria-section':'personal-match-section'}">${hasCriteria?`<h3>${t('eligibility')}</h3>${criteria?readingText(criteria,criteriaLanguage):readingDetails(criteriaDetails)}`:''}
   ${criteria&&criteriaLanguage!==state.lang?`<p class="translation-notice">${t('originalLanguageNotice')}</p>`:''}
   ${match?`<div class="personal-match"><${hasCriteria?'h4':'h3'}>${t('yourMatch')}</${hasCriteria?'h4':'h3'}>${known.length?`<ul class="rule-list">${known.map(c=>`<li class="rule-${c.state}">${icon(c.state==='pass'?'check':c.state==='fail'?'close':'info')}<span>${esc(localized(c.label))}<small>${t(c.state==='unknown'?'needs_verification':c.state==='fail'?'not_matched':'yes')}</small></span></li>`).join('')}</ul>`:''}${match.missing.length?`<p><strong>${t('missing')}:</strong> ${match.missing.map(f=>esc(t('fieldNames')[f]||f)).join(', ')}</p>`:''}${!s.rulesComplete?`<p class="notice-text">${t('matchingLimit')}</p>`:''}</div>`:''}
  </section>`:''}
  ${documents.length||documentItems.length?`<section class="documents-section"><h3>${t('documents')}</h3>${documents.length?readingDetails(documents):`<ul>${documentItems.map(text=>`<li>${esc(text)}</li>`).join('')}</ul>`}</section>`:''}
  ${application?`<section class="application-section"><h3>${t('application')}</h3>${!specificSteps.length?`<p class="muted">${t('guidanceLabel')}</p>`:''}<ol class="application-steps">${steps.map(step=>`<li>${esc(step)}</li>`).join('')}</ol>${s.deadline?`<p class="deadline-notice">${icon('clock')}${t('deadline')}: ${date(s.deadline)}</p>`:''}</section>`:''}
  <div class="detail-links"><a class="button primary" href="${esc(schemeURL(s,'applicationUrl',state.lang))}" target="_blank" rel="noopener noreferrer">${t('openOfficial')}${icon('external')}</a><a class="button primary" href="${esc(schemeURL(s,'criteriaUrl',state.lang))}" target="_blank" rel="noopener noreferrer">${t('readCriteria')}${icon('external')}</a></div>
 </div>`,'detail');
}
async function saveScheme(id,note,remove=false){
 if(!state.me?.member){closeDialog(true);toast(t('signInToSave'));nav('saved');return;}
 if(state.busy)return;state.busy=true;
 const current=state.saved.get(id);
 try{
  const result=await api('/api/saved/'+id,{method:remove?'DELETE':'PUT',body:JSON.stringify({version:current?.version||0,...(remove?{}:{note:note??current?.note??''})})});
  if(remove)state.saved.delete(id);else state.saved.set(id,{...current,...result.item});
  toast(t(remove?'removedToast':note!==undefined?'noteSaved':'savedToast'));
  render();
  if(state.detail===id){if(note!==undefined||remove)showDetail(id,state.noteOpen);else {const buttons=$$('#dialog .bookmark-button');buttons.forEach(b=>{b.classList.toggle('is-saved',!remove);b.setAttribute('aria-pressed',String(!remove));b.setAttribute('aria-label',t(remove?'save':'removeSave'));});}}
 }catch(e){if(e.status===401){state.me.member=null;state.saved.clear();closeDialog(true);render();}toast(t(e.status===409?'conflict':'genericError'));}finally{state.busy=false;const form=$('#note-form');if(form){form.querySelector('textarea').readOnly=false;const button=form.querySelector('[type=submit]');button.disabled=false;button.textContent=t('saveNote');}}
}
const $$=selector=>Array.from(document.querySelectorAll(selector));
document.addEventListener('keydown',event=>{
 const menu=$('.account-menu[open]');
 if(event.key==='Escape'&&menu){menu.open=false;menu.querySelector('summary').focus();}
});
document.addEventListener('focusin',event=>{
 const menu=$('.account-menu[open]');if(menu&&!menu.contains(event.target))menu.open=false;
});
document.addEventListener('click',async event=>{
 const menu=$('.account-menu[open]');if(menu&&!menu.contains(event.target))menu.open=false;
 const button=event.target.closest('[data-action]');if(!button)return;
 const a=button.dataset.action;
 if(a==='nav'){event.preventDefault();nav(button.dataset.view);}
 else if(a==='theme')window.nedaamTheme.set(button.dataset.theme);
 else if(a==='language'){
  const menuOpen=!!$('.account-menu[open]');
  const input=$('#private-note'),draft=input?{value:input.value,start:input.selectionStart,end:input.selectionEnd}:null;
  if(state.finder)captureFinder();
  state.lang=state.lang==='en'?'ml':'en';try{localStorage.setItem('nedaam-language',state.lang);}catch{}render();
  if(menuOpen){$('.account-menu').open=true;$('.account-menu [data-action="language"]').focus();}
  if(state.detail){showDetail(state.detail,state.noteOpen);const input=$('#private-note');if(input&&draft){input.value=draft.value;input.focus();input.setSelectionRange(draft.start,draft.end);}}
  else if(state.finder)renderFinder();
 }
 else if(a==='finder')startFinder();
 else if(a==='category'){state.category=button.dataset.category;state.query='';nav('discover');}
 else if(a==='filter'){state.category=button.dataset.category;render();}
 else if(a==='person'){state.active=Number(button.dataset.index);render();}
 else if(a==='add-person')startFinder(false,true);
 else if(a==='edit-person')startFinder(true);
 else if(a==='reset'){if(confirm(t('clearConfirm'))){state.profiles=[];state.active=0;nav('home');}}
 else if(a==='detail'){if(discardNote())showDetail(button.dataset.id);}
 else if(a==='note')toggleNote(button.dataset.id);
 else if(a==='close-dialog')closeDialog();
 else if(a==='finder-back'){captureFinder();state.finder.step=1;renderFinder();}
 else if(a==='bookmark'){
  if(state.detail===button.dataset.id&&state.saved.has(button.dataset.id)&&!discardNote())return;
  if(state.saved.get(button.dataset.id)?.note && !confirm(t('removeNoteConfirm')))return;
  await saveScheme(button.dataset.id,undefined,state.saved.has(button.dataset.id));
 }
 else if(a==='logout'){try{await api(state.me.logoutURL,{method:'POST',headers:{Accept:'application/json'}});state.saved.clear();state.me.member=null;state.profiles=[];location.reload();}catch{toast(t('genericError'));}}
 else if(a==='retry')await loadCatalogue();
 else if(a==='retry-account')await loadAccount();
 else if(a==='retry-saved')await loadSaved();
});
document.addEventListener('input',event=>{
 if(event.target.id==='search-input')updateSearch();
});
// Also handle the native search-field clear control in browsers that emit `search`.
document.addEventListener('search',event=>{
 if(event.target.id==='search-input')updateSearch();
},true);
document.addEventListener('change',event=>{
 if(event.target.id==='scope-filter'){state.scope=event.target.value;render();}
 if(event.target.id==='department-filter'){state.department=event.target.value;render();}
 if(event.target.name==='interest')event.target.closest('label').classList.toggle('chosen',event.target.checked);
});
document.addEventListener('submit',async event=>{
 if(event.target.id==='note-form'){
  event.preventDefault();if(state.busy)return;
  const button=event.target.querySelector('[type=submit]');button.disabled=true;button.textContent=t('saving');$('#private-note').readOnly=true;
  await saveScheme(state.detail,$('#private-note').value);
  button.disabled=false;button.textContent=t('saveNote');
 }
 if(event.target.id==='search-form'){event.preventDefault();updateSearch();}
 if(event.target.id==='finder-form'){
  event.preventDefault();if(!captureFinder()){if($('#finder-error'))$('#finder-error').textContent=t('selectInterest');return;}
  if(state.finder.step===1){state.finder.step=2;renderFinder();return;}
  const f=state.finder;const p={name:f.name||t(f.who==='family'?'family':'myself'),interests:f.interests,facts:f.facts};
  if(f.editing!==null){state.profiles[f.editing]=p;state.active=f.editing;}else{state.profiles.push(p);state.active=state.profiles.length-1;}
  closeDialog(true);nav('results');
 }
});
window.addEventListener('beforeunload',event=>{const input=$('#private-note');if(input&&input.value!==input.dataset.saved){event.preventDefault();event.returnValue='';}});
$('#dialog').addEventListener('cancel',e=>{e.preventDefault();closeDialog();});
// Backdrop events target the dialog itself. Its padding and scrollbars do too,
// so check bounds and require a press that started outside (not a text drag).
const outsideDialog=event=>{
 const dialog=$('#dialog'),box=dialog.getBoundingClientRect();
 return event.target===dialog&&(event.clientX<box.left||event.clientX>=box.right||event.clientY<box.top||event.clientY>=box.bottom);
};
let outsideDialogPress=false;
$('#dialog').addEventListener('pointerdown',event=>{outsideDialogPress=event.isPrimary&&event.button===0&&outsideDialog(event);});
$('#dialog').addEventListener('pointercancel',()=>{outsideDialogPress=false;});
$('#dialog').addEventListener('click',event=>{
 const dismiss=outsideDialogPress&&outsideDialog(event);outsideDialogPress=false;
 if(dismiss&&state.dialogKind==='detail'){
  event.preventDefault();event.stopPropagation();closeDialog();
 }
});
window.addEventListener('hashchange',()=>{const v=location.hash.slice(1)||'home';if(['how','privacy'].includes(v)){nav('home');return;}if(['home','discover','saved','results','sources'].includes(v)&&v!==state.view){state.view=v;render();}});
async function loadCatalogue(){
 if(state.catalogueRequest)return;
 state.catalogueRequest=true;state.error=false;refreshLoadedContent('catalogue');
 try{state.catalogue=await api('/api/catalogue',{signal:AbortSignal.timeout(90000)});}
 catch{state.error=true;}
 finally{state.catalogueRequest=false;refreshLoadedContent('catalogue');}
}
async function loadSaved(){
 if(state.savedRequest||!state.me?.member)return;
 state.savedRequest=true;state.savedLoading=true;state.savedError=false;refreshLoadedContent('saved');
 try{const {items}=await api('/api/saved',{signal:AbortSignal.timeout(15000)});state.saved=new Map(items.map(i=>[i.schemeId,i]));}
 catch(e){state.savedError=true;if(e.status===401){state.me.member=null;state.saved.clear();state.savedError=false;}}
 finally{state.savedRequest=false;state.savedLoading=false;refreshLoadedContent('account');}
}
async function loadAccount(){
 if(state.accountRequest)return;
 state.accountRequest=true;state.accountLoading=true;state.accountError=false;refreshLoadedContent('account');
 try{state.me=await api('/api/me',{signal:AbortSignal.timeout(15000)});state.savedLoading=!!state.me.member;}
 catch{state.accountError=true;}
 finally{state.accountRequest=false;state.accountLoading=false;refreshLoadedContent('account');}
 if(state.me?.member&&!state.accountError)await loadSaved();
}
const initial=location.hash.slice(1);if(['discover','saved','sources'].includes(initial))state.view=initial;
if(['how','privacy'].includes(initial))history.replaceState(null,'',location.pathname+location.search);
render();
// Public content and private account data have independent loading/error states.
void loadCatalogue();
void loadAccount();
