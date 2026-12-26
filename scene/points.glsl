#version 300 es
precision highp float;
uniform sampler2D film,grain,flux,particles;
uniform float pearlMode;
uniform vec2 vp,scale;
uniform vec4 rect;
uniform vec3 mouse;
uniform vec4 waves[6];
uniform float t,radius,hit,dots,dark,onGrid,spacing;
out vec4 colour;
out float core;out float widthPx;
uniform vec4 trail[10],course[10];
uniform float cruising;
uniform vec2 outboundMotion;
uniform float cols;
float sat(float a){return clamp(a,0.,1.);}
float s(float a,float b,float x){float z=sat((x-a)/(b-a));return z*z*(3.-2.*z);}
float noise(vec2 v){return textureLod(grain,v/256.,0.).r;}
float fb(vec2 v){
 vec2 q=v;
 float a=.53*noise(q);
 mat2 m=mat2(1.88,.68,-.68,1.88);
 q=m*q+18.;a+=.27*noise(q);q=m*q+51.;a+=.14*noise(q);
 return a+.06*noise(q*2.07);
}
float arc(vec2 p,vec2 b,float r){
 vec2 d=abs(p)-b+r;
 return min(0.,max(d.x,d.y))+length(max(d,0.))-r;
}
float arrival(float u){
 if(u<.1)return 4.22+(.1-u)*1.8;
 if(u<.14)return mix(4.22,4.77,(u-.10)*25.);
 if(u<.24)return mix(4.77,5.04,(u-.14)*10.);
 if(u<.52)return mix(5.04,5.5,(u-.24)/.28);
 if(u<.83)return mix(5.5,6.22,(u-.52)/.31);
 return mix(6.22,6.73,sat((u-.83)/.17));
}
vec3 flame(float a){
 return mix(mix(vec3(.95,.074,.009),vec3(1.,.535,.052),s(.03,.67,a)),vec3(1.,.987,.78),s(.56,1.,a));
}
vec3 spread(vec2 pos){
 float n=t*24.-92.;
 if(n<0.||n>=144.)return vec3(0.);
 float i=floor(n);
 vec2 tile=vec2(mod(i,12.),floor(i/12.));
 vec2 local=(pos-vec2(0.,246.4))*vec2(.1,-.10146);
 vec2 sz=vec2(216.,168.);
 vec2 zone=vec2(.5)+local/sz;
 vec3 sampleLight=textureLod(flux,(tile+clamp(zone,.005,.995))/12.,0.).rgb;
 float j=min(143.,i+1.);
 vec2 next=vec2(mod(j,12.),floor(j/12.));
 sampleLight=mix(sampleLight,textureLod(flux,(next+clamp(zone,.005,.995))/12.,0.).rgb,fract(n));
 return sampleLight*sampleLight*s(9.8,8.65,t)*s(.50,.41,max(abs(zone.x-.5),abs(zone.y-.5)));
}


