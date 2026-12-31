# 3. python peau.py <atelier> <dossier des photos> [m030] [m031] : photo projetée sur la tête déformée, le reste raccordé -> images webp
import sys,glob
import numpy as np
exec(open(__file__.replace('peau.py','forme.py'),encoding='utf8').read().split("skull=np.load")[0])
H=2048; which=sys.argv[3:] or ['m030','m031']
L=lambda c,t='_hd':np.asarray(Image.open(G+c+t+'.webp').convert('RGBA'),np.float32).copy()
fb=lambda a,r:np.stack([np.asarray(Image.fromarray(a[...,k].astype('f4'),'F').resize((512,512),Image.BILINEAR),np.float32) for k in range(a.shape[-1])],-1) if r==0 else None
def soft(a,r):  # flou large, calculé en petit
    q=np.stack([np.asarray(Image.fromarray(a[...,k].astype('f4')).resize((512,512),Image.BOX)) for k in range(a.shape[-1])],-1); q=blur(q,r/4); return np.stack([np.asarray(Image.fromarray(q[...,k].astype('f4')).resize((H,H),Image.BICUBIC)) for k in range(a.shape[-1])],-1)
def small(a,r): return np.stack([gb(a[...,k],r) for k in range(a.shape[-1])],-1)
def up(P,s): return np.stack([np.asarray(Image.fromarray(P[...,k].astype('f4')).resize((P.shape[1]*s,P.shape[0]*s),Image.BICUBIC)) for k in range(3)],-1)
def fill(P,bad,n=260):  # bouche les zones masquées par diffusion
    P=P.copy(); m=bad.astype('f4'); g=small(P*(1-m)[...,None],4)/np.maximum(small((1-m)[...,None],4),1e-3); P[bad]=g[bad]
    for _ in range(n): q=(np.roll(P,1,0)+np.roll(P,-1,0)+np.roll(P,1,1)+np.roll(P,-1,1))/4; P[bad]=q[bad]
    return P
def save(t,name,r):
    im=Image.fromarray(np.uint8(np.clip(t,0,255)),'RGBA'); im.save(G+name+'_hd.webp',quality=84,method=6,exact=True); im.resize((2048,1024),Image.LANCZOS).save(G+name+'.webp',quality=82,method=6,exact=True); Image.fromarray(np.uint8(np.clip(r,0,255)),'RGBA').save(G+name+'_relief.webp',quality=85,method=6,exact=True)
