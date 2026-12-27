from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
server=ThreadingHTTPServer(("127.0.0.1",0),SimpleHTTPRequestHandler)
Thread(target=server.serve_forever,daemon=True).start()
from playwright.sync_api import sync_playwright
from pathlib import Path
import json
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':360,'height':780})
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.on('dialog',lambda d:d.accept())
 p.add_init_script('window.Phone={read:()=>localStorage.data||"",write:s=>{localStorage.data=s;return true},pick:n=>window.picked=n}')
 p.set_default_timeout(3000)
 p.add_init_script("""let session='';
 Phone.account=()=>session;
 Phone.cloud=(action,name,args)=>{
 if(action==='register')session=name+'|||';
 if(action==='backup')session='testuser|2026-03-21||yes';
 if(action==='logout')session='';
 cloudResult(action,action==='list'?'{"dates":["2026-03-21"]}':'ok');
 };""")
 p.goto(f'http://127.0.0.1:{server.server_port}/assets/index.html')
 print(errors,p.inner_text('#month'))
 assert not errors
 for k in ['weekly','monthly','tasks','habits','blocks','events']:
  p.click('[data-add='+k+']')
  p.fill('[name=title]','نمونه '+k)
  if k=='blocks':
   p.fill('[name=from]','10:00')
   p.fill('[name=to]','11:30')
  p.click('#modal form .primary')
 for k in ['tasks','habits']:
  p.click('[data-check='+k+']')
 p.click('#play')
 p.evaluate('window.bars=document.getElementById("bars")')
 p.wait_for_timeout(1150)
 assert p.evaluate('window.bars===document.getElementById("bars")')
 p.click('#play')
 p.click('#log')
 p.click('#export')
 data=p.evaluate('localStorage.data')
 assert json.loads(data)['study']
 p.reload()
 assert p.evaluate('valid(JSON.parse(localStorage.data))')
 p.click('[data-edit=tasks]')
 p.click('[data-delete]')
 assert not p.locator('[data-check=tasks]').count()
 p.evaluate('restore("{}")')
 assert not p.locator('[data-check=tasks]').count()
 p.evaluate('s=>restore(s)',data)
 assert p.locator('[data-check=tasks]').inner_text()=='✓'
 assert p.evaluate('hm(4920000)')=='1:22'
 assert p.evaluate('split(+new Date("2026-03-20T23:59:00"),+new Date("2026-03-21T00:01:00")).map(p=>p.ms)')==[60000,60000]
 p.evaluate('choose("2026-03-21")')
 assert 'فروردین' in p.inner_text('#month')
 for width in [320,360,412,768]:
  p.set_viewport_size({'width':width,'height':780})
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 p.click('[data-mode=register]')
 p.fill('[name=user]','testuser')
 p.fill('[name=password]','test-only-password')
 p.click('#auth button')
 p.click('[data-op=backup]')
 assert '2026-03-21' in p.inner_text('#account')
 p.click('[data-op=list]')
 assert 'فروردین' in p.inner_text('#versions')
 p.click('[data-op=logout]')
 p.click('[data-mode=reset]')
 assert p.locator('[name=code]').count()==1
 assert not errors,errors
 print('PASS')
