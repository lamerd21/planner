import http.client,json,subprocess,tempfile,os,time
from pathlib import Path
php=os.getenv('PHP','php')
with tempfile.TemporaryDirectory() as d:
 os.environ['PLANNER_DATA']=d
 server=subprocess.Popen([php,'-S','127.0.0.1:18765','-t','server'],stderr=subprocess.DEVNULL)
 try:
  time.sleep(.4)
  def api(action,body={},token='',name='tester',expected=200):
   c=http.client.HTTPConnection('127.0.0.1',18765)
   c.request('POST','/cloud.php?action='+action,json.dumps(body),{'Content-Type':'application/json','X-Planner-User':name,'X-Planner-Token':token})
   r=c.getresponse()
   assert r.status==expected,(action,r.status)
   return json.loads(r.read())
  password={'password':'test-account-only'}
  t=api('register',password)['token']
  api('register',password,expected=409)
  api('login',password)
  api('register',password,name='other')
  api('list',token=t,name='other',expected=401)
  sample=dict(version=1,timer={},**{k:[] for k in 'tasks study habits blocks events weekly monthly'.split()})
  day=api('backup',sample,t)['day']
  assert api('list',token=t)['dates']==[day]
  assert api('restore&day='+day,token=t)==sample
  code=subprocess.check_output([php,'server/admin.php','tester'],text=True).strip()
  args=dict(password='test-new-password',code=code)
  new=api('reset',args)['token']
  api('reset',args,expected=401)
  api('list',token=t,expected=401)
  api('login',password,expected=401)
  assert api('restore&day='+day,token=new)==sample
  api('logout',token=new)
  api('list',token=new,expected=401)
  print('PHP PASS')
 finally:
  server.terminate()
  server.wait()
