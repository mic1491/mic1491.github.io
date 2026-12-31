# 產生會動區域的遮罩：紅＝葉子、綠＝沒用到、藍＝雲和天空。只用來決定哪裡能動，不改原圖
import cv2,numpy as np
im=cv2.imread('/tmp/camp2.png');H,W=im.shape[:2];hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV);h,s,v=cv2.split(hsv)
def poly(*ps):
    m=np.zeros((H,W),np.uint8)
    for p in ps: cv2.fillPoly(m,[np.array(p,np.int32)],255)
    return m
def soft(m,close,er,bl):
    m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((close,close),np.uint8));m=cv2.erode(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(er,er)));return cv2.GaussianBlur(m,(bl,bl),0)
green=((h>22)&(h<75)&(s>70)&(v>90)).astype(np.uint8)*255
leaf=cv2.bitwise_and(green,poly([(0,0),(400,0),(330,14),(170,60),(0,118)],[(500,0),(1035,0),(1035,45),(950,70),(760,66),(600,22)],[(590,190),(760,235),(762,400),(690,400),(650,330),(600,250)],[(684,500),(762,515),(762,600),(690,600)],[(1378,535),(1482,535),(1482,600),(1390,600)],[(1510,540),(1536,540),(1536,600),(1510,600)]))
leaf=soft(leaf,9,11,25)
sky=(((h>90)&(h<112)&(s<210)&(v>200))|((s<40)&(v>225))).astype(np.uint8)*255
sk=cv2.bitwise_and(sky,poly([(1385,0),(1536,0),(1536,205),(1500,180),(1385,60)],[(1040,0),(1340,0),(1330,44),(1040,62)],[(1312,225),(1480,225),(1480,372),(1400,395),(1312,440)],[(672,330),(752,330),(752,425),(672,425)],[(1512,215),(1536,215),(1536,370),(1512,365)])); sk=soft(sk,15,25,45)
g=np.zeros_like(leaf)  # 人物不動：整塊推頭髮看起來像果凍，作者不喜歡
m=cv2.merge([sk,g,leaf]); m=cv2.resize(m,(768,512),interpolation=cv2.INTER_AREA); cv2.imwrite('motion-mask.png',m,[cv2.IMWRITE_PNG_COMPRESSION,9])
cv2.imwrite('view.png',cv2.resize(cv2.addWeighted(im,.45,cv2.merge([sk,g,leaf]),.8,0),(1152,768)))
