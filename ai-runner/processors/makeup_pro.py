"""Lumina Makeup Pro V2: landmark-constrained local FP32 compositing.
No new models, no implicit downloads. All masks are confined to the selected face.
"""
from __future__ import annotations
import logging
import hashlib
import cv2
import numpy as np
from PIL import Image
from core.errors import RunnerError
from processors import face_regions as fr

LOG = logging.getLogger(__name__)
OUTER = (61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146)
INNER = (78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95)
UPPER = (61,185,40,39,37,0,267,269,270,409,291,308,415,310,311,312,13,82,81,80,191,78)
LOWER = (61,146,91,181,84,17,314,405,321,375,291,308,324,318,402,317,14,87,178,88,95,78)
EYES = ((33,246,161,160,159,158,157,173,133,155,154,153,145,144,163,7),
        (362,398,384,385,386,387,388,466,263,249,390,373,374,380,381,382))
UPPER_EYES = (EYES[0][:9], EYES[1][:9])
BROWS = ((70,63,105,66,107,55,65,52,53,46),(336,296,334,293,300,276,283,282,295,285))
OVAL = (10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109)
IRIS = ((468,(469,470,471,472)),(473,(474,475,476,477)))
CAP = {'LIPSTICK':.78,'LIP_GLOSS':.48,'BLUSH':.48,'FOUNDATION':.46,'SKIN_SMOOTH':.65,
       'EYESHADOW':.55,'EYELINER':.72,'EYEBROW_COLOR':.62,'HAIR_COLOR':.72,
       'TEETH_WHITEN':.65,'EYE_COLOR':.62,'FACE_RELIGHT':.60,'LIP_MATTE':.65,'CONTOUR':.48,'HIGHLIGHT':.48,'UNDER_EYE_BRIGHTEN':.52}
ORDER = {k:i for i,k in enumerate(('SKIN_SMOOTH','FOUNDATION','FACE_RELIGHT','UNDER_EYE_BRIGHTEN','CONTOUR','HIGHLIGHT','BLUSH','EYESHADOW','EYELINER','EYEBROW_COLOR','LIPSTICK','LIP_MATTE','LIP_GLOSS','TEETH_WHITEN','EYE_COLOR','HAIR_COLOR'))}


def _kernel(r):
    r=max(1,int(round(r)))
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))


def _dilate(m,r):
    return cv2.dilate(m.astype(np.uint8),_kernel(r))>0


def _soft(m, sigma):
    # Feather INSIDE support only: no leaked pixels in eyes/teeth/other face.
    m=m.astype(bool)
    if not m.any(): return np.zeros(m.shape,np.float32)
    f=cv2.GaussianBlur(m.astype(np.float32),(0,0),max(.35,float(sigma)))
    return np.clip(f,0,1)*m


