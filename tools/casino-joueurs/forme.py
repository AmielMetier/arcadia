# 2. python forme.py <atelier> <dossier des photos>, depuis la racine du dépôt : tête déformée d'après des repères pris sur la photo (model : rendu de face 800 px ; pic : photo)
import sys,glob
import numpy as np
from PIL import Image,ImageFilter,ImageDraw
D,T=sys.argv[1:3]; G='casino/models/gens/'; S=.62/800
P3=lambda q:np.array([[(x-400)*S,1.58+(400-y)*S] for x,y in q],float)  # rendu de face -> mètres (x, z)
sm=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
def blur(a,r): return np.stack([np.asarray(Image.fromarray(a[...,k].astype('f4')).filter(ImageFilter.GaussianBlur(r)) if False else gb(a[...,k],r)) for k in range(a.shape[-1])],-1)
def gb(a,r):
    n=int(r*3)+1; k=np.exp(-.5*(np.arange(-n,n+1)/r)**2); k/=k.sum(); f=lambda q:np.apply_along_axis(lambda c:np.convolve(np.pad(c,n,'edge'),k,'valid'),0,q); return f(f(a).T).T
def tps(src,dst,lam=1e-4):
    U=lambda d2:np.where(d2>0,d2*np.log(d2+1e-20),0); s=src*10; n=len(s); K=U(((s[:,None]-s[None])**2).sum(-1))+lam*np.eye(n); Q=np.c_[np.ones(n),s]; A=np.block([[K,Q],[Q.T,np.zeros((3,3))]]); w=np.linalg.solve(A,np.r_[dst-src,np.zeros((3,2))])
    return lambda p:p+U(((p[:,None]*10-s[None])**2).sum(-1))@w[:n]+np.c_[np.ones(len(p)),p*10]@w[n:]
def samp(im,x,y):  # bicubique approché : la photo est agrandie d'abord
    h,w=im.shape[:2]; x=np.clip(x,0,w-1.01); y=np.clip(y,0,h-1.01); i=x.astype(int); j=y.astype(int); a=(x-i)[...,None]; b=(y-j)[...,None]
    return (im[j,i]*(1-a)+im[j,i+1]*a)*(1-b)+(im[j+1,i]*(1-a)+im[j+1,i+1]*a)*b
skull=np.load(D+'/m016.npz')
WHO={
 'm030':dict(base='m016',photo='image-1d*',cx=95.8,ey=88,mm=.00149,
  model=[(357,264),(443,264),(357,243),(443,243),(400,318),(370,312),(430,312),(365,352),(435,352),(400,342),(400,370),(400,413),(352,396),(448,396),(323,372),(477,372),(313,330),(487,330),(310,264),(490,264),(312,205),(488,205),(400,165),(400,114),(340,130),(460,130),(287,275),(514,275),(301,338),(500,338)],
  pic=[(73,88),(116,88),(73,76.5),(117,76.5),(96,120),(85.5,116),(105.5,116),(78,136.5),(114,136.5),(96,130),(96,143.5),(97,168.5),(80,163),(115,163),(65,148),(129,148),(57.5,126),(136.5,126),(53,88),(141,88),(55,62),(139,62),(96.5,40),(96.5,21),(66,31),(127,31),(47.5,97),(146.5,97),(56,127.5),(141,127.5)]),
 'm031':dict(base='m025',photo='image-18*',cx=525.5,ey=141,mm=.000853,
  model=[(357,264),(441,264),(357,246),(441,246),(400,326),(372,318),(430,318),(365,358),(435,358),(400,351),(400,372),(400,429),(350,412),(450,412),(323,388),(477,388),(314,340),(487,340),(311,264),(489,264),(312,205),(488,205),(400,165),(400,114),(340,130),(460,130),(277,275),(523,275),(297,349),(503,349)],
  pic=[(489,141),(562.5,141),(484,117),(568,117),(523,188),(499,183),(546,183),(495,216),(557,216),(526,211),(526,228),(526,279),(488,268),(565,268),(462,238),(592,238),(451,200),(602,200),(447,141),(606,141),(447,85),(607,85),(527,52),(529,25),(474,45),(582,45),(432,142),(622,142),(446,205),(606,205)])}
