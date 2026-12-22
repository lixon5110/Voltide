"""Exercise production libcurl handling on a local throwaway Unix socket."""
import ctypes as c
import http.server
import json
from pathlib import Path
import socketserver
import subprocess
import tempfile
import threading

class Reply(c.Structure):
    _fields_ = [('bytes',c.c_char * 65537), ('size',c.c_size_t), ('status',c.c_long)]

seen = []
class Server(http.server.BaseHTTPRequestHandler):
    def handle_request(self):
        body = self.rfile.read(int(self.headers.get('Content-Length',0)))
        seen.append((self.command, self.path, body))
        self.send_response({'/version':200, '/adapter/disable':201, '/adapter':200,
                            '/telemetry?power=0':200, '/config':302}.get(self.path,409))
        if self.path=='/config':
            self.send_header('Location','http://localhost/version')
        self.end_headers()
        try:
            self.wfile.write(b'x'*70000 if 'telemetry' in self.path else json.dumps('ok').encode())
        except BrokenPipeError:
            pass
    do_GET=do_PUT=do_POST=handle_request
    def log_message(self,*args):
        pass

with tempfile.TemporaryDirectory(prefix='vt-',dir='/tmp') as directory:
    library = Path(directory)/'libvt.so'
    subprocess.run(['cc','-Wall','-Wextra','-Werror','-DVT_TEST','-fPIC','-shared',
                    'Native/LocalHTTP.c','-o',str(library),'-lcurl'],check=True)
    request = c.CDLL(str(library)).VTRequest
    request.restype = c.c_bool
    request.argtypes = [c.c_char_p]*4+[c.POINTER(Reply)]
    path = directory + '/test.sock'
    with socketserver.UnixStreamServer(path,Server) as server:
        thread = threading.Thread(target=server.serve_forever,daemon=True)
        thread.start()
        def call(method,endpoint,body=''):
            reply = Reply()
            ok = request(path.encode(),method.encode(),endpoint.encode(),body.encode(),c.byref(reply))
            return ok, reply.status, reply.bytes
        assert call('GET','/version') == (True,200,b'"ok"')
        for duration in ['"5m"','"15m"','"30m"']:
            assert call('PUT','/adapter/disable',duration)[:2] == (True,201)
            assert seen[-1]==('PUT','/adapter/disable',duration.encode())
        assert not call('GET','/telemetry?power=0')[0]  # response too large
        assert call('GET','/config')[:2]==(False,302)   # no redirects
        assert call('PUT','/limit','81')[:2]==(False,409)
        assert call('PUT','/adapter','true')[0]
        count=len(seen)
        for args in [('GET','http://example.org'),('GET','/config?write=1'),('TRACE','/config'),
                     ('POST','/limit','45'),('PUT','/adapter','false'),('PUT','/limit','9'),
                     ('PUT','/limit','101'),('PUT','/adapter/disable','"31m"'),('PUT','/limit','7\n'),
                     ('PUT','/prevent-system-sleep','true'),('PUT','/magsafe-led','"enabled"'),
                     ('PUT','/magsafe-led','"always-off"'),('PUT','/magsafe-led','"disabled"')]:
            assert not call(*args)[0], args
        assert len(seen)==count
        server.shutdown()
print('Unix transport passed · response cap, redirects, refusals and command allowlist')