class Geometry:
    def __init__(self, points, shape, face_width, labels, allowed):
        self.p=np.asarray(points,dtype=np.float32)
        self.shape=shape;self.fw=max(12.,float(face_width));self.labels=labels;self.allowed=allowed.astype(bool)
        self.oval=self.poly(OVAL)
        self.outer=self.poly(OUTER);self.inner=self.poly(INNER)
        self.eyes=[self.poly(ids) for ids in EYES]; self.brows=[self.poly(ids) for ids in BROWS]
        self.eye_union=self.eyes[0]|self.eyes[1]
        self.brow_union=self.brows[0]|self.brows[1]
        self.eye_guard=_dilate(self.eye_union,max(1,self.fw*.013))
        self.skin=(labels==1)&self.oval&~_dilate(self.outer,self.fw*.012)&~self.eye_guard&~_dilate(self.brow_union,self.fw*.008)

    def coords(self, ids):
        if len(self.p)<=max(ids): return None
        q=self.p[list(ids)]
        if not np.isfinite(q).all(): return None
        return q

    def poly_xy(self,q):
        out=np.zeros(self.shape,np.uint8)
        if q is None or len(q)<3 or not np.isfinite(q).all():return out.astype(bool)
        # Reject collapsed landmarks; do not invent a region from unreliable geometry.
        if abs(cv2.contourArea(q.astype(np.float32)))<max(1., self.fw*self.fw*.000015):return out.astype(bool)
        cv2.fillPoly(out,[np.rint(q).astype(np.int32)],1)
        return out.astype(bool)

    def poly(self,ids):return self.poly_xy(self.coords(ids))

    def lip(self,region):
        geom={'UPPER_LIP':self.poly(UPPER),'LOWER_LIP':self.poly(LOWER)}.get(region,self.outer)
        geom=geom&self.outer&~self.inner&~self.eye_guard&~self.brow_union
        if not geom.any():return geom
        ids={'UPPER_LIP':(12,), 'LOWER_LIP':(13,)}.get(region,(12,13))
        parsed=np.isin(self.labels,ids)&geom
        # Parser is advisory; landmarks are the hard spatial boundary. If parser
        # misclassifies most of this lip, keep conservative landmark support.
        if parsed.sum()>=.45*geom.sum():
            return geom&_dilate(parsed,max(1,self.fw*.004))
        return geom

    def eye_strip(self,i,liner):
        q=self.coords(UPPER_EYES[i]);corners=self.coords((UPPER_EYES[i][0],UPPER_EYES[i][-1]))
        if q is None or corners is None:return np.zeros(self.shape,bool)
        axis=corners[1]-corners[0];length=float(np.linalg.norm(axis))
        if length<3:return np.zeros(self.shape,bool)
        normal=np.array([-axis[1],axis[0]],np.float32)/length
        # Choose direction toward forehead, including tilted faces.
        if len(self.p)>10 and np.dot(normal,self.p[10]-q.mean(0))<0:normal=-normal
        weights=np.sin(np.linspace(.15,np.pi-.15,len(q),dtype=np.float32))
        width=length*(.055 if liner else .24)
        far=q+normal[None,:]*(np.maximum(.8,width*weights))[:,None]
        strip=self.poly_xy(np.concatenate((q,far[::-1])))
        return strip&self.oval&~self.eye_union&~self.outer&~self.brow_union

    def iris(self,i,rgb):
        center_id,ids=IRIS[i];q=self.coords(ids)
        if q is None or len(self.p)<=center_id:return np.zeros(self.shape,np.float32)
        c=self.p[center_id];radius=float(np.mean(np.linalg.norm(q-c,axis=1)))
        if radius<1.6 or radius>self.fw*.09:return np.zeros(self.shape,np.float32)
        yy,xx=np.ogrid[:self.shape[0],:self.shape[1]]
        d=np.sqrt((xx-c[0])**2+(yy-c[1])**2)/radius
        ring=np.clip((d-.36)/.18,0,1)*np.clip((1.0-d)/.18,0,1)
        gray=cv2.cvtColor(rgb,cv2.COLOR_RGB2GRAY)
        # Preserve dark pupil and bright catchlight, always inside eye aperture.
        ring*=self.poly(ids)&self.eyes[i]&(gray>24)&(gray<244)
        return ring.astype(np.float32)

    def cheek(self,i):
        q=self.coords(fr.LEFT_CHEEK if i==0 else fr.RIGHT_CHEEK)
        if q is None:return np.zeros(self.shape,np.float32)
        center=q.mean(0);rx=max(2.,self.fw*.125);ry=max(2.,self.fw*.083)
        yy,xx=np.ogrid[:self.shape[0],:self.shape[1]]
        d=((xx-center[0])/rx)**2+((yy-center[1])/ry)**2
        weight=np.maximum(0.,1.-d)**2
        return (weight*self.skin).astype(np.float32)

    def mask(self,item,rgb):
        effect=item['effect'];region=item['region'];fw=self.fw
        extra=item.get('feather',0.)
        sigma=max(.45,min(14.,fw*(.006+extra*.018)))
        if effect in ('LIPSTICK','LIP_GLOSS','LIP_MATTE'):
            m=_soft(self.lip(region),sigma*.65)
        elif effect in ('SKIN_SMOOTH','FOUNDATION','FACE_RELIGHT'):
            m=_soft(self.skin,sigma*1.5)
        elif effect in ('CONTOUR','HIGHLIGHT','UNDER_EYE_BRIGHTEN'):
            # Soft local geometry, oriented along the eye-to-chin direction.
            m=np.zeros(self.shape,np.float32)
            if len(self.p)>152:
                down=self.p[152]-self.p[10];norm=float(np.linalg.norm(down))
                if norm>1:
                    down=down/norm;side=np.array([down[1],-down[0]],np.float32)
                    yy,xx=np.ogrid[:self.shape[0],:self.shape[1]]
                    for i in range(2):
                        eye=self.coords(EYES[i]);cheek=self.coords(fr.LEFT_CHEEK if i==0 else fr.RIGHT_CHEEK)
                        if eye is None or cheek is None:continue
                        center=eye.mean(0)+down*fw*.082 if effect=='UNDER_EYE_BRIGHTEN' else cheek.mean(0)+down*fw*(.065 if effect=='CONTOUR' else -.045)
                        rx=fw*(.105 if effect=='UNDER_EYE_BRIGHTEN' else .135);ry=fw*(.035 if effect=='UNDER_EYE_BRIGHTEN' else .055)
                        dx=xx-center[0];dy=yy-center[1]
                        d=((dx*side[0]+dy*side[1])/max(1,rx))**2+((dx*down[0]+dy*down[1])/max(1,ry))**2
                        m=np.maximum(m,np.maximum(0,1-d)**2)
            m=m*self.skin
        elif effect=='BLUSH':
            inds=[0] if region=='LEFT_CHEEK' else [1] if region=='RIGHT_CHEEK' else [0,1]
            m=np.maximum.reduce([self.cheek(i) for i in inds])
        elif effect in ('EYESHADOW','EYELINER'):
            inds=[0] if region=='LEFT_EYE' else [1] if region=='RIGHT_EYE' else [0,1]
            binary=np.logical_or.reduce([self.eye_strip(i,effect=='EYELINER') for i in inds])
            m=_soft(binary,sigma*(.45 if effect=='EYELINER' else 1.3))
        elif effect=='EYEBROW_COLOR':
            inds=[0] if region=='LEFT_EYEBROW' else [1] if region=='RIGHT_EYEBROW' else [0,1]
            binary=np.logical_or.reduce([self.brows[i] for i in inds])&~self.eye_guard
            m=_soft(binary,sigma*.7)
        elif effect=='HAIR_COLOR':
            # Parser hair class only, and never paint over the facial oval.
            m=_soft((self.labels==17)&~self.oval&~self.eye_guard&~self.outer,sigma*1.5)
        elif effect=='TEETH_WHITEN':
            hsv=cv2.cvtColor(rgb,cv2.COLOR_RGB2HSV)
            binary=self.inner&~self.eye_guard&(self.labels==11)&(hsv[...,1]<105)&(hsv[...,2]>105)
            m=_soft(binary,sigma*.5)
        elif effect=='EYE_COLOR':
            inds=[0] if region=='LEFT_IRIS' else [1] if region=='RIGHT_IRIS' else [0,1]
            m=np.maximum.reduce([self.iris(i,rgb) for i in inds])
        else:raise ValueError(effect)
        return np.asarray(np.clip(m,0,1)*self.allowed,dtype=np.float32)