for code,o in WHO.items():
    m=np.load(f"{D}/{o['base']}.npz"); co,w,tri,tuv=m['co'].copy(),m['w'],m['tri'],m['tuv']; org=co.copy()
    if code=='m031':  # cheveux épais du modèle : ramenés sur un crâne
        c=np.array([0,.015,1.70]); s=skull['co'][skull['w']>.5]-c; sr=np.linalg.norm(s,axis=1); sd=s/sr[:,None]; v=co-c; r=np.linalg.norm(v,axis=1); d=v/r[:,None]; near=np.argsort(-(d@sd.T),1)[:,:6]; rr=sr[near].mean(1)+.0045
        up=np.maximum(sm(1.725,1.745,co[:,2]),sm(.0,.03,co[:,1])*sm(1.61,1.65,co[:,2])*(np.abs(co[:,0])<.074)); k=np.minimum(1,rr/r); co=c+v*(1+(k-1)*up*(w>.5))[:,None]
    ez=1.58+(400-264)*S; to=lambda q:np.array([[(x-o['cx'])*o['mm'],ez-(y-o['ey'])*o['mm']] for x,y in q]); src=P3(o['model']); dst=to(o['pic'])
    neck=np.array([[x,z] for x in (-.075,-.04,0,.04,.075) for z in (1.545,1.52)]); f=tps(np.r_[src,neck],np.r_[dst,neck],3e-3); q=f(co[:,[0,2]]); fall=np.clip(w,0,1)*sm(1.53,1.575,co[:,2]); co[:,0]+=(q[:,0]-co[:,0])*fall; co[:,2]+=(q[:,1]-co[:,2])*fall
    if code=='m030':  # nez plus long et droit, joues moins pleines, bouc effacé
        n=np.exp(-((co[:,0])/.014)**2-((co[:,2]-(ez-.036))/.02)**2)*(co[:,1]<-.09)*w; co[:,1]-=n*.0035
    if code=='m030':  # pas de cravate : son nœud rentre dans le col
        k=np.exp(-(co[:,0]/.03)**2)*sm(1.40,1.44,co[:,2])*(1-sm(1.49,1.505,co[:,2]))*(co[:,1]<-.05)*(w<.02); co[:,1]+=k*.012
    # ---- normales (sommets soudés)
    key=np.unique(np.round(org,5),axis=0,return_inverse=True)[1].ravel(); fn=np.cross(co[tri[:,1]]-co[tri[:,0]],co[tri[:,2]]-co[tri[:,0]]); N=np.zeros((key.max()+1,3)); [np.add.at(N,key[tri[:,k]],fn) for k in range(3)]; N=N[key]; N/=np.linalg.norm(N,axis=1)[:,None]+1e-12
    np.savez(f'{D}/{code}.npz',co=co,n=N,org=org,w=w,eyes=dst[:2],ez=ez,ears=dst[-4:-2],mm=o['mm'])
    # ---- position de chaque texel de la tête
    H=2048; pos=np.zeros((H,H,3),'f4'); nor=np.zeros((H,H,3),'f4'); ok=np.zeros((H,H),bool)
    for t,uv in zip(tri,tuv):
        if w[t].max()<.02 and not (code=='m030' and np.abs(co[t][:,0]).max()<.05 and co[t][:,1].max()<-.03 and co[t][:,2].min()>1.1): continue
        a=np.c_[uv[:,0]*H,(1-uv[:,1])*H]; x0,y0=np.floor(a.min(0)-1).astype(int); x1,y1=np.ceil(a.max(0)+1).astype(int); x0,y0=max(x0,0),max(y0,0); yy,xx=np.mgrid[y0:min(y1,H),x0:min(x1,H)]; de=(a[1,1]-a[2,1])*(a[0,0]-a[2,0])+(a[2,0]-a[1,0])*(a[0,1]-a[2,1])
        if abs(de)<1e-9 or not xx.size: continue
        X,Y=xx+.5,yy+.5; l0=((a[1,1]-a[2,1])*(X-a[2,0])+(a[2,0]-a[1,0])*(Y-a[2,1]))/de; l1=((a[2,1]-a[0,1])*(X-a[2,0])+(a[0,0]-a[2,0])*(Y-a[2,1]))/de; l2=1-l0-l1; i=(l0>-.06)&(l1>-.06)&(l2>-.06)&~(ok[yy,xx]&((l0<0)|(l1<0)|(l2<0)))
        L=np.stack([l0,l1,l2],-1)[i]; pos[yy[i],xx[i]]=L@co[t]; nor[yy[i],xx[i]]=L@N[t]; ok[yy[i],xx[i]]=True
    np.savez_compressed(f'{D}/{code}-tex.npz',pos=pos.astype('f2') if False else pos,nor=nor,ok=ok)
    print(code,ok.mean().round(3),'deplacement max',np.linalg.norm(co-org,axis=1).max().round(4))
