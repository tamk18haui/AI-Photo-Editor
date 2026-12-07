"""Conservative optional LaMa ROI; never resize or truncate selection."""
import numpy as np

def crop_box(mask, side=512, margin=64):
    h,w=mask.shape
    if min(h,w)<side: return None
    ys,xs=np.where(mask>0)
    if not len(xs): return None
    left,right,top,bottom=int(xs.min()),int(xs.max())+1,int(ys.min()),int(ys.max())+1
    if max(right-left,bottom-top)+2*margin>side: return None
    x=max(0,min(w-side,(left+right-side)//2)); y=max(0,min(h-side,(top+bottom-side)//2))
    if left<x or right>x+side or top<y or bottom>y+side: return None
    return x,y,x+side,y+side
