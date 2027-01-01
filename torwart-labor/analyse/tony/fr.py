import cv2
P='/home/claude/tf/tony/'
def stream(c,t0=0,t1=999):
    v=cv2.VideoCapture(f'{P}{c}.mp4')
    while True:
        ok,f=v.read()
        if not ok: break
        t=v.get(cv2.CAP_PROP_POS_MSEC)/1000
        if t<t0: continue
        if t>t1: break
        if f.shape[0]>f.shape[1]: f=cv2.rotate(f,cv2.ROTATE_90_COUNTERCLOCKWISE)
        yield t,f
