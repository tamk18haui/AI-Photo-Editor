import numpy as np
import pytest
from PIL import Image
from processors import makeup_pro as pro
import cv2

# Self-contained synthetic fixture; works with pytest importlib mode.
def scene():
    w,h=320,320; pts=np.tile(np.array([160.,160.],np.float32),(478,1))
    def ellipse(ids,c,rx,ry,start=0):
        a=np.linspace(start,start+2*np.pi,len(ids),endpoint=False)
        pts[list(ids)]=np.stack([c[0]+rx*np.cos(a),c[1]+ry*np.sin(a)],axis=1)
    ellipse(pro.OVAL,(160,160),103,133,-np.pi/2)
    for i,(ids,c) in enumerate(zip(pro.EYES,[(115,135),(205,135)])):
        ellipse(ids,c,26,11,np.pi)
        ellipse(pro.BROWS[i],(c[0],106),28,5,np.pi)
        center,ring=pro.IRIS[i];pts[center]=c;ellipse(ring,c,8,8)
    ellipse(pro.OUTER,(160,224),32,13,np.pi);ellipse(pro.INNER,(160,224),22,5,np.pi)
    for i,ids in enumerate((pro.fr.LEFT_CHEEK,pro.fr.RIGHT_CHEEK)):
        ellipse(ids,(112 if i==0 else 208,185),13,9)
    labels=np.zeros((h,w),np.uint8)
    def paint(ids,v):cv2.fillPoly(labels,[np.rint(pts[list(ids)]).astype(np.int32)],v)
    paint(pro.OVAL,1)
    labels[12:34,95:225]=17
    for ids in pro.BROWS:paint(ids,2)
    # Deliberate parser misclassification: red lip class assigned to eyes.
    for ids in pro.EYES:paint(ids,12)
    paint(pro.OUTER,12);paint(pro.INNER,11)
    yy,xx=np.indices((h,w));texture=((xx+yy)%7-3).astype(np.int16)
    rgb=np.clip(np.array([165,125,105],np.int16)+texture[...,None],0,255).astype(np.uint8)
    rgb[labels==11]=[211,204,178]
    for i,ids in enumerate(pro.EYES):
        eye=np.zeros((h,w),np.uint8);cv2.fillPoly(eye,[np.rint(pts[list(ids)]).astype(np.int32)],1)
        rgb[eye>0]=[180,190,195]
        c=tuple(np.rint(pts[pro.IRIS[i][0]]).astype(int));cv2.circle(rgb,c,8,(96,107,85),-1);cv2.circle(rgb,c,3,(10,10,10),-1)
    geo=pro.Geometry(pts,(h,w),206,labels,np.ones((h,w),bool))
    return rgb,geo,pts,labels

REGION={'LIPSTICK':'LIPS','LIP_GLOSS':'LIPS','BLUSH':'CHEEKS','FOUNDATION':'SKIN','SKIN_SMOOTH':'SKIN','EYESHADOW':'EYELIDS','EYELINER':'EYELIDS','EYEBROW_COLOR':'EYEBROWS','HAIR_COLOR':'HAIR','TEETH_WHITEN':'TEETH','EYE_COLOR':'IRIS','FACE_RELIGHT':'SKIN'}

def item(effect,intensity=1):return dict(effect=effect,region=REGION[effect],color='#c22d65',intensity=intensity,feather=.3,blendMode='NORMAL')

@pytest.mark.parametrize('effect,region',[('LIP_MATTE','LIPS'),('CONTOUR','SKIN'),('HIGHLIGHT','SKIN'),('UNDER_EYE_BRIGHTEN','SKIN')])
def test_new_effects(effect,region):
    rgb,g,_,_=scene();i=dict(effect=effect,region=region,color='#a65d65',intensity=1.,feather=.3,blendMode='NORMAL')
    m=g.mask(i,rgb);out=rgb.copy();pro._render(out,m,i)
    assert m.any() and np.any(out!=rgb)
    assert np.array_equal(out[m==0],rgb[m==0])
    assert np.array_equal(out[g.eye_union],rgb[g.eye_union])
    if effect!='LIP_MATTE':assert not m[g.outer].any()

def test_preview_cache_and_final_resolution(monkeypatch):
    rgb,g,pts,labels=scene();im=Image.fromarray(np.dstack([rgb,np.full(rgb.shape[:2],140,np.uint8)]),'RGBA')
    face={'faceIndex':0,'boundingBox':{'x':.15,'y':.06,'width':.7,'height':.9},'landmarks':[{'x':float(x)/320,'y':float(y)/320} for x,y in pts]}
    calls=[]
    monkeypatch.setattr(pro.fr,'analyze',lambda *_a,**_k:{'faces':[face]})
    monkeypatch.setattr(pro.fr,'_crop_box',lambda image_face,w,h:(0,0,w,h))
    def infer(_):calls.append(1);return labels
    monkeypatch.setattr(pro.fr,'infer_labels',infer)
    pro.clear_preview_cache()
    try:
        a=pro.render(im,0,[item('LIPSTICK',.3)],live=True)
        b=pro.render(im,0,[item('LIPSTICK',.8)],live=True)
        assert len(calls)==1 and np.any(np.asarray(a)!=np.asarray(b))
        large=im.resize((1280,1280));p=pro.render(large,0,[item('LIPSTICK')],live=True)
        assert p.size==(960,960)
        final=pro.render(large,0,[item('LIPSTICK')]);assert final.size==large.size and len(calls)==3
        assert np.array_equal(np.asarray(final)[...,3],np.asarray(large)[...,3])
    finally:pro.clear_preview_cache()
