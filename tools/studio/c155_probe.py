# code155: probe the raw ban_tai.glb bbox as three.js sees it (round-2 blob fix)
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    r = await g.js("""(async()=>{const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
      const gl=await new GLTFLoader().loadAsync('models/ban_tai.glb');
      const T=window.GH.THREE, out=[];
      const bb=new T.Box3().setFromObject(gl.scene); out.push(['scene',bb.min.toArray().map(v=>+v.toFixed(1)),bb.max.toArray().map(v=>+v.toFixed(1))]);
      gl.scene.traverse(o=>{if(o.isMesh){const b=o.geometry.boundingBox;if(!b)o.geometry.computeBoundingBox();
        out.push([o.name||'mesh',o.geometry.attributes.position.count,b.min.toArray().map(v=>+v.toFixed(1)),b.max.toArray().map(v=>+v.toFixed(1)),o.material.type,o.material.emissive?o.material.emissive.getHexString():'-',o.material.metalness,o.material.roughness]);}});
      return out})()""")
    print('PROBE', r)