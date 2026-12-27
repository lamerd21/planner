import os,re,pathlib
url=os.environ.get('PLANNER_URL','https://planner.hanyf.ir/usage.php')
if url and not re.fullmatch(r'https://[A-Za-z0-9.-]+(?::[0-9]+)?/[a-zA-Z0-9_./-]*usage\.php',url):
    raise ValueError('Expected https://your-domain/planner/usage.php')
pathlib.Path('build/Endpoint.java').write_text('package ir.local.dayplanner; final class Endpoint {static final String URL="'+url+'";}')
