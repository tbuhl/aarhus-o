import * as T from 'three'
import {scene} from './geometry.js'

// Filter only the scenery pass. The hands, sight housing and magnified lens
// are composited afterwards at native resolution.
export function focusPass(){
 const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType})
 const screen=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,2)
 const size=new T.Vector2()
 const material=new T.ShaderMaterial({
   depthWrite:false,depthTest:false,
   uniforms:{picture:{value:target.texture},aspect:{value:1},strength:{value:0},reflex:{value:false}},
   vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`varying vec2 v;uniform sampler2D picture;uniform float aspect,strength;uniform bool reflex;
    void main(){
      vec2 p=(v-.5)*vec2(aspect,1.);
      float mask=reflex?smoothstep(.08,.14,max(abs(p.x),abs(p.y))):smoothstep(.275,.375,length(p));
      float f=strength*mask;
      vec2 scale=vec2(1./aspect,1.)*f*(.008+.004*length(p));
      vec3 col=texture2D(picture,v).rgb;
      float w=1.;
      for(int i=1;i<=27;i++){
        float k=float(i),theta=k*2.399963;
        float weight=1.-k/31.;
        col+=weight*texture2D(picture,v+scale*vec2(cos(theta),sin(theta))*sqrt(k/27.)).rgb;
        w+=weight;
      }
      gl_FragColor=vec4(col/w*(1.-f*(.17+.19*length(p))),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 })
 screen.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
 return (renderer,camera,state)=>{
   if(!state.active||!state.optic||state.aim<.15){renderer.render(scene,camera);return}
   renderer.getDrawingBufferSize(size)
   target.setSize(Math.ceil(size.x*.75),Math.ceil(size.y*.75))
   const u=material.uniforms
   u.strength.value=T.MathUtils.smoothstep(state.aim,.15,.98)
   u.aspect.value=camera.aspect;u.reflex.value=state.optic===10
   renderer.setRenderTarget(target);renderer.render(scene,camera)
   renderer.setRenderTarget(null);renderer.render(screen,eye)
 }
}
