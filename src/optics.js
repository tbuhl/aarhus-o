import * as T from 'three'
import {scene} from './geometry.js'

// A second camera supplies the image on the curved-looking eyepiece.
// Screen magnification accounts for how much of the frame the glass occupies.
export function optics(){
 const target=new T.WebGLRenderTarget(832,832,{type:T.HalfFloatType,samples:2})
 const camera=new T.PerspectiveCamera(20,1,.115,3700)
 const glass=new T.ShaderMaterial({
   uniforms:{picture:{value:target.texture},blend:{value:0}},
   vertexShader:`varying vec2 coord;
    void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 coord;uniform sampler2D picture;uniform float blend;
   void main(){
     vec2 q=coord*2.-1.;
     float d=length(q);
     vec2 sampleUv=.5+.5*q*(.988+.012*d*d);
     vec3 col=texture2D(picture,sampleUv).rgb*vec3(.94,1.,1.02);
     vec2 ab=abs(q);
     float aa=max(.0004,fwidth(q.x)*.5);
     float width=.0019+.009*smoothstep(.62,.65,d);
     float lines=1.-smoothstep(width-aa,width+aa,min(ab.x,ab.y));
     float tick=abs(fract(max(ab.x,ab.y)*7.+.5)-.5)/7.;
     if(d<.63&&d>.08&&min(ab.x,ab.y)<.022)lines=max(lines,1.-smoothstep(.002-aa,.002+aa,tick));
     col=mix(col,vec3(.001),lines);
     col+=vec3(1.,.049,.01)*(1.-smoothstep(.004,.01,d));
     col*=1.-.86*smoothstep(.78,1.,d);
     vec3 coat=vec3(.011,.026,.03)+vec3(.042,.083,.086)*smoothstep(.25,.72,q.y-q.x*.48);
     gl_FragColor=vec4(mix(coat,col,blend)+vec3(.02,.045,.059)*pow(max(0.,q.y*.7-q.x*.66),9.),1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`
 })
 const lens=new T.Mesh(new T.CircleGeometry(.0338,80),glass)
 lens.position.z=.133
 const dot=new T.Mesh(new T.PlaneGeometry(.044,.045),new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   vertexShader:`varying vec2 q;
    void main(){q=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 q;
   void main(){
     float d=length(q);
     float aa=max(.002,fwidth(d)*.7);
     float hotspot=1.-smoothstep(.024-aa,.024+aa,d);
     float halo=exp(-d*d*295.);
     vec3 coating=vec3(.13,.41,.42);
     vec3 red=mix(vec3(.94,.018,.006),vec3(1.,.165,.04),1.-smoothstep(0.,.019,d));
     gl_FragColor=vec4(mix(coating,red,max(hotspot,smoothstep(.04,.52,halo))),min(1.,.068+halo*.58+hotspot));
   }`
 }))
 dot.position.set(0,.003,.018)
 function update(renderer,view,aim,enabled,eye){
   dot.visible=aim>.25
   glass.uniforms.blend.value=T.MathUtils.smoothstep(aim,.52,.94)
   if(!enabled||aim<.52)return
   const frame=.0338/(.103*Math.tan(eye.fov*Math.PI/360))
   camera.position.copy(view.position);camera.quaternion.copy(view.quaternion)
   camera.fov=360/Math.PI*Math.atan(Math.tan(view.fov*Math.PI/360)*frame/4)
   camera.updateProjectionMatrix()
   const previous=renderer.getRenderTarget()
   renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(previous)
 }
 return {lens,dot,update,camera}
}
