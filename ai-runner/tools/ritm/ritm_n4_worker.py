"""Authenticated local RITM CPU service (Python 3.11 / RITM-Reference venv).

No FastAPI dependency; imports the verified isegm checkpoint and keeps it cached.
Only binds to 127.0.0.1, uses the existing runner token, accepts resized PNG.
"""
from __future__ import annotations
import hmac
import io
import json
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock

import numpy as np
import torch
from PIL import Image

from isegm.inference.clicker import Click, Clicker
from isegm.inference.predictors.base import BasePredictor
from isegm.inference.utils import load_single_is_model

MAX_BYTES=12*1024*1024
LOCK=Lock()


def main():
    token=os.getenv('AI_RITM_TOKEN','')
    checkpoint=os.getenv('AI_RITM_CHECKPOINT','')
    port=int(os.getenv('AI_RITM_PORT','8011'))
    if not token or not checkpoint or not Path(checkpoint).is_file() or not 1024<=port<=65535:
        raise SystemExit('RITM worker is not configured: token, checkpoint or port missing/invalid')
    torch.set_num_threads(min(4, max(1, os.cpu_count() or 2)))
    # Read checkpoint in weights-only mode; do not use pickle unrestricted load.
    data=torch.load(checkpoint,map_location='cpu',weights_only=True)
    if not isinstance(data,dict) or not {'config','state_dict'}.issubset(data):
        raise RuntimeError('Unexpected RITM checkpoint format')
    model=load_single_is_model(data,torch.device('cpu'),cpu_dist_maps=False)
    print(f'[RITM] Loaded {type(model).__name__} on CPU; listen 127.0.0.1:{port}',flush=True)

    class Handler(BaseHTTPRequestHandler):
        def log_message(self,format,*args):
            # Never log token headers or original images.
            sys.stderr.write('[RITM] '+format%args+'\n')

        def _auth(self):
            return hmac.compare_digest(self.headers.get('X-RITM-Token',''),token)

        def _reply(self,code,payload=b'',content_type='text/plain'):
            self.send_response(code)
            self.send_header('Content-Type',content_type)
            self.send_header('Content-Length',str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

        def do_GET(self):
            if not self._auth():
                return self._reply(401,b'Unauthorized')
            if self.path=='/health':
                return self._reply(200,b'{"status":"UP","model":"RITM","device":"cpu"}','application/json')
            return self._reply(404,b'Not found')

        def do_POST(self):
            if not self._auth():
                return self._reply(401,b'Unauthorized')
            if self.path!='/predict':
                return self._reply(404,b'Not found')
            try:
                length=int(self.headers.get('Content-Length','0'))
                if not 0<length<=MAX_BYTES or self.headers.get('Content-Type','').split(';')[0].strip()!='image/png':
                    return self._reply(413,b'Invalid image size/type')
                raw_hints=self.headers.get('X-RITM-Hints','')
                if not raw_hints or len(raw_hints)>7500:
                    return self._reply(422,b'Invalid hints size')
                groups=json.loads(raw_hints)
                if not isinstance(groups,list) or not 1<=len(groups)<=48 or not 1<=sum(len(x) for x in groups if isinstance(x,list))<=48:
                    return self._reply(422,b'Invalid hints count')
                for group in groups:
                    if not isinstance(group,list) or not group:
                        return self._reply(422,b'Invalid group')
                    for p in group:
                        if not isinstance(p,list) or len(p)!=3 or any(type(v) not in (int,float) for v in p) or not (0<=p[0]<=1 and 0<=p[1]<=1 and p[2] in (0,1)):
                            return self._reply(422,b'Invalid hint')
                payload=self.rfile.read(length)
                with Image.open(io.BytesIO(payload)) as im:
                    if im.format!='PNG' or max(im.size)>800 or im.width*im.height>640000:
                        return self._reply(422,b'Invalid image geometry')
                    rgb=np.asarray(im.convert('RGB'))
                with LOCK:
                    predictor=BasePredictor(model,torch.device('cpu'),max_size=None,with_flip=False)
                    predictor.set_input_image(rgb)
                    clicker=Clicker()
                    for group in groups:
                        for x,y,label in group:
                            clicker.add_click(Click(is_positive=bool(label),coords=(round(y*(rgb.shape[0]-1)),round(x*(rgb.shape[1]-1)))))
                        with torch.inference_mode():
                            prediction=predictor.get_prediction(clicker)
                    if prediction.shape!=rgb.shape[:2] or not np.isfinite(prediction).all():
                        raise ValueError('Invalid RITM prediction')
                    im_out=Image.fromarray(np.uint8(np.clip(prediction,0,1)*255),'L')
                    output=io.BytesIO(); im_out.save(output,format='PNG')
                return self._reply(200,output.getvalue(),'image/png')
            except Exception as exc:
                print(f'[RITM] prediction error: {type(exc).__name__}',file=sys.stderr,flush=True)
                return self._reply(503,b'RITM prediction failed')

    server=ThreadingHTTPServer(('127.0.0.1',port),Handler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('[RITM] stopped')
    finally:
        server.server_close()


if __name__=='__main__': main()