def _color_lab(hex_color):
    c=np.array([int(hex_color[i:i+2],16) for i in (1,3,5)],np.float32).reshape(1,1,3)/255.
    return cv2.cvtColor(c,cv2.COLOR_RGB2LAB)[0,0]


def _render(rgb,m,item):
    # Only process tight mask bounds, avoiding full-size LAB allocations per effect.
    nz=cv2.findNonZero((m>1e-5).astype(np.uint8))
    if nz is None:return
    x,y,w,h=cv2.boundingRect(nz);pad=12
    x0=max(0,x-pad);y0=max(0,y-pad);x1=min(rgb.shape[1],x+w+pad);y1=min(rgb.shape[0],y+h+pad)
    dst=rgb[y0:y1,x0:x1];base=dst.astype(np.float32)/255.;effect=item['effect']
    alpha=np.clip(m[y0:y1,x0:x1]*CAP[effect]*float(item['intensity'])**1.25,0,1)[...,None]
    if effect=='SKIN_SMOOTH':
        blurred=cv2.bilateralFilter(dst,7,22,5).astype(np.float32)/255.
        desired=.72*blurred+.28*base
    else:
        lab=cv2.cvtColor(base,cv2.COLOR_RGB2LAB);L=lab[...,0].copy();ab=lab[...,1:].copy();target=_color_lab(item['color'])
        if effect=='TEETH_WHITEN':
            lab[...,0]=np.minimum(100,L+6);lab[...,1]=ab[...,0]*.8;lab[...,2]=ab[...,1]*.35
        elif effect=='FACE_RELIGHT':lab[...,0]=np.minimum(100,L+10*(1-L/110))
        elif effect=='FOUNDATION':
            lab[...,1:]=ab+np.clip(target[1:]-ab,-10,10)*.45
            lab[...,0]=np.clip(L+np.clip(target[0]-L,-5,5)*.5,0,100)
        elif effect=='LIP_MATTE':
            # Matte pigment compresses highlights gently, without smoothing lip texture.
            lab[...,0]=np.clip(L-np.maximum(0,L-50)*.15,0,100);lab[...,1:]=ab+.72*np.clip(target[1:]-ab,-45,45)
        elif effect=='CONTOUR':lab[...,0]=np.maximum(0,L-15);lab[...,1:]=ab*np.array([.94,.98],np.float32)
        elif effect=='HIGHLIGHT':lab[...,0]=np.minimum(100,L+12*(1-L/115))
        elif effect=='UNDER_EYE_BRIGHTEN':
            lab[...,0]=np.minimum(100,L+10);lab[...,1:]=ab*np.array([.84,.92],np.float32)
        elif effect=='LIP_GLOSS':
            lab[...,0]=np.minimum(100,L+7*np.clip((L-20)/65,0,1));lab[...,1:]=ab+.18*np.clip(target[1:]-ab,-20,20)
        elif effect=='EYELINER':
            lab[...,0]=np.maximum(5,L-32);lab[...,1:]=ab+.35*np.clip(target[1:]-ab,-25,25)
        else:
            # Preserve lightness and local chroma detail; bounded pigment strength.
            k={'LIPSTICK':.82,'BLUSH':.57,'EYESHADOW':.65,'EYEBROW_COLOR':.55,'HAIR_COLOR':.70,'EYE_COLOR':.72}[effect]
            limit={'LIPSTICK':52,'BLUSH':24,'EYESHADOW':38,'EYEBROW_COLOR':28,'HAIR_COLOR':48,'EYE_COLOR':40}[effect]
            lab[...,1:]=ab+k*np.clip(target[1:]-ab,-limit,limit)
            if effect in ('EYEBROW_COLOR','HAIR_COLOR'):
                lab[...,0]=np.clip(L+np.clip(target[0]-L,-13,13)*.38,0,100)
            elif effect=='LIPSTICK':lab[...,0]=np.clip(L+np.clip(target[0]-L,-14,8)*.28,0,100)
        desired=np.clip(cv2.cvtColor(lab,cv2.COLOR_LAB2RGB),0,1)
        # Honor explicit legacy blend modes, while preserving capped opacity.
        mode=item.get('blendMode','NORMAL')
        if mode=='MULTIPLY':desired=.55*desired+.45*base*desired
        elif mode=='SCREEN':desired=.55*desired+.45*(1-(1-base)*(1-desired))
        elif mode=='OVERLAY':desired=.55*desired+.45*np.where(base<.5,2*base*desired,1-2*(1-base)*(1-desired))
        elif mode=='SOFT_LIGHT':desired=.55*desired+.45*((1-2*desired)*base*base+2*desired*base)
    out=np.rint(np.clip(base*(1-alpha)+desired*alpha,0,1)*255).astype(np.uint8)
    # Exact equality outside mask, including after RGB/LAB conversion.
    changed=alpha[...,0]>0
    dst[changed]=out[changed]


