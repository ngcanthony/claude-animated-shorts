"""Extend a background plate (public/meadow/plates/<name>.webp) outward so portrait shots never show the blurred fill:
  plate_outpaint.py NAME 9:16|1:1 [gen]   (gen = only generate, for running several in parallel; then rerun without it)
Pads the plate onto a bigger magenta canvas, has the image model paint the border as more of the same scene, pastes the
original back exactly (feathered), and remaps every still's plate box in art.json."""
import sys, json, subprocess, os
from PIL import Image, ImageFilter
import numpy as np
PUB='/Users/anthonyng/Documents/GitHub/claude-fitness-shorts/templates/explainer/public'
G='/Users/anthonyng/Documents/GitHub/claude-fitness-shorts/templates/scripts/imagegen.py'
name, aspect = sys.argv[1], sys.argv[2]          # plate file stem, target aspect "9:16" / "1:1"
src=f'{PUB}/meadow/plates/{name}.webp'
if not os.path.exists(f'{name}_orig.webp'): Image.open(src).save(f'{name}_orig.webp', lossless=True)
im=Image.open(f'{name}_orig.webp').convert('RGB'); w,h=im.size
aw,ah=map(int,aspect.split(':'))
# new canvas: at least 1.6x the height (floor toward camera + ceiling) and 1.5x the width, at the target aspect
NH=max(int(h*1.6), int(w*1.5*ah/aw)); NW=int(NH*aw/ah)
ox,oy=(NW-w)//2,(NH-h)//2
pad=Image.new('RGB',(NW,NH),(255,0,255)); pad.paste(im,(ox,oy)); pad.save(f'{name}_pad.png')
prompt=("Outpaint this picture. The flat magenta border is empty canvas: paint it as the continuation of the same scene, "
 "so the whole image is one seamless picture from the same camera and perspective: the same wooden plank floor continues "
 "toward the viewer at the bottom (planks getting wider as they come closer), the same barn walls, timber posts, beams and "
 "doors continue at the sides and top. Keep the centre picture exactly as it is. Same hand-painted Japanese animated-film "
 "background style, same warm afternoon light and colours. No people, no equipment, no text, no magenta left anywhere.")
os.path.exists(f'{name}_out.png') or subprocess.run(['python3','-E',G,prompt,f'{name}_out.png','--ref',f'{name}_pad.png','--aspect',aspect,'--size','2K'],check=True,capture_output=True)
if len(sys.argv)>3: sys.exit(0)
out=Image.open(f'{name}_out.png').convert('RGB').resize((NW,NH),Image.LANCZOS)
# put the original centre back exactly, feathered over the outer 4 %
m=Image.new('L',(w,h),255); f=int(0.04*min(w,h))
m=Image.fromarray((np.minimum.reduce([np.clip(np.arange(w)[None,:]/f,0,1)*np.ones((h,1)),np.clip((w-1-np.arange(w))[None,:]/f,0,1)*np.ones((h,1)),
   np.clip(np.arange(h)[:,None]/f,0,1)*np.ones((1,w)),np.clip((h-1-np.arange(h))[:,None]/f,0,1)*np.ones((1,w))])*255).astype(np.uint8))
out.paste(im,(ox,oy),m)
mag=((np.asarray(out)[...,0]>200)&(np.asarray(out)[...,1]<80)&(np.asarray(out)[...,2]>200)).mean()
out.save(src, quality=90)
# remap every still's plate box into the bigger canvas
j=json.load(open(f'{PUB}/meadow/art.json')); n=0
for k,e in j.items():
    p=e.get('plate')
    if p and p['src']==f'meadow/plates/{name}.webp':
        if 'orig' not in p: p['orig']={'box':p['box'],'aspect':p['aspect']}
        b=p['orig']['box']
        p['box']=[round((ox+b[0]*w)/NW,4),round((oy+b[1]*h)/NH,4),round((ox+b[2]*w)/NW,4),round((oy+b[3]*h)/NH,4)]
        p['aspect']=round(NW/NH,4); n+=1
json.dump(j,open(f'{PUB}/meadow/art.json','w'),indent=1)
print(name,(w,h),'->',(NW,NH),'stills',n,'magenta left %.3f%%'%(mag*100))
