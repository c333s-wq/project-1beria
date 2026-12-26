const tabs = [...document.querySelectorAll('[role=tab]')];
const games = [...document.querySelectorAll('.game')];
const panels = tabs.map(tab => document.querySelector(tab.hash));

function showTab() {
  const accountPage = document.getElementById('perfil');
  const inAccount = location.hash === '#perfil' && !!accountPage.dataset.player;
  accountPage.hidden = !inAccount;
  document.getElementById('account').setAttribute('aria-pressed', String(inAccount));
  const active = tabs.find(tab=>tab.hash===location.hash) || tabs[0];
  tabs.forEach((tab,i)=>{
    const selected = !inAccount && tab===active;
    tab.setAttribute('aria-selected',selected);
    tab.tabIndex=tab===active||(!tab.parentNode.contains(active)&&tab===tab.parentNode.firstElementChild)?0:-1;
    panels[i].hidden=!selected;
  });
  games.forEach(game=>{
    const frame=game.querySelector('iframe');
    if(game.hidden){
      if(frame.hasAttribute('src'))frame.removeAttribute('src');
    }else if(!frame.hasAttribute('src'))frame.src=frame.dataset.src;
  });
  window.scrollTo(0,0);window.dispatchEvent(new Event('iberia-tab'));
}

tabs.forEach((tab,i)=>{
  tab.id='tab-'+panels[i].id;
  tab.setAttribute('aria-controls',panels[i].id);
  panels[i].setAttribute('role','tabpanel');
  panels[i].setAttribute('aria-labelledby',tab.id);
  panels[i].tabIndex=0;
  tab.onkeydown=e=>{
    const group=[...tab.parentNode.children],i=group.indexOf(tab),n=group.length;
    const next={ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1,' ':i}[e.key];
    if(next===undefined)return;
    e.preventDefault();
    group[next].focus();
    group[next].click();
  };
});
document.querySelectorAll('a[href^="#"]').forEach(link=>{
  link.onclick=e=>{
    if(e.ctrlKey||e.shiftKey||e.altKey||e.metaKey)return;
    e.preventDefault();
    if(link.hash!==location.hash)history.pushState(null,'',link.hash);
    showTab();
    if(!tabs.includes(link))tabs.find(t=>t.hash===link.hash).focus({preventScroll:true});
  };
});
games.forEach(game=>{
const frame=game.querySelector('iframe');
const full=game.querySelector('.full');
if(!document.fullscreenEnabled)full.hidden=true;
full.onclick=async()=>{
  try{await frame.requestFullscreen();frame.focus()}
  catch{window.open(frame.dataset.src,'_blank','noopener')}
};
});
const language=document.querySelector('#language');
const translations=[...document.querySelectorAll('[data-es]')].map(node=>[node,node.textContent]);
function translate(lang){
  const spanish=lang==='es';
  document.documentElement.lang=lang;
  language.value=lang;
  language.setAttribute('aria-label',spanish?'Idioma':'Language');
  document.querySelector('[role=tablist]').setAttribute('aria-label',spanish?'Menú principal':'Main menu');
  document.title='Project 1beria — '+(spanish?'Vuelve a jugar a Combat Online':'Play Combat Online again');
  for(const [node,en] of translations)node.textContent=spanish?node.dataset.es:en;
}
let initial='en';
try{if(localStorage.getItem('language')==='es')initial='es'}catch{}
translate(initial);
language.onchange=()=>{
  translate(language.value);
  try{localStorage.setItem('language',language.value)}catch{}
};
const viewer=document.querySelector('dialog[aria-labelledby=caption]');
document.querySelectorAll('.gallery button').forEach(button=>{
  button.onclick=()=>{
    const image=viewer.querySelector('img');
    image.src=button.querySelector('img').src;
    image.alt=button.innerText.replaceAll('\n',' · ');
    viewer.querySelector('strong').textContent=image.alt;
    viewer.showModal();
  };
});
viewer.querySelector('button').onclick=()=>viewer.close();
viewer.onclick=e=>{if(e.target===viewer)viewer.close()};
history.scrollRestoration='manual';
addEventListener('popstate',showTab);
addEventListener('hashchange',showTab);
showTab();
