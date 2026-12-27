'use strict';
const $=id=>document.getElementById(id), pad=n=>String(n).padStart(2,'0');
const key=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const date=s=>new Date(s+'T12:00:00');
function shift(s,n){const d=date(s);d.setDate(d.getDate()+n);return key(d)}
const index=s=>(date(s).getDay()+1)%7, start=s=>shift(s,-index(s));
const days=s=>Array.from({length:7},(_,i)=>shift(start(s),i));
const persian=options=>new Intl.DateTimeFormat('fa-IR-u-ca-persian',options);
const full=persian({weekday:'long',year:'numeric',month:'long',day:'numeric'});
const month=persian({year:'numeric',month:'long'});
const label=s=>full.format(date(s)), monthName=s=>month.format(date(s));
const fa=n=>n.toLocaleString('fa-IR',{useGrouping:false});
const hm=t=>Math.floor(t/3600000)+':'+pad(Math.floor(t/60000)%60);
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const names={weekly:'مرور هفتگی',monthly:'مرور ماهانه',tasks:'کار',events:'رویداد یا یادداشت روز',blocks:'بازهٔ زمانی',habits:'عادت'};
const priority=['معمولی','مهم','فوری'];
const fresh=()=>({version:1,dark:false,motion:true,timer:{at:0,parts:[]},study:[],weekly:[],monthly:[],tasks:[],blocks:[],events:[],habits:[]});
const dayOK=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&key(date(s))===s&&s>='1900'&&s<'2200';
const timeOK=s=>typeof s==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join('|')===keys.slice().sort().join('|');
const bool=x=>typeof x==='boolean', str=x=>typeof x==='string'&&x.length<=4000;
function valid(x){
 const parts=a=>Array.isArray(a)&&a.every(p=>exact(p,['day','hour','ms'])&&dayOK(p.day)&&Number.isInteger(p.hour)&&p.hour>=0&&p.hour<24&&Number.isInteger(p.ms)&&p.ms>0&&p.ms<=86400000);
 return exact(x,Object.keys(fresh()))&&x.version===1&&bool(x.dark)&&bool(x.motion)&&
 exact(x.timer,['at','parts'])&&Number.isSafeInteger(x.timer.at)&&(x.timer.at===0||x.timer.at>=946684800000&&x.timer.at<=Date.now()+86400000)&&parts(x.timer.parts)&&parts(x.study)&&
 Object.keys(names).every(k=>Array.isArray(x[k])&&x[k].every(r=>
 exact(r,['day','title','note','done','checks','from','to','rank'])&&dayOK(r.day)&&str(r.title)&&r.title.trim()&&r.title.length<=120&&str(r.note)&&bool(r.done)&&Array.isArray(r.checks)&&r.checks.every(dayOK)&&new Set(r.checks).size===r.checks.length&&priority.includes(r.rank)&&
 (k==='blocks'?timeOK(r.from)&&timeOK(r.to)&&r.from<r.to:r.from===''&&r.to==='')));
}
let data=fresh(),day=key(new Date()),selected=day,signature='',last=Phone.read();
if(last){
 try{const parsed=JSON.parse(last);if(!valid(parsed))throw Error();data=parsed}
 catch{document.body.textContent='خواندن داده‌ها ممکن نشد. برای محافظت از داده‌ها ذخیره‌سازی متوقف شد.';throw Error('Invalid storage')}
}
function save(){
 const json=JSON.stringify(data);
 if(!Phone.write(json)){data=last?JSON.parse(last):fresh();alert('ذخیره نشد. فضای خالی دستگاه و محدودیت ۸ مگابایت را بررسی کنید.');render();return false}
 last=json;render();return true;
}
window.restore=raw=>{
 let incoming;
 try{incoming=JSON.parse(raw);if(!valid(incoming))throw Error()}
 catch{alert('فایل نامعتبر است. فقط نسخهٔ پشتیبان Planner 1 قابل بازیابی است.');return}
 if(confirm('تمام داده‌های فعلی جایگزین می‌شوند. ابتدا از آن‌ها خروجی بگیرید. ادامه می‌دهید؟')){
 data=incoming;if(save())alert('اطلاعات بازیابی شد.')
 }
};
$('export').onclick=()=>{if(save())Phone.pick(true)};
$('import').onclick=()=>Phone.pick(false);
$('theme').onclick=()=>{data.dark=!data.dark;save()};
$('motion').onclick=()=>{data.motion=!data.motion;save()};
const modal=$('modal'), form=$('form');
window.dismiss=()=>{if(!modal.open)return false;modal.close();return true};
const sections=[...document.querySelectorAll('section')];
$('menu').onclick=()=>{
 form.innerHTML=sections.map((s,i)=>'<p dir="ltr"><button type="button" data-go="'+i+'">'+s.querySelector('h2').firstChild.textContent+'</button></p>').join('');
 modal.showModal();
};
function edit(k,i){
 const r=data[k][i]||{day:selected,title:'',note:'',done:false,checks:[],from:'',to:'',rank:priority[0]};
 form.innerHTML=`<h2>${names[k]}</h2><p>${label(r.day)}</p>
 <label>عنوان<input name="title" dir="auto" maxlength="120" required value="${esc(r.title)}"></label>
 ${k==='blocks'?`<div class="flex" dir="ltr"><label>Start<input name="from" type="time" required value="${r.from}"></label><label>End<input name="to" type="time" required value="${r.to}"></label></div>`:''}
 ${k==='tasks'?'<label>اولویت<select name="rank">'+priority.map(p=>'<option '+(p===r.rank?'selected':'')+'>'+p+'</option>').join('')+'</select></label>':''}
 <label>${['weekly','monthly'].includes(k)?'ارزیابی عملکرد و یادداشت':'توضیحات'}<textarea dir="auto" name="note" rows="3" maxlength="4000">${esc(r.note)}</textarea></label>
 <div class="flex"><button class="primary">ذخیره</button><button type="button" data-close>انصراف</button>${i>=0?'<button class="danger" type="button" data-delete>حذف</button>':''}</div>`;
 form.onsubmit=e=>{
 e.preventDefault();
 const row={...r,...Object.fromEntries(new FormData(form))};
 if(!row.title.trim())return alert('عنوان وارد کنید.');
 if(k==='blocks'&&row.to<=row.from)return alert('پایان باید بعد از شروع باشد.');
 if(i>=0)data[k][i]=row;else data[k].push(row);
 if(save())modal.close();
 };
 const del=form.querySelector('[data-delete]');
 if(del)del.onclick=()=>{if(confirm('این مورد و تاریخچهٔ آن حذف شود؟')){data[k].splice(i,1);save();modal.close()}};
 modal.showModal();
}
function choose(s){
 if(!dayOK(s))return;
 selected=s;render();
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const {add,edit:kind,id,check,go,close,pick,jump}=b.dataset;
 if(add)edit(add,-1);
 if(kind)edit(kind,+id);
 if(close!==undefined)modal.close();
 if(go!==undefined){modal.close();sections[+go].scrollIntoView()}
 if(pick)choose(pick);
 if(jump){$('calendar').scrollIntoView()}
 if(check){
 const r=data[check][id];
 if(check==='tasks')r.done=!r.done;
 else if(r.checks.includes(selected))r.checks=r.checks.filter(s=>s!==selected);
 else r.checks.push(selected);
 save();
 }
});
function streak(h){
 const set=new Set(h.checks);let s=selected,n=0;
 if(s===day&&!set.has(s))s=shift(s,-1);
 while(set.has(s)){n++;s=shift(s,-1)}
 return n;
}
function list(k){
 const rows=data[k].map((r,i)=>({r,i})).filter(({r})=>!['tasks','blocks','events'].includes(k)||r.day===selected);
 if(k==='blocks')rows.sort((a,b)=>a.r.from.localeCompare(b.r.from));
 if(k==='tasks')rows.sort((a,b)=>priority.indexOf(b.r.rank)-priority.indexOf(a.r.rank));
 if(k==='monthly'||k==='weekly')rows.reverse();
 return rows.map(({r,i})=>{
 const checked=k==='tasks'?r.done:r.checks.includes(selected);
 const meta={weekly:'هفتهٔ '+label(start(r.day)),monthly:monthName(r.day),blocks:r.from+' – '+r.to,tasks:r.rank,habits:fa(streak(r))+' روز پیوسته',events:''}[k];
 return `<div class="row">${['tasks','habits'].includes(k)?`<button data-check="${k}" data-id="${i}" class="${checked?'active':''}">${checked?'✓':'○'}</button>`:''}<article><div class="dim" dir="auto">${meta}</div><b dir="auto" class="${checked?'done':''}">${esc(r.title)}</b><div dir="auto">${esc(r.note)}</div></article><button data-edit="${k}" data-id="${i}">✎</button></div>`
 }).join('');
}
const empty='<p dir="rtl">هنوز چیزی ثبت نشده است.</p>';
const weekLetters=['ش','ی','د','س','چ','پ','ج'];
function calendar(){
 let first=selected;
 while(monthName(shift(first,-1))===monthName(selected))first=shift(first,-1);
 let s=first,buttons='<span></span>'.repeat(index(first));
 for(let n=1;n<=31&&monthName(s)===monthName(selected);n++,s=shift(s,1)){
 buttons+=`<button data-pick="${s}" class="${s===day?'now':''} ${selected===s?'active':''} ${data.events.some(r=>r.day===s)?'mark':''}">${fa(n)}</button>`;
 }
 $('month').innerHTML=`<div class="date"><button data-pick="${shift(first,-1)}">قبلی</button><b>${monthName(selected)}</b><button data-pick="${s}">بعدی</button></div>
 <div class="grid">${weekLetters.map(x=>'<span>'+x+'</span>').join('')}${buttons}</div>
 <div class="date">${label(selected)}<button data-pick="${day}">امروز</button></div>`;
}
function split(begin,end){
 const parts=[];
 while(begin<end){
 const d=new Date(begin),next=new Date(begin);
 next.setMinutes(60,0,0);
 const stop=Math.min(end,Math.max(begin+1,next.getTime()));
 parts.push({day:key(d),hour:d.getHours(),ms:stop-begin});begin=stop;
 }
 return parts;
}
const sum=a=>a.reduce((n,r)=>n+r.ms,0);
function pause(){
 const t=data.timer;
 if(t.at){t.parts=t.parts.concat(split(t.at,Date.now()));t.at=0}
}
$('play').onclick=()=>{
 if(data.timer.at)pause();else data.timer.at=Date.now();
 save();
};
$('log').onclick=()=>{
 pause();
 if(!data.timer.parts.length)return alert('ابتدا تایمر را شروع کنید.');
 data.study=data.study.concat(data.timer.parts);data.timer.parts=[];save();
};
const track=p=>'<div class="track"><div style="width:'+p+'%"></div></div>';
const pct=(a,b)=>b?Math.round(a*100/b):0;
function stats(){
 const week=days(day),prev=days(shift(day,-7));
 const times=week.map(s=>sum(data.study.filter(p=>p.day===s)));
 const total=sum(data.study.filter(p=>week.includes(p.day)));
 const lastTotal=sum(data.study.filter(p=>prev.includes(p.day)));
 const tasks=data.tasks.filter(r=>week.includes(r.day)),done=tasks.filter(r=>r.done).length;
 const hits=w=>data.habits.reduce((n,h)=>n+h.checks.filter(d=>w.includes(d)).length,0);
 const completed=w=>data.tasks.filter(r=>w.includes(r.day)&&r.done).length;
 $('overview').innerHTML=`<div class="flex"><span><b>${hm(total)}</b>Study</span><span><b>${done}/${tasks.length}</b>Tasks</span><span><b>${hits(week)}</b>Habit checks</span></div>${track(pct(done,tasks.length))}<span>${pct(done,tasks.length)}% completed · ${times.filter(Boolean).length} study days</span>`;
 $('today').innerHTML='مطالعهٔ ثبت‌شدهٔ امروز <b dir="ltr">'+hm(times[index(day)])+'</b> · این هفته <b dir="ltr">'+hm(total)+'</b>';
 const sig=week[0]+times.join(',');
 if(sig!==signature){
 signature=sig;
 $('graph').innerHTML='<b>Study Time · '+hm(total)+'</b><div id="bars">'+times.map((t,i)=>`<div><b dir="ltr">${hm(t)}</b><div class="bar" style="height:${108*t/Math.max(1,...times)}px"></div>${weekLetters[i]}</div>`).join('')+'</div>';
 }
 const hours=Array(24).fill(0);
 data.study.forEach(p=>hours[p.hour]+=p.ms);
 const peak=hours.indexOf(Math.max(...hours));
 const planned=new Set(data.blocks.filter(r=>week.includes(r.day)).map(r=>r.day)).size;
 const studyDays=new Set(data.study.map(p=>p.day)).size;
 const yesterday=shift(day,-1);
 $('insights').innerHTML=`<p>مطالعهٔ دیروز <b dir="ltr">${hm(sum(data.study.filter(p=>p.day===yesterday)))}</b> · هفتهٔ پیش <b dir="ltr">${hm(lastTotal)}</b><br>
 کارهای تکمیل‌شده این هفته / هفتهٔ پیش‌ &nbsp; ${fa(done)} / ${fa(completed(prev))}<br>
 دفعات انجام عادت‌ها این هفته / هفتهٔ پیش &nbsp; ${fa(hits(week))} / ${fa(hits(prev))}<br>
 روزهای برنامه‌ریزی‌شدهٔ هفته‌ &nbsp; ${fa(planned)} از ۷</p>
 <p>${studyDays<3?'برای تشخیص الگوی مطالعه، دادهٔ حداقل سه روز لازم است.':'بیشترین زمان مطالعهٔ ثبت‌شده در کل دوره از ساعت '+fa(peak)+' تا '+fa(peak+1)+' بوده است. این بازه را برای یک جلسهٔ متمرکز امتحان کنید.'}
 ${done<tasks.length?'برای کارهای باقی‌مانده یک بازهٔ زمانی کوتاه مشخص کنید.':''}</p>`;
}
function render(){
 document.body.classList.toggle('dark',data.dark);
 document.body.classList.toggle('still',!data.motion);
 $('theme').textContent=data.dark?'☀':'☾';
 $('motion').style.opacity=data.motion?1:.4;
 $('play').textContent=data.timer.at?'توقف':data.timer.parts.length?'ادامه':'شروع';
 document.querySelectorAll('.date:not(#month .date)').forEach(el=>{
 el.innerHTML=`<button data-pick="${shift(selected,-1)}">❮</button><button data-jump="1">${label(selected)}</button><button data-pick="${shift(selected,1)}">❯</button>`;
 });
 for(const k of ['tasks','blocks','habits','events'])$(k).innerHTML=list(k)||empty;
 $('reviews').innerHTML=list('weekly')+list('monthly');
 const tasks=data.tasks.filter(r=>r.day===selected);
 $('progress').innerHTML=track(pct(tasks.filter(r=>r.done).length,tasks.length));
 calendar();stats();clock();
}
function clock(){
 const t=data.timer,ms=sum(t.parts)+(t.at?Math.max(0,Date.now()-t.at):0);
 const text=hm(ms)+':'+pad(Math.floor(ms/1000)%60);
 if($('clock').textContent!==text)$('clock').textContent=text;
}
function tick(){
 const now=key(new Date());
 if(now!==day){if(selected===day)selected=now;day=now;render()}
 else clock();
}
sections.forEach((s,i)=>s.style.animationDelay=i*45+'ms');
document.body.classList.add('enter');
setTimeout(()=>document.body.classList.remove('enter'),900);
render();setInterval(tick,1000);document.addEventListener('visibilitychange',tick);
