// Faceted trefoil made of 2,880 individually animated tetrahedra and 560 orbiting crystals.
#include <metal_stdlib>
using namespace metal;
struct Params {float t;int stage;float cam[6];};
struct V { float4 p [[position]];float3 eye,norm,bar;float k;};
constant float tau=6.2831853, ratio=1920./1080.;
float noise(uint i){i^=i>>16; i*=0x7feb352du; i^=i>>15; i*=0x846ca68bu; i^=i>>16;return float(i)/4294967296.;}
float2 rot(float2 p,float a){return cos(a)*p+sin(a)*float2(-p.y,p.x);}
float3 spine(float u){return float3(1.52*cos(u*2)+.83*cos(u),1.52*sin(u*2)-.83*sin(u),1.14*sin(u*3));}
float3 band(float u,float v){
 float3 axis=normalize(spine(u+.001)-spine(u-.001)), side=normalize(cross(axis,float3(0,0,1))),up=cross(axis,side);
 return spine(u)+(.555+.10*sin(3*u))*(cos(v+u)*side+sin(v+u)*up);
}
vertex V geometry(constant Params &f[[buffer(0)]],uint v[[vertex_id]],uint i[[instance_id]]){
 float t=max(0.,f.t);bool outer=i>=2880;
 float r=noise(i),s=noise(i+9044),h=noise(i+16005),k=noise(i+30799);
 float u=(i/24)*tau/120,j=(i%24/2)*tau/12,w=tau/120,q=tau/12;
 float3 a=band(u,j),b=band(u+w,j),c=band(u,j+q);
 if(i%2){a=band(u+w,j+q);float3 z=b;b=c;c=z;}
 float3 cen=(a+b+c)/3;
 float3 d=mix(cen,spine(u+w*.5),.21+.26*h);
 float3 offset=normalize(cen-spine(u+w*.5));
 if(outer){
   float angle=r*tau+t*(.15+.14*h);
   cen=float3(cos(angle)*(3.+s*3.),sin(angle)*(3.+s*2.5),6*h-3);
   float l=.015+.17*pow(k,4.);
   a=cen+float3(l,0,0);b=cen+float3(0,l*.65,0);c=cen+float3(-l*.3,-l,0);d=cen+float3(0,0,l);
 }
 float pulse=smoothstep(2.65,4.8,t)-smoothstep(6.0,7.2,t)+smoothstep(19.4,20.5,t)-smoothstep(22.1,24.8,t);
 float burst=(1.-smoothstep(-1.,1.5,t))*.25+pulse*.94+smoothstep(7.,10.,t)-smoothstep(18.,20.,t);
 float3 vel=float3(r-.5,s-.5,h-.5);
 if(!outer){
   cen+=offset*(k*.023+burst*.54);
   cen+=burst*vel*(2.+k*2.6);
 }else cen+=burst*vel;
 float3 center=outer?(a-float3(.015+.17*pow(k,4.),0,0)):(a+b+c)/3;
 float3 pts[4]={a,b,c,d};
 const int sides[12]={0,1,2,0,3,1,2,3,0,1,3,2};
 int side=v/3*3;
 float3 p=(pts[sides[v]]-center)*(.984-.08*burst);
 float3 n=normalize(cross(pts[sides[side+1]]-pts[sides[side]],pts[sides[side+2]]-pts[sides[side]]));
 float spin=outer?r*47.+t*1.1:burst*6.+(s-.5)*.058;
 p.xz=rot(p.xz,spin*s);n.xz=rot(n.xz,spin*s);p.xy=rot(p.xy,spin*h);n.xy=rot(n.xy,spin*h);
 p+=cen;
 float rush=smoothstep(3.25,5.3,t)+smoothstep(5.9,7.5,t)+smoothstep(19.4,21.8,t)+smoothstep(22.7,24.8,t);
 float ax=t*.45+1.57*rush-.72,ay=t*.28-.4+2.2*rush,az=-t*.16-2.35*rush-.3;
 p.yz=rot(p.yz,ax);n.yz=rot(n.yz,ax);p.xz=rot(p.xz,ay);n.xz=rot(n.xz,ay);p.xy=rot(p.xy,az);n.xy=rot(n.xy,az);
 float depth=9.-smoothstep(0.,3.9,t)*.82-3.05*pulse+smoothstep(22.,25.5,t)*1.9+smoothstep(24.,30.,t)*.57;
 float dx=.76-.76*smoothstep(2.8,4.5,t)+.8*smoothstep(22.25,25.,t);
 if(f.t<0)dx=0.;
 p.z-=depth;
 float2 clip=p.xy*2.26+float2(-p.z*dx,0);
 float3 bar=0;bar[v%3]=1.;
 return {float4(clip.x/ratio,clip.y,-p.z-.2,-p.z),p,n,bar,k};
}
vertex float4 screen(uint v[[vertex_id]]){
 return float4(v==1?3.:-1.,v==2?3.:-1.,1.,1.);
}
float3 light(float3 d,float hue){
 float3 v=normalize(d);
 float3 blue=float3(.023,.11,1.),ice=float3(.3,.9,1.),rose=float3(.86,.18,.46);
 float3 col=blue*(.03+.75*pow(max(0.,1.-abs(v.y+.6)),4.));
 col+=ice*pow(max(0.,dot(v,normalize(float3(.2,.9,-.3)))),13.);
 col+=mix(blue,rose,hue)*pow(max(0.,dot(v,normalize(float3(-.6,-.15,.7)))),6.)*1.9;
 col+=blue*pow(max(0.,dot(v,normalize(float3(.8,.5,.5)))),13.)*3.;
 float3 ray=normalize(float3(v.x,v.y,v.z+.0001));
 float2 plane=ray.xy/max(.001,abs(ray.z));
 plane=rot(plane,.43);
 float p=abs(plane.x-.7);
 col+=float3(1.,1.3,1.4)*smoothstep(.29,.025,p)*smoothstep(1.8,.6,abs(plane.y))*3.;
 col+=ice*smoothstep(.08,.021,abs(plane.x+1.05))*smoothstep(3.,1.,abs(plane.y))*5.;
 col+=float3(.76,.91,1.)*smoothstep(.19,.01,abs(v.y-.61))*1.85;
 col+=ice*smoothstep(.026,.01,abs(v.y+.87))*1.3;
 return col;
}
fragment float4 surface(V in[[stage_in]], constant Params&f[[buffer(0)]]){
 float3 view=normalize(-in.eye);
 float3 n=normalize(in.norm);if(dot(n,view)<0)n=-n;
 float3 r=reflect(-view,n);
 float3 b=in.bar/max(fwidth(in.bar),float3(.00001));
 float edge=1.-smoothstep(.05,1.,min(b.x,min(b.y,b.z)));
 float d=pow(1.-max(0.,dot(n,view)),3.);
 float k=in.k;
 float3 paint=mix(float3(.028,.093,.72),float3(.05,.66,.89),smoothstep(.32,.82,k));
 float3 key=float3(-.45,.84,.29);
 float3 chrome=light(r,k*k*.58);
 float3 col=paint*(.018+.36*pow(saturate(dot(n,key)),1.9))+
   chrome*mix(.25+paint*.5,float3(.94),d+.26)+light(-r,k*.22)*paint*.38;
 col+=float3(.15,.48,1.)*d*.5;
 col+=edge*(.035+.49*max(0.,n.y)+.35*d)*float3(.33,.65,1.);
 col*=.84+.15*sin(in.eye.x*1.8+in.eye.y);
 return float4(col,1.);
}
fragment float4 studio(float4 px[[position]],constant Params &f[[buffer(0)]]){
 float2 p=(px.xy-float2(960.,540.))/540.;
 float s=smoothstep(2.8,4.8,f.t)-smoothstep(22.,24.7,f.t);
 float2 r=p-float2(.79-.79*s,-.05);
 float3 c=float3(.0016,.0031,.0088);
 c+=float3(.007,.042,.13)*exp(-1.25*dot(r,r));
 c+=float3(.013,.016,.065)*exp(-2.*length(p+float2(.34,.86)));
 c+=float3(.008,.047,.072)*exp(-2.3*length(p-float2(1.55,.82)));
 return float4(c,1.);
}
constexpr sampler sm(coord::normalized,address::clamp_to_edge,filter::linear);
float3 grade(float3 c){return pow(saturate((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14)),float3(.455));}
fragment float4 compose(float4 px[[position]],constant Params&f[[buffer(0)]],texture2d<float> src[[texture(0)]],texture2d<float> title[[texture(1)]],texture2d<float> ui[[texture(2)]],texture2d<float> aux[[texture(3)]]){
 float2 uv=px.xy/float2(1920,1080);
 float t=f.t;
 float3 color=src.sample(sm,uv).rgb;
 float3 glow=0.;
 for(int i=0;i<20;i++){
   float2 a=rot(float2(i*.0017,0.),i*2.4);
   glow+=src.sample(sm,uv+a).rgb;
 }
 float3 c=grade(color+glow*.004);
 if(t<0)return float4(c,1.);
 // Keep the title area clear of bright shards.
 float left=1.-smoothstep(.40,.596,uv.x);
 float first=1.-smoothstep(3.27,4.,t),last=smoothstep(23.26,24.42,t);
 c=mix(c,float3(.021,.035,.094),left*(first+last)*.90);
 float opening=smoothstep(.05,.68,t)*(1.-smoothstep(3.12,3.85,t));
 float outro=smoothstep(24.,24.89,t);
 float s=smoothstep(3.8,4.44,t)*(1.-smoothstep(5.91,6.36,t));
 float2 pos=px.xy-float2(960,540);
 c*=1.-s*.76;
 if(s>0){
   // A circular scrubber runs backwards as the crystal breaks apart.
   float a=atan2(pos.x,pos.y);
   float r=length(pos);
   float ticks=abs(fract(a/tau*120.-.5)-.5);
   float th=abs(fract(a/tau*12.-.5)-.5);
   float l=th<.045?39.:14.;
   float rad=406.+84.*(1.-s);
   float amount=smoothstep(3.91,6.41,t);
   float line=1.-smoothstep(.5,2.,abs(r-rad));
   float ink=smoothstep(.08,.01,ticks)*smoothstep(l,l-3.,abs(r-rad+5.));
   float sweep=smoothstep(.003,0.,abs(fract(a/tau-amount-.5)-.5))*smoothstep(63.,60.,abs(r-rad));
   float fill=fract(a/tau-amount);
   float3 tint=mix(float3(.20,.55,.84),float3(.64,1.,.88),pow(fill,3.));
   c+=s*tint*max(sweep,max(ink,.58*line)) * smoothstep(90.,247.,abs(pos.y));
 }
 float uiOpacity=smoothstep(6.48,7.14,t)*(1.-smoothstep(22.43,23.27,t));
 if(uiOpacity>0.){
   float2 mid=float2(960,574);
   float2 halfsize=float2(864,429);
   float2 box=(px.xy-mid)/(.80+.20*uiOpacity);
   box.y-=257.*(1.-uiOpacity);
   float2 clip=abs(box)-halfsize+24.;
   float dd=length(max(clip,0.))+min(max(clip.x,clip.y),0.)-24.;
   c=mix(c,float3(.019,.047,.11),.92*uiOpacity);
   c*=1.-.7*exp(-max(0.,dd)*.014);
   float2 target=float2(f.cam[1],f.cam[2]);
   float2 point=box*f.cam[3]/1728.+target;
   float2 uv2=point/float2(1200,1020);
   float3 plate=ui.sample(sm,uv2).rgb;
   if(t>7.14&&t<19.64){
     float2 p=(point-float2(f.cam[4],f.cam[5]))*1728./f.cam[3];
     float click=max(max(max(8.55<=t?8.55:0.,14.12<=t?14.12:0.),max(15.13<=t?15.13:0.,18.25<=t?18.25:0.)),19.42<=t?19.42:0.);
     float v=saturate((t-click)/.38);
     float ring=smoothstep(5.,1.,abs(length(p)-58.*v))*(1.-v);
     float4 ptr=aux.sample(sm,(p+5.)/(65.-12.*sin(v*3.14159)));
     float3 pic=mix(plate,float3(.03,.8,.56),ring);
     plate=mix(plate,pic*(1.-ptr.a)+ptr.rgb,smoothstep(7.14,7.48,t));
   }
   c=mix(c,plate,uiOpacity*(1.-smoothstep(-.9,.9,dd)));
 }
 float caption=uiOpacity*smoothstep(6.58,6.98,t);
 for(int j=0;j<3;j++){
   float change=j==0?11.:j==1?15.:19.5;
   caption*=smoothstep(.0,.31,abs(t-change));
 }
 float alpha=t<4.?opening:t<6.56?s:t<23.50?caption:outro;
 float2 anchor=uv;
 anchor.y-=.043*(1.-alpha);
 if(t>=4.&&t<7.)anchor=(uv-.5)/(.94+.06*s)+.5;
 float4 label=title.sample(sm,anchor)*alpha;
 c=c*(1.-label.a)+label.rgb;
 float grain=noise(uint(px.x)+uint(px.y)*1920u+uint(f.stage)*2073600u)-.5;
 c+=grain*(.025-.021*uiOpacity);
 c*=smoothstep(0.,.46,t)*(1.-smoothstep(29.38,30.,t));
 return float4(c,1.);
}