def _prepare(image,face_index,info=None):
    original=image.convert('RGBA')
    w,h=image.size;info=fr.analyze(image,with_landmarks=True) if info is None else info;faces=info['faces']
    if face_index>=len(faces):raise RunnerError('FACE_INDEX_INVALID','faceIndex not detected on this input asset',422)
    face=faces[face_index];box=fr._crop_box(face,w,h);x0,y0,x1,y1=box
    # Preserve full output resolution; bound only the makeup working crop.
    crop=original.crop(box).convert('RGB');cw,ch=crop.size
    ratio=min(1.,1800/max(cw,ch));sw,sh=max(1,round(cw*ratio)),max(1,round(ch*ratio))
    work=crop.resize((sw,sh),Image.Resampling.BILINEAR) if ratio<1 else crop
    source=np.array(work)
    parsed=fr.infer_labels(work)
    if parsed.ndim!=2 or parsed.dtype!=np.uint8 or np.any(parsed>18):raise RunnerError('MODEL_OUTPUT_INVALID','Invalid face parser labels',503)
    labels=cv2.resize(parsed,(sw,sh),interpolation=cv2.INTER_NEAREST)
    points=[((float(p['x'])*w-x0)*sw/cw,(float(p['y'])*h-y0)*sh/ch) for p in face['landmarks']]
    if len(points)<468 or not np.isfinite(points).all():raise RunnerError('MODEL_OUTPUT_INVALID','Missing face geometry',503)
    yy,xx=np.ogrid[:sh,:sw];xx=xx*cw/sw+x0;yy=yy*ch/sh+y0
    b=face['boundingBox'];cx=(b['x']+b['width']/2)*w;cy=(b['y']+b['height']/2)*h
    nearest=(xx-cx)**2+(yy-cy)**2;allowed=np.ones((sh,sw),bool)
    for other in faces:
        if other is face:continue
        ob=other['boundingBox'];ox=(ob['x']+ob['width']/2)*w;oy=(ob['y']+ob['height']/2)*h
        allowed&=nearest<=(xx-ox)**2+(yy-oy)**2
    geo=Geometry(points,(sh,sw),b['width']*w*sw/cw,labels,allowed)
    return box,crop,ratio,source,geo,faces,cx,cy


