"""Deterministic safety/quality invariants with synthetic geometry, no model weights."""
import numpy as np
import cv2
import pytest
from PIL import Image
from processors import makeup_pro as pro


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

@pytest.mark.parametrize('effect',list(REGION))
def test_effect_confined_to_support(effect):
    rgb,g,_,_=scene();m=g.mask(item(effect),rgb);out=rgb.copy()
    assert m.any(),effect
    pro._render(out,m,item(effect))
    assert np.array_equal(out[m==0],rgb[m==0])
    assert np.any(out!=rgb),effect
    assert out.dtype==np.uint8


def test_lip_mislabeled_eyes_and_teeth_unchanged():
    rgb,g,_,_=scene();out=rgb.copy();m=g.mask(item('LIPSTICK'),rgb);pro._render(out,m,item('LIPSTICK'))
    assert (g.labels[g.eye_union]==12).all()
    assert np.array_equal(out[g.eye_union],rgb[g.eye_union])
    assert np.array_equal(out[g.inner],rgb[g.inner])
    assert np.array_equal(out[~g.outer],rgb[~g.outer])
    assert np.any(out!=rgb)


def test_lip_parser_totally_wrong_geometry_still_confined():
    rgb,g,pts,labels=scene();labels[g.outer]=1
    g=pro.Geometry(pts,g.shape,g.fw,labels,g.allowed);m=g.mask(item('LIPSTICK'),rgb)
    assert m.any() and not m[g.eye_union].any() and not m[~g.outer].any()


def test_feather_never_bleeds_and_pupil_preserved():
    rgb,g,_,_=scene();m=g.mask(item('EYE_COLOR'),rgb)
    assert not m[~g.eye_union].any()
    assert not m[(rgb<24).all(axis=2)].any()
    assert np.any((m>0)&(m<1))


def test_zero_and_neighbor_exclusion():
    rgb,g,pts,labels=scene();allowed=np.indices(g.shape)[1]<160
    g=pro.Geometry(pts,g.shape,g.fw,labels,allowed);m=g.mask(item('LIPSTICK'),rgb)
    assert not m[~allowed].any()
    out=rgb.copy();pro._render(out,m,item('LIPSTICK',0));assert np.array_equal(out,rgb)


def test_render_preserves_alpha_and_calls_parser_once(monkeypatch):
    rgb,g,pts,labels=scene();alpha=np.indices(g.shape)[1].astype(np.uint8)
    im=Image.fromarray(np.dstack([rgb,alpha]),'RGBA')
    face={'faceIndex':0,'boundingBox':{'x':.15,'y':.06,'width':.7,'height':.9},'landmarks':[{'x':float(x)/320,'y':float(y)/320} for x,y in pts]}
    monkeypatch.setattr(pro.fr,'analyze',lambda *_a,**_k:{'faces':[face]})
    monkeypatch.setattr(pro.fr,'_crop_box',lambda *_:(0,0,320,320))
    calls=[]
    def parser(_):calls.append(1);return labels
    monkeypatch.setattr(pro.fr,'infer_labels',parser)
    out=np.asarray(pro.render(im,0,[item('LIPSTICK'),item('BLUSH')]))
    assert len(calls)==1 and out.shape==(320,320,4)
    assert np.array_equal(out[...,3],alpha)
    assert np.array_equal(out[g.eye_union],np.asarray(im)[g.eye_union])
    assert np.any(out[...,:3]!=rgb)
