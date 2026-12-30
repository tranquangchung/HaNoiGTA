"""bay_do.py: collider tops against the drawn tops, seen from straight above (walls in the air = collider much higher than anything drawn)."""
import os, json
async def run(g):
    await g.js("window.__run=false;GH.story.debug.load({introSeen:true,done:['ch1m1'],cardSeen:[1]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60);for(let i=0;i<2;i++)__render()};ST(30);GH.player.detachVehicle();1")
    await g.js("""(()=>{const T=GH.THREE||window.THREE;window.HM=(cx,cz)=>{GH.player.teleport(cx,cz,0);ST(12);const N=200,R=100,rt=new T.WebGLRenderTarget(N,N,{type:T.FloatType}),cam=new T.OrthographicCamera(-R,R,R,-R,1,400);cam.position.set(cx,300,cz);cam.up.set(0,0,-1);cam.lookAt(cx,0,cz);cam.updateMatrixWorld(true);
      const mat=new T.ShaderMaterial({side:2,vertexShader:'varying float h;void main(){vec4 p=vec4(position,1.);\\n#ifdef USE_INSTANCING\\np=instanceMatrix*p;\\n#endif\\np=modelMatrix*p;h=p.y;gl_Position=projectionMatrix*viewMatrix*p;}',fragmentShader:'varying float h;void main(){gl_FragColor=vec4(h,0.,0.,1.);}'});
      const hid=[];GH.scene.traverse(o=>{if((o.isSprite||o.isPoints||o.isLine||o.isSkinnedMesh||(o.isMesh&&o.material&&o.material.transparent&&o.material.opacity<.05))&&o.visible){o.visible=false;hid.push(o)}});
      const r=GH.renderer,f=GH.scene.fog,b=GH.scene.background,sh=r.shadowMap.enabled;GH.scene.background=null;GH.scene.overrideMaterial=mat;r.shadowMap.needsUpdate=false;r.setRenderTarget(rt);r.setClearColor(0,1);r.clear();r.render(GH.scene,cam);const a=new Float32Array(N*N*4);r.readRenderTargetPixels(rt,0,0,N,N,a);r.setRenderTarget(null);GH.scene.overrideMaterial=null;GH.scene.background=b;hid.forEach(o=>o.visible=true);rt.dispose();
      const at=(x,z)=>{const i=Math.floor(x-cx+R),j=Math.floor(R-(z-cz));return i<0||j<0||i>=N||j>=N?null:a[(j*N+i)*4]};
      const out=[],seen=new Set();let n=0;for(const k of GH.city.colliders.query(cx,cz,98)){if(seen.has(k)||k.maxy<8||k.minx<cx-98||k.maxx>cx+98||k.minz<cz-98||k.maxz>cz+98)continue;seen.add(k);n++;let m=-9;for(let x=k.minx-1;x<=k.maxx+1;x+=.7)for(let z=k.minz-1;z<=k.maxz+1;z+=.7){const v=at(x,z);if(v!==null&&v<290)m=Math.max(m,v)}if(k.maxy-m>2.5)out.push([k.name||'?',Math.round(k.maxy),Math.round(m),Math.round((k.minx+k.maxx)/2),Math.round((k.minz+k.maxz)/2),Math.round(k.maxx-k.minx),Math.round(k.maxz-k.minz)])}return [n,out]}})();1""")
    P = json.loads(os.environ['P'])
    for x, z in P:
        print('KQ', x, z, await g.js("(()=>{const r=HM(%d,%d);return JSON.stringify([r[0],r[1].length,r[1].slice(0,12)])})()" % (x, z)))