_PREVIEW_CACHE=None


def clear_preview_cache():
    global _PREVIEW_CACHE
    _PREVIEW_CACHE=None


def _preview_geometry(full,thumb,face_index):
    # Dispatch serializes all face jobs. Cache ONE small crop, not full image bytes.
    # Detect on the full source to preserve face-index ordering for final render.
    global _PREVIEW_CACHE
    key=(full.size,hashlib.sha256(full.tobytes()).digest(),face_index)
    if _PREVIEW_CACHE is not None and _PREVIEW_CACHE[0]==key:return _PREVIEW_CACHE[1]
    info=fr.analyze(full,with_landmarks=True)
    prepared=_prepare(thumb,face_index,info)
    _PREVIEW_CACHE=(key,prepared)
    return prepared


def render(image, face_index, effects, live=False):
    original=image.convert('RGBA')
    active=[e for e in effects if e['intensity']>0]
    if not active:return original.copy()
    if live:
        thumb=original.copy();thumb.thumbnail((960,960),Image.Resampling.LANCZOS)
        box,crop,ratio,source,geo,faces,cx,cy=_preview_geometry(original,thumb,face_index)
        original=thumb
    else:
        box,crop,ratio,source,geo,faces,cx,cy=_prepare(original,face_index)
    x0,y0,x1,y1=box;cw,ch=crop.size;sh,sw=source.shape[:2];w,h=original.size
    rgb=source.copy()
    used=np.zeros((sh,sw),bool)
    # Keep fixed effect order regardless of order sliders were touched.
    for item in sorted(active,key=lambda e:ORDER[e['effect']]):
        mask=geo.mask(item,source)
        if not mask.any():LOG.warning('Makeup Pro: no reliable region for %s; effect skipped',item['effect']);continue
        _render(rgb,mask,item);used|=mask>0
    if ratio<1:
        # Upsample only color deltas, not the face pixels themselves: preserve native texture.
        delta=cv2.resize(rgb.astype(np.int16)-source.astype(np.int16),(cw,ch),interpolation=cv2.INTER_LINEAR)
        support=cv2.resize(used.astype(np.uint8),(cw,ch),interpolation=cv2.INTER_NEAREST)>0
        native=np.array(crop)
        for start in range(0,ch,128):
            end=min(ch,start+128);sel=support[start:end]
            # Recheck selected-face ownership at native pixel coordinates.
            if len(faces)>1:
                ny,nx=np.ogrid[start:end,:cw];nx=nx+x0;ny=ny+y0
                near=(nx-cx)**2+(ny-cy)**2
                for other in faces:
                    if other is faces[face_index]:continue
                    ob=other['boundingBox'];ox=(ob['x']+ob['width']/2)*w;oy=(ob['y']+ob['height']/2)*h
                    sel=sel&(near<=(nx-ox)**2+(ny-oy)**2)
            chunk=native[start:end];out=np.clip(chunk.astype(np.int16)+delta[start:end],0,255).astype(np.uint8);chunk[sel]=out[sel]
        rgb=native
    result=Image.fromarray(rgb,'RGB').convert('RGBA');result.putalpha(original.getchannel('A').crop(box));original.paste(result,box[:2]);return original
