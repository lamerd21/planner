import http.client, os, re, subprocess, tempfile, time, urllib.parse
from pathlib import Path
with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp)
    router=root/'router.php'
    router.write_text("<?php $_SERVER['HTTPS']='on';require 'admin.php';")
    os.environ['PLANNER_DATA']=tmp
    server=subprocess.Popen([os.environ.get('PHP','php'),'-d','session.save_path='+tmp,'-S','127.0.0.1:18801',str(router)],cwd='server',stderr=subprocess.DEVNULL)
    cookie=''
    def req(data=None,status=200,path='/admin.php'):
        global cookie
        c=http.client.HTTPConnection('127.0.0.1',18801)
        c.request('POST' if data else 'GET',path,urllib.parse.urlencode(data or {}),{'Cookie':cookie,'Content-Type':'application/x-www-form-urlencoded'})
        r=c.getresponse()
        if r.getheader('Set-Cookie'):cookie=r.getheader('Set-Cookie').split(';')[0]
        body=r.read().decode()
        assert r.status==status,(r.status,status)
        return body
    def csrf(body):return re.search('name="csrf" value="(.*?)"',body)[1]
    try:
        time.sleep(.4)
        start=req()
        token=csrf(start)
        key=(root/'setup.txt').read_text()
        assert key not in start
        args=dict(action='setup',password='temporary-test-123',confirm='temporary-test-123',csrf=token)
        assert 'صحیح نیست' in req(dict(args,key='wrong'))
        req(dict(args,key=key),303)
        assert not (root/'setup.txt').exists()
        req(dict(args,key=key),403)
        (root/'sample').mkdir()
        (root/'sample/account.json').write_text('{}')
        (root/'sample/2026-03-21.json').write_text('{}')
        dash=req()
        assert 'sample' in dash and '2026-03-21' in dash
        assert 'sample' not in req(path='/admin.php?q=doesnotexist')
        req(dict(action='reset',name='sample',csrf=csrf(dash)),303)
        assert 'role="status"' in req() and 'role="status"' not in req()
        req(dict(action='logout',csrf=csrf(dash)),303)
        login=req()
        assert 'sample' not in login and 'name="key"' not in login
        req(dict(action='login',csrf=csrf(login),password=args['password']),303)
        assert 'sample' in req()
        print('Admin PASS')
    finally:
        server.terminate()
        server.wait()
