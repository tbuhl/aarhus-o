from osm import *
import matplotlib.pyplot as plt
from collections import Counter
fig,ax=plt.subplots(figsize=(16,14))
for k,(p,t) in ways.items():
    if len(p)<2:continue
    x,y=zip(*p)
    l=LineString(p)
    if t.get('natural')=='coastline':
        ax.plot(x,y,'b',lw=1.5)
        print(k,p[:1],p[-1:],l.is_ring,l.is_ccw if False else '')
    if 'building' in t:
        ax.fill(x,y,color='grey',alpha=.5)
        if l.length>120 and l.centroid.x>-450 and -550<l.centroid.y<500:ax.text(*l.centroid.coords[0],k[-4:],fontsize=7)
    if 'building:part' in t:
        ax.plot(x,y,color='orange',lw=.8)
        if l.centroid.x>-350:ax.text(*l.centroid.coords[0],t.get('building:levels','?'),fontsize=6,color='r')
    if 'highway' in t and 'tunnel' not in t:ax.plot(x,y,color='black' if t['highway'] not in ['footway','path','cycleway'] else 'green',lw=.45 if 'bridge' not in t else 3)
    if t.get('man_made')=='pier':ax.plot(x,y,color='brown',lw=1.3)
    if t.get('leisure')=='swimming_pool':ax.fill(x,y,color='cyan')
for p,t in points:
    if t.get('natural')=='tree':ax.plot(*p,'go',ms=2)
ax.set(xlim=(-430,560),ylim=(530,-540),aspect='equal',xticks=range(-400,560,50),yticks=range(-500,530,50))
ax.grid(alpha=.2)
fig.tight_layout()
plt.savefig('survey.png',dpi=115)
print(Counter(t.get('highway') for p,t in ways.values()),Counter(t.get('natural') for p,t in points))