uniform sampler2D gustAtlas;
vec3 airSample(vec2 loc,float frame){
 vec2 tile=vec2(mod(frame,18.),floor(frame/18.));
 return textureLod(gustAtlas,(tile+clamp(loc,vec2(.004,.005),vec2(.996,.995)))/vec2(18.,16.),0.).rgb;
}
vec3 current(vec2 pos,float time){
 vec2 uv=(pos+vec2(800.,300.))/vec2(1600.,1100.);
 float k=min(time*24.,287.),a=floor(k);
 vec3 v=mix(airSample(uv,a),airSample(uv,min(287.,a+1.)),fract(k));
 vec2 margin=min(uv,1.-uv);
 return vec3((v.xy*255.-128.)*(102./119.),v.z)*s(.002,.092,min(margin.x,margin.y));
}
vec3 honey(float z){
 return mix(mix(vec3(.90,.102,.014),vec3(1.,.46,.05),s(.05,.65,z)),vec3(1.,.854,.31),s(.55,1.05,z));
}
float borderHeat(vec2 q,float clock){
 vec2 v=q*2.-1.;
 vec2 edge=1.-abs(v);
 float depth=min(edge.x,edge.y)-.05*exp(-abs(edge.x-edge.y)*7.);
 float lag=length((q-vec2(.21,.73))*vec2(1.24,1.))*.91;
 float onset=4.06+lag;
 float phase=clock-lag;
 float env=s(onset,onset+1.14,clock)*s(10.54+.48*lag,7.38+.50*lag,clock);
 vec2 z=q*vec2(16.,7.)+vec2(.14*sin(clock*3.),1.54*clock);
 float a=noise(z*.6);
 float b=noise(z*vec2(1.85,1.36)+vec2(2.15*a,clock*.68));
 float curl=noise(z*vec2(3.2,1.18)+vec2(1.91*b,clock*1.02));
 float tongue=s(.22,.8,noise(vec2(z.x*1.33+.66*b+curl*.39,z.y*.6+phase*.5)));
 float uneven=.32*a+.22*b+.29*tongue+.17*curl;
 float flicker=.83+.11*cos((phase-4.52)*6.283)+.10*sin(phase*3.4+4.*v.x);
 float reach=.10+.46*uneven+.058*sin(phase*6.283+v.x*3.);
 return env*flicker*(.04+1.54*uneven)*s(reach,-.024,depth);
}
float bell(float x){return exp(-x*x);}
void main(){
 vec2 ij=vec2(mod(float(gl_VertexID),cols),floor(float(gl_VertexID)/cols))-5.;
 vec2 px=(ij+.5)*spacing;
 vec2 stage=vp/scale;
 vec2 coord=px/stage;
 float unit=880./rect.z;
 vec2 p=(px-rect.xy)*vec2(unit,-unit);
 float rn=noise(ij*1.3);
 float rim=borderHeat(coord,t);
 vec3 flow=current(p,t);
 vec2 disp=flow.xy;
 vec2 before=current(p,max(0.,t-.079)).xy;
 float speed=length(flow.xy-before);
 float shove=s(.7,13.,speed);
 float gust=max(s(2.,60.,length(flow.xy)),shove*.71);
 // Ground deflection introduces parallax across the grid.
 float lift=s(-12.,26.,p.y)*s(205.,29.,p.y)*s(501.,248.,abs(p.x));
 float wake=lift*max(s(1.,37.,-disp.y),s(6.,53.,abs(disp.x)));
 float depth=clamp(.49+.57*noise(ij*.179+3.5)+.57*(rn-.45),.12,1.24);
 disp.x+=wake*depth*(16.*tanh(p.x/58.)+5.*sin(p.y*.05+4.*t));
 disp.y+=wake*(depth-.54)*19.;
 gust=max(gust,.84*wake);
 // The last power stroke and the narrow wake follow the real screen-space ascent.
 if(outboundMotion.x>0.){
   float curr=outboundMotion.x;
   float dx=p.x-41.+.06*(p.y-outboundMotion.y);
   float drop=outboundMotion.y-p.y;
   float lag=curr-.034*max(0.,drop);
   float wash=bell((abs(dx)-175.)/122.)*bell((drop-46.)/166.)*(bell((lag-14.)/6.5)+1.15*bell((lag-45.)/6.7));
   float trail=bell(dx/89.)*bell((drop-57.)/197.)*s(4.,17.,curr)*s(68.,52.,curr);
   disp+=vec2(tanh(dx/97.)*(wash*9.-trail*13.),trail*24.-wash*31.);
   gust=max(gust,.88*wash+.71*trail);
 }
 // Delayed downwash along the flight path. No reflected jet away from the island.
 float skyGust=0.;
 if(cruising>.5){
  vec2 drift=vec2(0.);
  float windLight=0.;
  for(int i=0;i<10;i++){
    vec4 b=trail[i],m=course[i];
    float age=float(i)*.074;
    float d=max(.1,b.z);
    vec2 rel=(px-b.xy)/d;
    float h=rel.y+rel.x*m.z*.66;
    float w=rel.x-rel.y*m.z*.39;
    float pressure=bell((abs(w)-.193*m.w)/.166)*bell((h-.028-.71*age)/.197);
    pressure+=.39*bell(w/.17)*bell((h-.086-.49*age)/.178);
    float track=bell(rel.x/.17)*bell((rel.y-age*.108)/.166);
    float fall=exp(-age*2.84)*b.w;
    vec2 drag=m.xy/d;
    float fast=clamp(length(drag)*8.,0.,1.);
    float fan=pressure*fall;
    float slip=track*fast*exp(-age*3.15)*s(8.,8.45,t-age)*s(21.2,20.45,t-age);
    drift+=d*(vec2(m.z*.016,.027)*fan+drag*.218*slip);
    windLight+=.46*fan+.385*slip;
  }
  float wakeSky=1.-exp(-1.36*windLight);
  skyGust=wakeSky;
  drift*=min(1.,.088*trail[0].z/max(.01,length(drift)));
  // A small sideways deflection confined to the last few pixels over the upper lip.
  float perch=s(20.32,20.88,t)*s(21.68,20.94,t)*s(.46,.37,abs((px.x-rect.x)/rect.z));
  float lip=perch*bell((rect.y-px.y-9.)/(rect.z*.056))*bell((px.x-trail[0].x)/(.13*rect.z));
  drift.x+=lip*tanh((px.x-trail[0].x)/30.)*rect.z*.018;
  drift.y*=1.-lip*.78;
  disp+=drift*vec2(unit,-unit);
  gust=max(gust,.21*lip+wakeSky*.97);
 }
 // Heat adds lift to the same moving dots.
 vec2 airUV=p*vec2(.008,.005)-vec2(.13,1.26)*t;
 float swirl=fb(airUV),eddy=fb(airUV*1.64+2.1*swirl+vec2(23.,-1.4*t));
 float wind=(swirl-.5)*2.+.69*(eddy-.5);
 vec3 flux0=spread(p);
 vec3 conv=spread(p-vec2(wind*42.,37.+eddy*40.));
 float heat=1.-exp(-4.*(.64*conv.z+.36*flux0.z));
 vec2 d=p-vec2((hit-.5)*880.,0.);
 float shock=s(4.16,4.46,t)*s(6.98,6.42,t)*exp(-dot(d,d)/56500.);
 float ember=sat(heat*.91+.68*flux0.x+.41*shock+flux0.y);
 float a=sat(ember*(.66+rn*.55+.11*sin(7.*t+rn*74.)));
 vec2 jitter=vec2(wind*18.+4.*sin(airUV.y*5.+t*2.),(eddy-.5)*29.);
 disp+=jitter*min(1.,heat*.65+flow.z*.79)+vec2(9.*wind,6.+eddy*16.)*rim;
 px+=disp*vec2(1.,-1.)/unit;
 // Softened inverse-square attraction; bounded gradient, zero singularity.
 vec2 delta=mouse.xy-px;
 float r=clamp(spacing*4.4,52.,75.);
 float inv=inversesqrt(1.+dot(delta,delta)/(r*r));
 float pull=mouse.z*inv*inv*inv;
 px+=.276*pull*delta;
 float flash=0.;
 vec2 impulse=vec2(0.);
 for(int k=0;k<6;k++){
   vec4 w=waves[k];
   if(w.w<=0.)continue;
   vec2 fromTap=px-w.xy;
   float d=max(.25,length(fromTap));
   float z=(8.+214.*(1.-exp(-2.78*w.z))-d/w.w)/31.;
   float env=exp(-2.65*w.z)*s(1.12,.68,w.z);
   // Front compresses the live grid. The smaller negative lobe restores it.
   float front=bell(z),recoil=bell((z-1.55)*.81);
   impulse+=fromTap/d*w.w*env*(front*42.-recoil*15.)*(.78+.34*rn);
   flash+=env*(front*1.4+.42*recoil);
 }
 px+=impulse*min(1.,54./max(.1,length(impulse)));

 float bright=sat(rim*(.72+rn*.65)+.045*rim*sin(t*8.+rn*37.));
 vec3 tint=mix(vec3(.26,.35,.45),vec3(.46,.61,.74),dark);
 tint=mix(tint,mix(vec3(.23,.57,.77),vec3(.70,.90,1.),dark),gust);
 vec3 fire=mix(vec3(1.,.25,.024),vec3(1.,.86,.44),s(.45,.97,a));
 fire=mix(fire,mix(vec3(.94,.63,.29),vec3(1.,.947,.848),s(.45,1.,a)),pearlMode);
 tint=mix(tint,fire,s(.03,.79,a));
 vec3 vermilion=honey(.16+.63*bright+.38*(rn-.45)+wind*.27);
 tint=mix(tint,vermilion,s(.026,.48,bright));
 tint=mix(tint,mix(vec3(.10,.38,.54),vec3(.74,.935,1.),dark),pull*.83);
 float alpha=sat(.125+.173*rn+.36*gust+.34*a+.56*bright+.37*pull);
 float rad=.81+.51*rn+.43*gust+.72*a+.66*bright+.42*pull;
 rad*=1.+wake*(depth-.42)*1.44+.13*shove;
 rad+=skyGust*(.44+.4*rn);
 alpha=sat(alpha+.22*skyGust);
 flash=sat(flash);
 tint=mix(tint,mix(vec3(1.,.24,.012),vec3(1.,.83,.21),rn),sqrt(flash));
 alpha=sat(alpha+flash*1.42);rad+=flash*(.84+rn);
 if(dark<.5){
  vec3 blue=mix(vec3(.27,.43,.56),vec3(.12,.39,.62),sat(.83*gust+pull));
  float hot=sat(max(max(a,bright),sqrt(flash)*1.4));
  tint=mix(blue,mix(vec3(.76,.027,.004),vec3(1.,.277,.009),rn),s(.008,.39,hot));
  alpha=sat(alpha+.055*(1.-alpha)+.38*sqrt(hot));
  rad*=1.07+.18*hot;
 }
 float ratio=scale.x;
 core=rad*ratio;
 widthPx=ceil(2.*(core+1.1));gl_PointSize=widthPx;
 colour=vec4(tint,alpha);
 gl_Position=vec4((px/stage*2.-1.)*vec2(1.,-1.),0.,1.);
}
