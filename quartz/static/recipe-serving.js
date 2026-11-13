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
  const main=parsed(text);
  if(main){
   const rest=text.slice(main.m[0].length),pair=/^\s*\(([^)]+)\)/.exec(rest),eq=pair&&parsed(pair[1]);
   if(eq&&eq.m[0].length===pair[1].length){
    const inner=pair[1].replace(new RegExp(atom,'g'),n=>format(value(n)*factor));
    const replacement=pair[0].replace(pair[1],inner);
    result=result.replace(pair[0],replacement);
   }
  }
  return result;
 }

 // US customary source measures. Explicit UK/imperial source text is left alone.
 const units={g:['mass',1],gram:['mass',1],grams:['mass',1],kg:['mass',1000],kilogram:['mass',1000],kilograms:['mass',1000],mg:['mass',.001],oz:['mass',28.349523125],ounce:['mass',28.349523125],ounces:['mass',28.349523125],lb:['mass',453.59237],lbs:['mass',453.59237],pound:['mass',453.59237],pounds:['mass',453.59237],ml:['volume',1],milliliter:['volume',1],milliliters:['volume',1],millilitre:['volume',1],millilitres:['volume',1],l:['volume',1000],liter:['volume',1000],liters:['volume',1000],litre:['volume',1000],litres:['volume',1000],cup:['volume',236.5882365],cups:['volume',236.5882365],tbsp:['volume',14.78676478125],tablespoon:['volume',14.78676478125],tablespoons:['volume',14.78676478125],tsp:['volume',4.92892159375],teaspoon:['volume',4.92892159375],teaspoons:['volume',4.92892159375],'fl oz':['volume',29.5735295625],'fluid ounce':['volume',29.5735295625],'fluid ounces':['volume',29.5735295625],pint:['volume',473.176473],pints:['volume',473.176473],quart:['volume',946.352946],quarts:['volume',946.352946]};
 const unitPattern=Object.keys(units).sort((a,b)=>b.length-a.length).join('|');
 const measure=new RegExp('^(\\s*)('+atom+')(?:\\s*[-–]\\s*('+atom+'))?\\s*('+unitPattern+')(?![a-zA-Z])','i');
 function parsed(text){const m=measure.exec(text);if(!m)return null;const nums=[value(m[2])];if(m[3])nums.push(value(m[3]));if(nums.some(n=>!Number.isFinite(n)))return null;return {m,nums,unit:m[4].toLowerCase(),kind:units[m[4].toLowerCase()][0]};}
 function convert(text,factor=1,system='original',preference='original'){
  if(!Number.isFinite(factor)||factor<=0||factor>100)return text;
  if(system==='original'&&preference==='original')return factor===1?text:scale(text,factor);
  if(/\b(?:UK|imperial|Australian|metric cup)\b/i.test(text))return factor===1?text:scale(text,factor);
  const main=parsed(text);if(!main)return factor===1?text:scale(text,factor);
  let chosen=main,rest=text.slice(main.m[0].length);
  const pair=/^\s*\(([^)]+)\)/.exec(rest),equivalent=pair&&parsed(pair[1]);
  const usable=equivalent&&equivalent.m[0].length===pair[1].length;
  if(preference!=='original'&&main.kind!==preference){
   if(!usable||equivalent.kind!==preference)return factor===1?text:scale(text,factor);
   chosen=equivalent;rest=rest.slice(pair[0].length);
  }else if(usable&&equivalent.kind===main.kind&&system!=='original'){
   // Prefer the recipe's own equivalent when it is already in the requested system.
   const metric=/^(?:g|kg|mg|grams?|kilograms?|ml|l|millilit(?:er|re)s?|lit(?:er|re)s?)$/i;
   if((system==='metric')===metric.test(equivalent.unit)){chosen=equivalent;rest=rest.slice(pair[0].length);}
  }
  let unit=chosen.unit,divisor=units[unit][1];
  const amounts=chosen.nums.map(n=>n*units[unit][1]*factor),max=Math.max(...amounts);
  if(system==='metric'){unit=chosen.kind==='mass'?(max>=1000?'kg':'g'):(max>=1000?'l':'ml');divisor=units[unit][1];}
  if(system==='us'){unit=chosen.kind==='mass'?(max>=453.59237?'lb':'oz'):(max>=236.5882365?'cup':max>=14.78676478125?'tbsp':'tsp');divisor=units[unit][1];}
  if(system==='imperial'){unit=chosen.kind==='mass'?(max>=453.59237?'lb':'oz'):(max>=568.26125?'UK pint':'UK fl oz');divisor=chosen.kind==='mass'?units[unit][1]:(unit==='UK pint'?568.26125:28.4130625);}
  // Retained parenthesized equivalents must scale too, without changing package sizes.
  if(usable&&rest.startsWith(pair[0])&&factor!==1){
   const eq=equivalent.nums.map(n=>format(n*factor)).join('–')+' '+equivalent.unit;
   rest=' ('+eq+')'+rest.slice(pair[0].length);
  }
  return main.m[1]+amounts.map(n=>format(n/divisor)).join('–')+' '+unit+rest;
 }
 function temperature(text,system){
  if(system==='original')return text;
  return text.replace(/(-?\d+(?:\.\d+)?)(?:\s*([-–]|to)\s*(-?\d+(?:\.\d+)?))?\s*°\s*([CF])\b/g,(all,n,separator,last,u)=>{
   const target=system==='metric'?'C':'F';if(u===target)return all;
   const change=v=>format(u==='F'?(Number(v)-32)*5/9:Number(v)*9/5+32);
   return change(n)+(last!==undefined?'–'+change(last):'')+' °'+target;
  });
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
  const selection=(label,options,selected)=>{const wrapper=document.createElement('label'),select=document.createElement('select');for(const [value,text] of options){const option=document.createElement('option');option.value=value;option.textContent=text;select.append(option);}select.value=selected;select.setAttribute('aria-label',label);wrapper.append(label+' ',select);return [wrapper,select];};
  const [unitLabel,unitSelect]=selection('Units',[['original','Original'],['metric','Metric'],['us','US customary'],['imperial','UK imperial']],state?.system||'original');
  const [measureLabel,measureSelect]=selection('Measure by',[['original','As written'],['mass','Weight (supplied equivalents)'],['volume','Volume (supplied equivalents)']],state?.preference||'original');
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
   const ingredientNodes=new Set();
   for(const element of targets()){
    const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);let node;
    while((node=walker.nextNode())){
     if(!node.textContent.trim())continue;
     if(!originals.has(node))originals.set(node,node.textContent);
     ingredientNodes.add(node);
     const original=originals.get(node);node.textContent=temperature(convert(original,valid?factor:1,unitSelect.value,measureSelect.value),unitSelect.value);
     break;
    }
   }
   const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let tempNode;
   while((tempNode=walker.nextNode())){
    if(ingredientNodes.has(tempNode)||tempNode.parentElement?.closest('.recipe-serving-controls,pre,code,script,style'))continue;
    if(!originals.has(tempNode))originals.set(tempNode,tempNode.textContent);
    const original=originals.get(tempNode);if(/°\s*[CF]\b/.test(original))tempNode.textContent=temperature(original,unitSelect.value);
   }
   if(state){state.base=base.value;state.target=target.value;state.system=unitSelect.value;state.preference=measureSelect.value;}
   notice.textContent=valid?'Showing '+format(factor)+'× ingredient quantities. Source cups/spoons are interpreted as US customary. Weight/volume switches require a supplied equivalent; unsupported amounts and package sizes stay as written. Temperatures convert only when marked °C or °F; cooking times do not scale.':'Serving count unavailable or invalid: quantities are not scaled. Unit conversion still applies. Source cups/spoons are US customary; weight/volume conversion needs a supplied equivalent.';
  }
  base.oninput=target.oninput=update;unitSelect.onchange=measureSelect.onchange=update;
  reset.onclick=()=>{base.value=originalYield>0?String(originalYield):'';target.value=base.value;unitSelect.value='original';measureSelect.value='original';update();};
  box.append(baseLabel,document.createTextNode(' '),targetLabel,document.createTextNode(' '),unitLabel,measureLabel,reset,notice);
  box.recipeScaleRefresh=update;
  heading.before(box);update();
 }
 const api={scale,convert,temperature,yieldValue,mount};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else global.RecipeServingScale=api;
})(typeof globalThis!=='undefined'?globalThis:this);

if(!globalThis.recipeScalingInstalled){
 globalThis.recipeScalingInstalled=true;
 const mount=()=>{const root=document.querySelector('article');const meta=document.querySelector('meta[name="recipe-yield"]');if(root&&meta)RecipeServingScale.mount(root,meta.content);};
 document.addEventListener('nav',mount);document.addEventListener('render',mount);mount();
}