yy,xx=np.mgrid[0:H,0:H]; rng=np.random.default_rng(4)
conf={'m030':dict(base='m016',photo='image-1d*',cx=95.8,ey=88,mm=.00149),'m031':dict(base='m025',photo='image-18*',cx=525.5,ey=141,mm=.000853)}
for code in which:
    o=conf[code]; q=np.load(f'{D}/{code}-tex.npz'); pos,nor,ok=q['pos'],q['nor'],q['ok']; g=np.load(f'{D}/{code}.npz'); ez=float(g['ez']); mm=o['mm']
    P=np.asarray(Image.open(glob.glob(T+'/'+o['photo'])[0]).convert('RGB'),np.float32); px=pos[...,0]/mm+o['cx']; py=(ez-pos[...,2])/mm+o['ey']; s=4 if code=='m030' else 2; Q=up(P,s); Y,X=np.mgrid[0:Q.shape[0],0:Q.shape[1]]; X=X/s; Y=Y/s
    lum=Q@np.array([.3,.59,.11])
    if code=='m030':
        bad=np.zeros(Q.shape[:2],bool)
        for cx,cy,rx,ry in ((70.7,96.8,17.2,16.2),(120.3,96.8,18.4,16.4)):
            d=np.sqrt(((X-cx)/rx)**2+((Y-cy)/ry)**2); bad|=np.abs(d-1)<.12; inl=d<.93; v=(inl&(Y<87.5)&(Q[...,2]>Q[...,1]*.93)); k=np.array([1.12,.93,.78]); Q=np.where(v[...,None],lum[...,None]*k*.93,Q)
        bad|=(np.abs(Y-88)<2.2)&(X>86)&(X<104); bad|=(np.abs(Y-89)<3.5)&((X<55)|(X>138)); Q=fill(Q,bad); Q=np.where(bad[...,None],Q+rng.normal(0,2,Q.shape),Q)
        m=sm(.12,.4,-nor[...,1]); e=((px-96)/45.5)**2+((py-104)/63)**2; m*=1-sm(.78,1.02,e)
        hairline=np.interp(px,[50,60,70,80,92,98,105,115,125,135,142],[70,52,50,50,53,44,38,40,46,56,72]); m*=sm(0,5,py-hairline-1); m*=1-sm(163,171,py)
    else:
        m=sm(.1,.35,-nor[...,1]); e=((px-526)/79)**2+((py-150)/131)**2; m*=1-sm(.86,1.03,e); m*=sm(0,4,py-np.interp(px,[448,460,480,500,526,552,575,592,604],[104,74,52,45,42,45,52,72,104])-1)
    if code=='m030':  # derrière les verres, la photo est voilée : on rend du contraste au regard
        for cx,cy in ((71,90),(119,90)): k=np.exp(-((X-cx)/13)**2-((Y-cy)/8)**2)[...,None]; mu=Q[(np.abs(X-cx)<13)&(np.abs(Y-cy)<9)].mean(0); Q=Q+(Q-mu)*k*.95-k*16
    m=(m*ok)[...,None]; t=L(o['base']); t0=t[...,:3].max(-1); r=L(o['base'],'_relief')
    ph=samp(Q,px*s,py*s); hd=ok&(xx>=820)&(xx<1680)
    if code=='m030': # la tête de m025 (peau claire, sans bouc) sert de raccord ; le crâne est peint sombre sous les boucles
        h=L('m025'); hr=L('m025','_relief'); t[:,832:1664]=h[:,832:1664]; r[:,832:1664]=hr[:,832:1664]
    if code=='m031':
        kill=(t[...,:3].max(-1)<120)&ok&(py>np.interp(px,[448,460,480,500,526,552,575,592,604],[104,74,52,45,42,45,52,72,104]))&(nor[...,1]<-.25)
        ys=t[1500:1640,1130:1360,:3].reshape(-1,3); base=np.median(ys[(ys[:,0]>120)],0); k=small(kill[...,None].astype('f4'),5); t[...,:3]=t[...,:3]*(1-k)+base*k
    skin=((t[...,0]-t[...,2])/(t[...,:3].max(-1)+1)>.2)&(t[...,:3].max(-1)>95)
    # couleur : le raccord prend la teinte basse fréquence de la photo, prolongée au-delà
    a=((m[...,0]>.9)&skin)[...,None].astype('f4'); lp=soft(ph*a,40)/np.maximum(soft(a,40),1e-3); lt=soft(t[...,:3]*a,40)/np.maximum(soft(a,40),1e-3)
    mean=(ph*a).sum((0,1))/a.sum()/((t[...,:3]*a).sum((0,1))/a.sum()); near=np.clip(soft(a,60)*3,0,1); gain=near*np.clip(lp/np.maximum(lt,1),.6,1.6)+(1-near)*mean
    sk=small((skin&(xx>=832))[...,None].astype('f4'),2); t[...,:3]*=1+(gain-1)*sk
    if code=='m031': kk=small(kill[...,None].astype('f4'),9); flat=near*lp+(1-near)*(ph*a).sum((0,1))/a.sum(); t[...,:3]=t[...,:3]*(1-kk)+flat*kk
    hands=(xx<832)&(yy>1640)&(t[...,0]-t[...,2]>40)
    if code=='m030':
        ref=t[1500:1700,1130:1360,:3][ok[1500:1700,1130:1360]].mean(0) if ok[1500:1700,1130:1360].any() else np.array([190,150,120]); now=t[...,:3][hands].mean(0); t[...,:3]=np.where(hands[...,None],t[...,:3]*ref/now*.97,t[...,:3])
        dark=(t[...,:3].max(-1)<95)|(pos[...,2]>ez+.052); fr=(dark&ok&(pos[...,2]>ez-.045)&~((py>np.interp(px,[50,60,70,80,92,98,105,115,125,135,142],[70,52,50,50,53,44,38,40,46,56,72]))&(nor[...,1]<-.25)&(np.abs(px-96)<44)))
        k=small(fr[...,None].astype('f4'),5); n=small(rng.normal(0,1,(H,H,1)),1.2)*22; t[...,:3]=t[...,:3]*(1-k)+(np.array([38,27,20])+n)*k
        b=(xx<832); pu=(b&(t[...,2]>t[...,1]*1.35)&(t[...,2]>50))[...,None]; gr=t[...,:3].mean(-1,keepdims=True); t[...,:3]=np.where(pu,np.minimum(gr*np.array([1.5,1.68,1.95]),250),t[...,:3])
        cloth=(b&(t[...,:3].max(-1)<85))[...,None]&~pu; low=soft(np.where(cloth,gr,0),14)/np.maximum(soft(cloth.astype('f4'),14),.05); weave=small(rng.normal(0,1,(H,H,1)),.8)*3; t[...,:3]=np.where(cloth,(low*.75+gr*.25)*np.array([1.12,1.2,1.42])+weave,t[...,:3])  # anthracite uni
    else:
        hair=(ok&(t[...,:3].max(-1)<90))[...,None]; hk=small(hair.astype('f4'),1.5); t[...,:3]*=1+hk*np.array([.42,.36,.33])
        def bands(ax,per):
            C=np.ones((H,H,3),np.float32); z=per/74
            for (of,wd),c in zip(((6,13),(30,4),(42,14),(64,3)),((.86,.9,.96),(.6,.67,.82),(.82,.93,.92),(.62,.7,.84))): C*=np.where((((ax%per)>=of*z)&((ax%per)<(of+wd)*z))[...,None],np.array(c),1)
            return C
        v=t[...,:3].max(-1); cl=((xx<832)&(v>75)&(v-t[...,:3].min(-1)<30))[...,None]; t[...,:3]=np.where(cl,t[...,:3]*bands(xx,74)*bands(yy,150)*1.02,t[...,:3])
    t[...,:3]=t[...,:3]*(1-m)+ph*m+m*small(rng.normal(0,1,(H,H,1)),.8)*(3 if code=='m030' else 0)
    if code=='m031': t[...,0]-=np.clip(t[...,0]-t[...,1]*1.38,0,40)*.55*(m[...,0]>0); g2=((ok&(xx>=832))|hands)[...,None]; t[...,:3]=np.where(g2,255*(t[...,:3].clip(0,255)/255)**1.22*np.array([1,.985,.95]),t[...,:3])  # rougeurs et surexposition du flash
    else:  # col ouvert : la peau en haut, puis la patte de la chemise et ses boutons
        z,x=pos[...,2],pos[...,0]; tie=ok&(xx<832)&(t0<70)&(np.abs(x)<.034)&(z<1.5)&(z>1.1)&(pos[...,1]<-.05); tie=small(tie[...,None].astype('f4'),2.5); tie=np.clip(tie*2.2,0,1)
        shirt=np.median(t[(t[...,2]>t[...,0]*1.15)&(t[...,2]>185)&(xx<832)][:,:3],0); throat=(ph*a).sum((0,1))/a.sum()*np.array([.84,.76,.7]); v=(1-sm(1.438,1.446,z-np.abs(x)*1.1))[...,None]
        c=throat*(1-v)+shirt*v*(1-.22*np.exp(-((x-.011)/.0012)**2)-.1*np.exp(-((x+.011)/.0012)**2))[...,None]*(1-.18*np.exp(-((z-1.434)/.006)**2))[...,None]
        for bz in (1.40,1.315,1.23): q=np.hypot(x,z-bz)[...,None]; c=np.where(q<.0055,np.array([236,240,246])*(.75+.25*(q<.0042)),c)
        t[...,:3]=t[...,:3]*(1-tie)+c*tie
    save(t,code,r); print(code,'ok',float(m.mean()))
