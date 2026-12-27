(()=>{
 if(!Phone.account)return;
 const box=$('account'),msg=$('message'),versions=$('versions');
 let busy=false;
 function show(mode='login'){
  const [user,last,error,enabled]=Phone.account().split('|');
  versions.replaceChildren();
  if(user){
   box.innerHTML=`<b dir="ltr">${esc(user)}</b>
    <p>${enabled==='yes'?'پشتیبان روزانه فعال است. آخرین ذخیرهٔ این گوشی در تاریخ '+esc(last):'ابتدا نسخه‌های قبلی را بررسی کنید. برای شروع بکاپ روزانه، اطلاعات گوشی را ذخیره کنید.'}</p>
    ${error?'<p>ارسال قبلی موفق نبود. دوباره تلاش می‌شود.</p>':''}
    <div class="flex"><button data-op="backup" class="primary">ذخیره روی هاست</button><button data-op="list">نسخه‌ها</button><button data-op="logout">خروج</button></div>`;
   return;
  }
  box.innerHTML=`<p>با یک بار ورود می‌توانید پشتیبان روزانه را فعال کنید. اطلاعات کامل پلنر روی planner.hanyf.ir ذخیره می‌شود و مدیر هاست به آن دسترسی دارد. استفادهٔ آفلاین بدون حساب هم ممکن است.</p>
  <div class="flex"><button data-mode="login">ورود</button><button data-mode="register">ثبت‌نام</button></div>
  <form id="auth">
  <label>نام کاربری انگلیسی، عدد یا _ (۳ تا ۳۲ نویسه)<input name="user" autocomplete="username" required dir="ltr" pattern="[A-Za-z0-9_]{3,32}"></label>
  ${mode==='reset'?'<label>کد یک‌بارمصرف ادمین<input name="code" dir="ltr" required></label>':''}
  <label>${mode==='reset'?'رمز جدید':'رمز عبور'} (حداقل ۸ نویسه)<input type="password" name="password" minlength="8" required autocomplete="${mode==='login'?'current':'new'}-password"></label>
  <button class="primary">${{register:'ساخت حساب',login:'ورود به حساب',reset:'تغییر رمز'}[mode]}</button></form>
  <p>برای بازیابی رمز به ادمین اطلاع دهید و کد ۳۰ دقیقه‌ای بگیرید.</p><button data-mode="reset">رمز را فراموش کرده‌ام</button>`;
  $('auth').onsubmit=e=>{
   e.preventDefault();
   const fields=new FormData(e.target);
   const password=fields.get('password');
   if(new TextEncoder().encode(password).length>72)return alert('رمز باید حداکثر ۷۲ بایت باشد.');
   send(mode,fields.get('user').toLowerCase(),JSON.stringify({password,code:fields.get('code')?.trim()}));
  };
 }
 function send(action,name='',args=''){
  if(busy)return;
  busy=true;msg.textContent='در حال ارتباط با سرور…';
  Phone.cloud(action,name,args);
 }
 box.onclick=e=>{
  if(busy)return;
  const {mode,op}=e.target.dataset;
  if(mode){msg.textContent='';show(mode)}
  if(op==='backup'){
   if(!confirm('همهٔ اطلاعات محلی این گوشی در این حساب ذخیره و بکاپ روزانه فعال شود؟ نسخهٔ امروز جایگزین می‌شود.'))return;
   if(!save())return;
  }
  if(op==='logout'&&!confirm('بکاپ روزانه متوقف می‌شود. اطلاعات روی گوشی می‌ماند و برای کاربر بعدی قابل مشاهده است. خارج می‌شوید؟'))return;
  if(op)send(op);
 };
 window.cloudResult=(action,body)=>{
  busy=false;msg.textContent='';
  if(body==='ok'){
   show();
   msg.textContent=action==='backup'?'پشتیبان ذخیره شد.':action==='logout'?'خارج شدید.':'ورود موفق بود.';
   if(['login','reset'].includes(action))send('list');
   return;
  }
  if(body.startsWith('{')){
   if(action==='restore'){restore(body);return}
   if(action==='list'){
    try{
     const dates=JSON.parse(body).dates;
     versions.replaceChildren();
     for(const d of dates){
      if(!dayOK(d))throw Error();
      const b=document.createElement('button');
      b.textContent='بازیابی '+label(d);
      b.onclick=()=>send('restore','',d);
      versions.append(b);
     }
     if(!dates.length)msg.textContent='هنوز نسخه‌ای روی هاست ندارید.';
     return;
    }catch{}
   }
  }
  if(body==='401'&&!['login','reset'].includes(action))show();
  msg.textContent=({'401':'ورود یا کد نامعتبر است. دوباره وارد شوید.','409':'این نام قبلاً ثبت شده است.','422':'اطلاعات واردشده معتبر نیست.','413':'حجم بیش از حد مجاز است.',offline:'ارتباط برقرار نشد. اینترنت و تنظیمات هاست را بررسی کنید.'})[body]||'خطای سرور. دوباره تلاش کنید.';
 };
 show();
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy&& !$('auth'))show()});
})();
