/* Shared display-only ingredient scaling for Quartz and Obsidian. */
(function(global){
 'use strict';
 const fractions={'¼':.25,'½':.5,'¾':.75,'⅓':1/3,'⅔':2/3,'⅛':.125,'⅜':.375,'⅝':.625,'⅞':.875};
 const atom='(?:\\d+\\s+[¼½¾⅓⅔⅛⅜⅝⅞]|\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:\\.\\d+)?[¼½¾⅓⅔⅛⅜⅝⅞]?|[¼½¾⅓⅔⅛⅜⅝⅞])';
 const leading=new RegExp('^(\\s*)('+atom+')(?:(\\s*[-–]\\s*)('+atom+'))?(?=\\s|$|(?:g|kg|mg|ml|mL|L|oz|lbs?|cups?|tsp|tbsp)\\b)');
 function value(s){
  s=s.trim();const last=s.slice(-1);
  if(fractions[last])return Number(s.slice(0,-1)||0)+fractions[last];
  if(s.includes('/')){const parts=s.split(/\s+/),f=parts.pop().split('/').map(Number);return f[1]>0?Number(parts[0]||0)+f[0]/f[1]:NaN;}
  return Number(s);
 }
 function format(n){const rounded=Math.round(n*1000)/1000;return String(n!==0&&rounded===0?Number(n.toPrecision(3)):rounded);}
 function scale(text,factor){
  if(!Number.isFinite(factor)||factor<=0||factor>100)return text;
  const m=leading.exec(text);if(!m)return text;
  const first=value(m[2]),last=m[4]?value(m[4]):null;
  if(!Number.isFinite(first)||(last!==null&&!Number.isFinite(last)))return text;
  let result=m[1]+format(first*factor)+(last!==null?m[3]+format(last*factor):'')+text.slice(m[0].length);
  // Only explicit parenthesized weight/volume equivalents, never package sizes.
  result=result.replace(/^(\s*[\d.]+(?:[-–][\d.]+)?\s+(?:cups?|tbsp|tsp|tablespoons?|teaspoons?|pounds?|ounces?|lb|oz|g|kg|mg|ml|l)\s*)\((\d+(?:\.\d+)?)(\s*)(g|kg|mg|ml|l|oz|lb)\)/i,(_,prefix,n,space,unit)=>prefix+'('+format(Number(n)*factor)+space+unit+')');
  return result;
 }
 function yieldValue(raw){const m=/^(?:serves?\s+)?(\d+(?:\.\d+)?)\s*(?:servings?|people|portions?)?$/i.exec(String(raw||'').trim());return m?Number(m[1]):null;}
 const rootOriginals=new WeakMap();
 function mount(root,rawYield,state){
  const heading=Array.from(root.querySelectorAll('h2')).find(h=>h.textContent.trim()==='Ingredients');
  if(!heading)return;
  const existing=root.querySelector('.recipe-serving-controls');
  if(existing){existing.recipeScaleRefresh?.();return;}
  const box=document.createElement('div');box.className='recipe-serving-controls';
  const baseLabel=document.createElement('label'),targetLabel=document.createElement('label');
  const base=document.createElement('input'),target=document.createElement('input');
  for(const input of [base,target]){input.type='number';input.min='0.1';input.max='1000';input.step='any';input.style.width='5em';}
  const originalYield=yieldValue(rawYield);
  base.value=state?.base??(originalYield>0?String(originalYield):'');target.value=state?.target??base.value;
  baseLabel.append('Original servings ',base);targetLabel.append('Make servings ',target);
  const reset=document.createElement('button');reset.type='button';reset.textContent='Reset';
  const notice=document.createElement('p');notice.setAttribute('role','status');
  let originals=rootOriginals.get(root);if(!originals){originals=new WeakMap();rootOriginals.set(root,originals);}
  const targets=()=>{
   const elements=Array.from(root.querySelectorAll('table.recipe-grid .rg-ing'));
   const headings=Array.from(root.querySelectorAll('h1,h2'));
   const following=headings.find(h=>h!==heading&&(heading.compareDocumentPosition(h)&Node.DOCUMENT_POSITION_FOLLOWING));
   for(const li of root.querySelectorAll('li')){
    if(li.querySelector('ul,ol')||li.closest('pre'))continue;
    if(!(heading.compareDocumentPosition(li)&Node.DOCUMENT_POSITION_FOLLOWING))continue;
    if(following&&!(li.compareDocumentPosition(following)&Node.DOCUMENT_POSITION_FOLLOWING))continue;
    elements.push(li);
   }
   return elements;
  };
  function update(){
   const b=Number(base.value),t=Number(target.value),factor=t/b;
   const valid=b>0&&b<=1000&&t>0&&t<=1000&&Number.isFinite(factor)&&factor<=100;
   for(const element of targets()){
    const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);let node;
    while((node=walker.nextNode())){
     if(!node.textContent.trim())continue;
     if(!originals.has(node))originals.set(node,node.textContent);
     const original=originals.get(node);node.textContent=valid&&factor!==1?scale(original,factor):original;
     break;
    }
   }
   if(state){state.base=base.value;state.target=target.value;}
   notice.textContent=valid?'Showing '+format(factor)+'× ingredient quantities. Cooking times and instructions stay at the original recipe. Check package sizes and quantities written in words.':'Enter the original and desired serving counts. Original quantities are shown.';
  }
  base.oninput=target.oninput=update;
  reset.onclick=()=>{base.value=originalYield>0?String(originalYield):'';target.value=base.value;update();};
  box.append(baseLabel,document.createTextNode(' '),targetLabel,document.createTextNode(' '),reset,notice);
  box.recipeScaleRefresh=update;
  heading.before(box);update();
 }
 const api={scale,yieldValue,mount};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else global.RecipeServingScale=api;
})(typeof globalThis!=='undefined'?globalThis:this);

if(!globalThis.recipeScalingInstalled){
 globalThis.recipeScalingInstalled=true;
 const mount=()=>{const root=document.querySelector('article');const meta=document.querySelector('meta[name="recipe-yield"]');if(root&&meta)RecipeServingScale.mount(root,meta.content);};
 document.addEventListener('nav',mount);document.addEventListener('render',mount);mount();
}
