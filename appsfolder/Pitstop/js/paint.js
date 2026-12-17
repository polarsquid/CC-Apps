// Gouache pass: renders the scene to a texture, then repaints it.
// Kuwahara smoothing gives flat, brushy colour fields; depth edges add a
// faint pencil line on near objects; distance and the frame edge dissolve
// into paper with ragged, granulated wash edges.
import * as THREE from 'three';

const vert = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

const frag = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor; uniform sampler2D tDepth;
uniform vec2 res; uniform float near; uniform float far; uniform float time;
uniform vec3 paper; uniform float radius; uniform float focus; uniform vec2 dissolve;

float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.03; a*=.5; } return v; }
float lin(float d){ float z=d*2.-1.; return 2.*near*far/(far+near-z*(far-near)); }
float depthAt(vec2 uv){ return lin(texture2D(tDepth,uv).r); }

vec3 kuwahara(vec2 uv, int r){
  vec2 px=1./res;
  vec3 m[4]; vec3 s[4];
  for(int k=0;k<4;k++){ m[k]=vec3(0.); s[k]=vec3(0.); }
  float n=0.;
  for(int j=0;j<=4;j++){ for(int i=0;i<=4;i++){
    if(i>r||j>r) continue;
    vec2 o=vec2(float(i),float(j))*px;
    vec3 a=texture2D(tColor,uv+vec2(-o.x,-o.y)).rgb; m[0]+=a; s[0]+=a*a;
    vec3 b=texture2D(tColor,uv+vec2( o.x,-o.y)).rgb; m[1]+=b; s[1]+=b*b;
    vec3 c=texture2D(tColor,uv+vec2( o.x, o.y)).rgb; m[2]+=c; s[2]+=c*c;
    vec3 d=texture2D(tColor,uv+vec2(-o.x, o.y)).rgb; m[3]+=d; s[3]+=d*d;
    n+=1.;
  }}
  vec3 best=m[0]/n; float bv=1e9;
  for(int k=0;k<4;k++){ vec3 mu=m[k]/n; vec3 v=abs(s[k]/n-mu*mu); float t=v.r+v.g+v.b; if(t<bv){bv=t;best=mu;} }
  return best;
}

void main(){
  vec2 uv=vUv;
  // hand wobble
  vec2 w=vec2(fbm(uv*7.+3.1),fbm(uv*7.+9.7))-.5;
  vec2 uvw=uv+w*0.0022;
  float raw=texture2D(tDepth,uvw).r; float isSky=step(.99999,raw);
  float d=depthAt(uvw);
  float farK=smoothstep(focus*1.6, focus*14., d)*(1.-isSky);           // 0 on the station, 1 in the distance
  int r=int(radius+farK*1.5+.5);
  vec3 col=kuwahara(uvw,r);

  // pencil edges from depth discontinuities, only on near things
  vec2 px=1./res;
  float dl=depthAt(uvw-vec2(px.x,0.)), dr=depthAt(uvw+vec2(px.x,0.)), du=depthAt(uvw+vec2(0.,px.y)), dd=depthAt(uvw-vec2(0.,px.y));
  float e=abs(dl+dr-2.*d)+abs(du+dd-2.*d);
  e=smoothstep(.04*d,.18*d,e)*(1.-farK)*(1.-smoothstep(focus*2.,focus*3.5,d));
  col=mix(col,col*vec3(.55,.45,.42),e*.55);

  // gouache body: slight value flattening + warm lift of shadows
  float l=dot(col,vec3(.299,.587,.114));
  col=mix(col, col+vec3(.035,.02,.045)*(1.-l), .8);

  // distance becomes wash: desaturate and lean toward paper
  col=mix(col, mix(vec3(dot(col,vec3(.333))),col,.8), farK*.45);

  // dissolve the frame edge into paper
  vec2 a=(uv-.5)*vec2(res.x/res.y,1.);
  float vig=length(a*vec2(.78,1.15));
  float n=fbm(uv*vec2(3.,4.)+1.7)*.55+fbm(uv*14.)*.18;
  float sky=smoothstep(.78,1.08,uv.y+ n*.2-.06);              // top of the sky fades out
  float m=smoothstep(dissolve.x,dissolve.y,vig+n*.32-.12)+sky*.85;
  m=clamp(m,0.,1.);
  float rim=smoothstep(.0,.12,m)*(1.-smoothstep(.12,.32,m));   // pigment pooling at the wash edge
  col*=1.-rim*.09;
  col=mix(col,paper,m);

  // paper grain and granulation
  float g=hash(floor(uv*res*.7)+fract(time*0.))-.5;
  float fib=fbm(uv*res/90.)-.5;
  col+=g*.035+fib*.05;
  col*=1.-(1.-m)*fib*.05;

  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`;

export class Painter {
  constructor(renderer, paper) {
    this.r = renderer;
    this.rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 0 });
    this.rt.depthTexture = new THREE.DepthTexture(2, 2);
    this.rt.depthTexture.type = THREE.UnsignedIntType;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag,
      uniforms: {
        tColor: { value: this.rt.texture }, tDepth: { value: this.rt.depthTexture },
        res: { value: new THREE.Vector2(2, 2) }, near: { value: .5 }, far: { value: 2000 }, time: { value: 0 },
        paper: { value: new THREE.Color(paper) }, radius: { value: 3 }, focus: { value: 30 }, dissolve: { value: new THREE.Vector2(.5, .92) }
      },
      depthTest: false, depthWrite: false
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.qs = new THREE.Scene(); this.qs.add(this.quad);
    this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  setSize(w, h, dpr) {
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    this.rt.setSize(W, H);
    this.mat.uniforms.res.value.set(W, H);
    this.mat.uniforms.radius.value = Math.max(2, Math.round(2.2 * dpr));
  }
  render(scene, cam, t) {
    const u = this.mat.uniforms;
    u.near.value = cam.near; u.far.value = cam.far; u.time.value = t;
    this.r.setRenderTarget(this.rt); this.r.render(scene, cam);
    this.r.setRenderTarget(null); this.r.render(this.qs, this.qc);
  }
}
