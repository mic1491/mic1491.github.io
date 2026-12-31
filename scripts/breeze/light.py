# 產生：env.png（紅＝天空、綠＝遠景，不受燈照）和 lamps-off.webp（同一張圖的「燈關著」小塊，白天用）
import cv2,numpy as np,sys
im=cv2.imread(sys.argv[1]);H,W=im.shape[:2];hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV);h,s,v=cv2.split(hsv)
def poly(*ps):
    m=np.zeros((H,W),np.uint8)
    for p in ps: cv2.fillPoly(m,[np.array(p,np.int32)],255)
    return m
# 天空：又亮又藍；白雲：只在有雲的幾塊找。車、篷布、柱子都是暖色，不會被選到
yy0,xx0=np.mgrid[0:H,0:W]
area=poly([(0,0),(420,0),(330,18),(190,60),(120,98),(0,130)],[(480,0),(1536,0),(1536,600),(764,600),(764,246),(690,215),(590,170),(590,150),(1330,60),(1010,86),(760,78),(560,28)],[(575,175),(764,240),(764,600),(668,600),(662,430),(632,300)])>0
banner=poly([(776,264),(880,270),(990,269),(1100,262),(1190,252),(1290,237),(1295,240),(1303,428),(1298,434),(1190,441),(990,441),(774,435),(770,430)])>0
canopy=poly([(570,60),(760,94),(1010,98),(1330,72),(1470,200),(1310,205),(1000,226),(780,234),(610,180)])>0
lantern=poly([(1300,60),(1395,60),(1395,275),(1300,275)])>0
props=poly([(1010,455),(1330,455),(1330,600),(1010,600)])>0
clouds=poly([(1420,50),(1536,50),(1536,140),(1420,140)],[(1312,295),(1482,295),(1482,362),(1312,362)],[(676,355),(752,355),(752,402),(676,402)])>0
blue=(h>=86)&(h<=118)
sky=((blue&(s>=12)&(v>=232))|(clouds&(v>=238)&(s<30)&~((xx0>1484)&(xx0<1508)&(yy0>210))))&(yy0<425)&area&~banner&~canopy
sky|=lantern&blue&(s>60)&(v>235)&~canopy
sky=cv2.morphologyEx(sky.astype(np.uint8)*255,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))
n,l,st,_=cv2.connectedComponentsWithStats(sky)
for k in range(1,n):
    if st[k,4]<25: sky[l==k]=0
# 遠景：樹葉、樹幹、山、湖（咖啡器具那塊只挑水和山的顏色）
scen=area&~banner&~canopy&~lantern&(sky==0)&(yy0<596)&(h>=23)&(h<=118)&(s>30)&(v>85)&(~props|((s>45)&(v>125)&(h>27)))
trunk=poly([(580,182),(752,238),(752,425),(655,430),(640,300)])>0
scen|=trunk&(sky==0)&(h>=10)&(s>60)&(v>70)&(xx0>600+(yy0-180)*.27)
scen=cv2.morphologyEx(scen.astype(np.uint8)*255,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
# 物體邊緣半藍不藍的細邊往外多收一點
b,g_,r_=[im[:,:,k].astype(int) for k in range(3)]
edge=((b-r_>8)|(g_-r_>12))&(v>90)&~banner&(~props|(s>45)&(v>125))&(yy0<596)
near=cv2.dilate(np.maximum(sky,scen),np.ones((9,9),np.uint8))>0
up=cv2.dilate(sky,np.ones((9,9),np.uint8))>0
add=near&edge&(sky==0)&(scen==0);sky[add&up]=255;scen[add&~up]=255
scen[sky>0]=0
env=cv2.merge([np.zeros_like(sky),cv2.GaussianBlur(scen,(5,5),0),cv2.GaussianBlur(sky,(3,3),0)]);cv2.imwrite('env.png',env,[cv2.IMWRITE_PNG_COMPRESSION,9])
# 關燈
off=im.copy();yy,xx=np.mgrid[0:H,0:W].astype(np.float32);bulbs=[(730,217),(884,203),(1049,177),(1199,146)]
m=np.zeros((H,W),np.uint8)
for x,y in bulbs: m[((xx-x)**2+(yy-y)**2<46**2)&(v>150)&(h<35)&(h>8)]=255
sock=(v<140).astype(np.uint8)*255;m[cv2.dilate(sock,np.ones((3,3)))>0]=0
f=off.astype(np.float32)
for x,y in bulbs:  # 用周圍篷布的顏色蓋掉光暈
    ring=((xx-x)**2+(yy-y)**2>48**2)&((xx-x)**2+(yy-y)**2<60**2)&(v>200)&(h<22)&(s>70)
    c=np.stack([xx[ring],yy[ring],np.ones(ring.sum())],1);k,*_=np.linalg.lstsq(c,im[ring].astype(np.float32),rcond=None)
    d=np.hypot(xx-x,yy-y);a=np.clip((47-d)/12,0,1)*(cv2.GaussianBlur(m,(3,3),0)/255.);p=np.stack([xx,yy,np.ones_like(xx)],2)@k
    f=f*(1-a[...,None])+p*a[...,None]
    g=np.clip(18.5-d,0,1)*(sock==0);r=np.clip(d/18,0,1)[...,None];glass=np.array([222,232,236.])*(1-r**3)+np.array([150,168,180.])*r**3
    hi=np.exp(-((xx-x+6)**2+(yy-y+5)**2)/22.)[...,None]*28;f=f*(1-g[...,None]*.92)+(glass+hi)*g[...,None]*.92
gl=cv2.GaussianBlur((poly([(1312,168),(1372,168),(1378,215),(1366,240),(1318,240),(1304,215)])>0).astype(np.float32),(5,5),0)*(v>120)
lum=(im@np.array([.114,.587,.299])).astype(np.float32);t=(np.stack([lum*.86+12,lum*.86+8,lum*.84+4],2)-20)
f=f*(1-gl[...,None])+t*gl[...,None]
# 提燈外圍光暈、車內燈
q=np.hypot((xx-369)/62,(yy-208)/26);e=np.exp(-np.clip(q-.35,0,9)**2*2.2)*np.clip((yy-176)/14,0,1);br=cv2.GaussianBlur(im,(0,0),1).astype(np.float32)@np.array([.114,.587,.299],np.float32);br=np.stack([np.minimum(br,96)*k for k in(.72,.98,1.3)],2);f=f*(1-e[...,None])+br*e[...,None]
e=np.clip((1-np.hypot((xx-369)/29,(yy-206)/8))*6,0,1);f=f*(1-e[...,None])+np.array([176,192,200.])*e[...,None]
off=np.clip(f,0,255).astype(np.uint8)
cv2.imwrite('/tmp/off.png',off);x0,y0,x1,y1=320,110,1408,290
cv2.imwrite('lamps-off.webp',off[y0:y1,x0:x1],[cv2.IMWRITE_WEBP_QUALITY,92])
v1=cv2.resize(cv2.addWeighted(im,.4,cv2.merge([np.zeros_like(sky),env[:,:,1],env[:,:,2]]),.8,0),(1100,733));z=cv2.resize(off[90:290,640:1390],(1100,293));w=cv2.resize(off[150:260,300:500],(500,275))
o=np.zeros((733+300+280,1100,3),np.uint8);o[:733]=v1;o[733:1026]=z;o[1033:1308,:500]=w;cv2.imwrite('/tmp/lv.png',o)
