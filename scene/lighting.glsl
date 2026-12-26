#version 300 es
precision highp float;
uniform sampler2D film,grain,flux,particles,outbound,shadowField;
uniform vec2 departure;
uniform float pearlMode,lift,overlay,edgeFog;
uniform vec2 vp,scale;
uniform vec4 rect;
uniform vec4 details;
uniform vec3 mouse;
uniform float t,radius,hit,dots,dark,onGrid,spacing;
out vec4 result;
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
vec3 current(vec2 pos){
 vec2 uv=(pos+vec2(800.,300.))/vec2(1600.,1100.);
 float k=min(t*24.,287.),a=floor(k);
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
void main(){
 vec2 screen=vec2(gl_FragCoord.x,vp.y-gl_FragCoord.y)/scale;
 float unit=880./rect.z;
 vec2 p=(screen-rect.xy)*vec2(unit,-unit);
 float h=rect.w*unit, R=radius*unit;
 vec2 center=p+vec2(0.,h*.5);
 float tab=unit*details.x;
 float inset=details.y*unit;
 float entry=arc(center+vec2(0.,tab*.5),vec2(440.,(h-tab)*.5),min(details.z*unit,(h-tab)*.49));
 float strip=arc(p+vec2(0.,(tab+h*.28)*.5),vec2(440.-inset,(tab+h*.28)*.5),min(details.w*unit,tab*.5));
 float sd=overlay>.5?arc(center,vec2(440.,h*.5),min(R,.49*h)):min(strip,entry);
 // At 12s the fire, glow and all screen-edge effects have expired.
 // Keep the original particle contrast, including the preparatory lift.
 if(overlay>.5 && t>=12.){
  if(sd<2.){result=vec4(0.);return;}
  vec4 dotsOnly=texture(particles,gl_FragCoord.xy/vp);
  float cover=lift>0.?1.-s(0.,1.7,1.25*lift):s(19.5,22.,t);
  float density=mix(mix(1.,.38,cover),1.,s(.38,.83,dotsOnly.a));
  result=dotsOnly*density;
  return;
 }
 float u=p.x/880.+.5, x=clamp(u,0.,1.);
 float now=t-arrival(x);
 float side=abs(p.x)-440.;
 float height=p.y;
 float under=sat(-height/h);
 float flowTime=now-under*.51;
 float spreadAge=t-(.28*arrival(clamp(x-.052,0.,1.))+.44*arrival(x)+.28*arrival(clamp(x+.052,0.,1.)))-under*.50;
 float touched=s(4.17,4.28,t);
 float heat=touched*s(.0,.81,spreadAge+.22)*s(11.92,7.38+.64*x,t);
 float fireTime=touched*s(-.16,.42,flowTime)*s(9.25,7.34+.47*x,t);
 float burning=s(3.98,4.62,t)*s(10.46,7.51,t);
 float striking=s(4.15,4.35,t)*s(6.92,6.38,t);
 float d=length(p-vec2((hit-.5)*880.,0.));
 float shock=striking*exp(-d*d/46500.);
 float range=max(0.,sd);
 float warm=heat*exp(-range*.016);
 float up=max(0.,height);
 vec3 flowField=current(p);
 vec2 advected=p-.52*flowField.xy;
 vec2 air=advected*vec2(.010,.007)-vec2(.13,1.41)*t;
 float swirl=fb(air);
 float eddy=fb(air*1.64+3.4*swirl+vec2(23.,-1.9*t));
 float wind=(swirl-.5)*2.+.69*(eddy-.5);
 // Wide spill is driven by the pixels in the moving jet, never by a column of the UI.
 vec3 ray=spread(p);
 vec3 wake=spread(p-vec2(wind*48.,24.+eddy*41.));
 float light=1.-exp(-3.25*ray.x);
 float bounce=1.-exp(-5.6*ray.y);
 float plume=1.-exp(-4.35*(wake.z*.66+ray.z*.34));
 float convection=sat(plume*(.64+.73*swirl)+.48*flowField.z+.20*shock+.16*bounce);
 vec2 ripple=vec2(7.6*wind+2.1*sin(air.y*10.+t*3.7+swirl*5.),4.8*(eddy-.5))*convection;
 ripple*=s(8.,41.,abs(height));
 float curtain=lift>0.?1.-s(0.,1.7,1.25*lift):s(19.5,22.,t)+s(1.7,.05,t);
 vec3 bg=mix(vec3(.966,.968,.964),mix(vec3(.021,.036,.059),vec3(.094),curtain),dark);
 float cool=exp(-length((p-vec2(0.,257.))*vec2(.94,1.31))*.0038);
 bg+=vec3(.038,.077,.125)*cool*dark*(lift>0.?1.-curtain:s(23.,19.,t)*s(0.,1.7,t));
 float cloud=plume*(.64+swirl*.45+.22*eddy);
 float reflected=burning*exp(-range*.012);
 float baseWarm=warm*.30+.24*shock+.12*reflected;
 vec3 glow=vec3(.41,.081,.011)*(baseWarm+.64*light)+vec3(.175,.042,.006)*cloud+vec3(.146,.044,.015)*bounce;
 vec3 pearl=vec3(.148,.157,.176)*(baseWarm+.80*light)+vec3(.063,.059,.054)*cloud+vec3(.086,.076,.063)*bounce;
 glow=mix(glow,pearl,pearlMode);
 bg=mix(bg-vec3(.03,.28,.4)*glow.r,bg+glow,dark);
 // Particle positions are evaluated per point, before compositing the dragon and plate.
 vec2 suv=gl_FragCoord.xy/vp;
 float rim=edgeFog>.5&&onGrid>.5?borderHeat(vec2(suv.x,1.-suv.y),t):0.;
 vec4 field=texture(particles,suv+ripple/(unit*vp/scale)*.51);
 bg+=mix(vec3(.015,-.134,-.158),vec3(.177,.056,.009),dark)*rim;
 float density=mix(1.,.38,curtain);
 density=mix(density,1.,s(.38,.83,field.a));
 float glassAlpha=sat(max(glow.r,glow.b)*1.4+.1*rim);
 if(overlay>.5){
  if(dark<.5){
   // Tint the page through premultiplied vermilion. Keep white between the dots.
   float localHeat=sat(.28*baseWarm+.13*light+.047*cloud+.041*bounce);
   float edgeAlpha=.135*sat(rim);
   glassAlpha=localHeat+edgeAlpha*(1.-localHeat);
   bg=vec3(1.,.226,.048)*glassAlpha;
  }else bg=glow+vec3(.1,.032,.006)*rim;
  glassAlpha+=field.a*density*(1.-glassAlpha);
 }
 bg=bg*(1.-field.a*density)+field.rgb*density;
 // The footage dissolves into the procedurally animated screen around all four edges.
 const float filmHeight=492.8*584./476.;
 vec2 uv=vec2(u,1.-p.y/filmHeight)+ripple*vec2(1./880.,-1./filmHeight)*.56;
 float textureGate=s(.02,.26,t)*s(9.34,8.3,t);
 float cover=0.;
 const vec2 takeSize=vec2(897.6,1196.8);
 vec2 flierUV=vec2(.5,1.)+(vec2(p.x,departure.y-p.y)+ripple*vec2(.56,-.56))/takeSize;
 bool flying=departure.x>=0. && flierUV.x>=0. && flierUV.x<=1. && flierUV.y>=0. && flierUV.y<=1.;
 if(t<9.5&&((uv.x>=0.&&uv.x<=1.&&uv.y>=0.&&uv.y<=1.)||flying)){
   float edge=min(u,1.-u)*880.;
   float feather=mix(22.,93.,s(3.82,4.32,t)*s(370.,50.,height));
   float mask=s(0.,feather,edge+wind*10.*s(0.,20.,edge))*s(0.,12.,filmHeight-height);
   mask*=s(0.,mix(1.6,33.,s(3.92,4.34,t)),height);
   vec2 filmSize=vec2(textureSize(film,0));
   vec2 cell=vec2(gl_FragCoord.x,vp.y-gl_FragCoord.y);
   float pitch=max(3.,round(rect.z*scale.x/392.));
   vec2 middle=(floor(cell/pitch)+.5)*pitch;
   vec4 layer=texture(film,mix(uv,uv+(middle-cell)/(scale*vec2(rect.z,rect.z*filmHeight/880.)),dots));
   float flightShade=0.;
   if(flying){
     vec2 tile=vec2(mod(departure.x,10.),floor(departure.x/10.));
     vec2 dp=flierUV+dots*(middle-cell)*unit/(scale*takeSize);
     vec4 dragon=texture(outbound,(tile+clamp(dp,vec2(.0015),vec2(.9985)))/vec2(10.,7.));
     if(dark<.5&&dots>.5){
      float n=2784.+departure.x;
      vec2 coord=(vec2(mod(n,53.),floor(n/53.))+clamp(dp,.005,.995))/vec2(53.,56.);
      flightShade=.83*s(.31,.61,texture(shadowField,coord).r);
      dragon.a=max(dragon.a,flightShade);
     }
     if(uv.y<0.||uv.x<0.||uv.x>1.)layer=vec4(0.);
     float wingSoft=s(0.,.015,min(flierUV.x,1.-flierUV.x));
     mask=mix(mask,wingSoft,s(.01,.35,dragon.a));
     // Unpremultiplied source colours; the burning island stays anchored to the bar.
     float total=dragon.a+layer.a*(1.-dragon.a);
     layer=vec4((dragon.rgb*dragon.a+layer.rgb*layer.a*(1.-dragon.a))/max(.001,total),total);
   }
   float lum=dot(layer.rgb,vec3(.28,.54,.18));
   // Exclude ground reflections from the source plate until the jet arrives.
   float floorStrip=s(44.,19.,height)*s(1.9,2.45,t);
   float gate=s(.064,.31,lum*layer.a)*s(-.35,.08,now)+s(.28,.52,lum*layer.a);
   mask*=mix(1.,sat(gate),floorStrip);
   float a=layer.a*mask*textureGate;
   if(dots>.5&&dark<.5){
     // Separate the luminous jet from the dragon instead of printing
     // a black negative of the brightest fire on white paper.
     float value=lum*layer.a;
     float chroma=layer.r-layer.b;
     float warmLight=s(.105,.38,chroma)*s(.21,.53,value);
     float flameZone=s(3.70,3.98,t)*s(9.36,8.30,t);
     float blaze=flameZone*max(warmLight,s(.59,.94,value)*s(.04,.38,light+plume+.6*warmLight));
     float tone=pow(sat(value*1.38),.59);
     float dotDist=length(cell-middle)/pitch;
     float rad=mix(.491,.232,tone);
     float dotInk=s(rad+.44/pitch,rad-.44/pitch,dotDist);
     float coat=s(.59,.94,layer.a);
     float haze=s(.015,.085,chroma)*(1.-s(.03,.104,layer.b))*(1.-s(.15,.30,value));
     // Preserve the warm brown membrane above and to either side of the jet.
     float wingBand=s(.59,.455,uv.y)*s(.066,.148,value)*s(.905,.999,layer.a);
     wingBand*=s(.014,.112,abs(uv.x-.51));
     haze*=1.-wingBand;
     blaze*=1.-wingBand*(1.-s(.34,.56,value));
     float shape=coat*mix(s(.0,.021,value),1.,1.-flameZone);
     shape*=1.-haze*flameZone;
     if(t>=1.25&&t<4.){
      float n=2854.+clamp(floor(t*24.+.0001)-30.,0.,65.);
      vec2 fp=uv+(middle-cell)/(scale*vec2(rect.z,rect.z*filmHeight/880.));
      vec2 tile=vec2(mod(n,53.),floor(n/53.));
      float fill=texture(shadowField,(tile+clamp(fp,.005,.995))/vec2(53.,56.)).r;
      shape=max(shape,.79*s(.43,.81,fill)*s(3.99,3.68,t)*s(.985,.89,uv.y));
     }
     if(flying)shape=max(shape,flightShade);
     shape*=1.-.94*flameZone*(1.-s(.017,.064,value))*(1.-flightShade);
     // The lower band of the fire plate contains diffuse smoke and hot ash.
     float lower=flameZone*s(.55,.76,uv.y)*(1.-flightShade);
     shape*=1.-lower*s(.065,.19,chroma+.085);
     float body=shape*(.066+.934*dotInk)*(.99-.12*tone);
     // Reduce background speckling through the head and wings in daylight.
     float occlude=shape*mask*textureGate*(1.-blaze)*.57;
     bg=mix(bg,vec3(.965,.979,1.),occlude);
     glassAlpha+=occlude*(1.-glassAlpha);
     blaze=max(blaze,lower*s(.086,.32,value)*s(.075,.32,chroma));
     vec3 blue=mix(vec3(.082,.147,.228),vec3(.203,.371,.495),tone);
     vec3 flameInk=mix(vec3(.77,.029,.002),vec3(1.,.349,.009),s(.28,.96,value));
     float burningDot=s(.48+.44/pitch,.48-.44/pitch,dotDist);
     float jet=s(.005,.85,blaze)*(.68+.32*burningDot);
     float a=mask*textureGate*max(body*(1.-blaze),jet);
     bg=mix(bg,mix(blue,flameInk,s(.04,.66,blaze)),a);
     glassAlpha+=a*(1.-glassAlpha);
   }else if(dots>.5){
     float value=lum*layer.a;
     float warmVeil=s(.066,.22,layer.r-layer.b)*(1.-s(.115,.37,lum));
     float energy=pow(max(0.,value-.037-.077*warmVeil)*1.039,.71);
     float r=.508*pow(energy,.53);
     float dotDist=length(cell-middle)/pitch;
     float dotAlpha=s(r+.54/pitch,r-.54/pitch,dotDist)*s(0.,.23,energy);
     float ink=mix(energy*.91,dotAlpha,s(2.,3.75,pitch));
     vec3 white=mix(vec3(.065,.076,.096),vec3(.952,.96,.969),dark);
     float glowSource=s(.05,.34,layer.r-layer.b)*s(.1,.67,value);
     white=mix(white,mix(vec3(1.,.905,.75),vec3(1.,.985,.951),pearlMode),glowSource*dark);
     float darken=mask*textureGate*s(.04,.23,value-.058*warmVeil)*dark;
     bg*=1.-.58*darken*(1.-s(.036,.20,layer.r-layer.b)*.81);
     bg=mix(bg,white,sat(ink*mask*textureGate));
     glassAlpha+=(1.-glassAlpha)*sat(ink*mask*textureGate+.23*darken);
   }else{
     float fumes=s(.055,.22,layer.r-layer.b)*(1.-s(.10,.44,lum))*s(3.94,4.32,t);
     glassAlpha+=a*(1.-glassAlpha);bg=mix(bg,layer.rgb,a*s(.0,.16,lum+.012)*(1.-.87*fumes));
   }
 }
 // Continuous fire follows the rounded box at side, crown and underside.
 float outer=s(-5.,1.,sd);
 float sideDist=max(0.,side);
 float rise=height+.3*h;
 float flank=s(328.,444.,abs(p.x))*s(-h-4.,-h*.6,height);
 float taper=exp(-sideDist*.015);
 float brow=s(-R,4.,height)*s(329.,450.,abs(p.x));
 float lightAge=touched*s(-.16,.29,now)*s(9.1,7.74,t);
 float flameMass=0.;
 if(sd> -6.&&sd<335.&&t>4.04&&t<9.46){
   vec2 flow=vec2((p.x-.42*flowField.x)*.038,(height-.32*flowField.y)*.022-4.4*t);
   float whorl=fb(flow*.59+wind);
   float filament=fb(flow+vec2(whorl*3.6+wind,whorl*1.95));
   float lace=fb(flow*2.32+filament*3.);
   float f=whorl*.42+filament*.43+lace*.15;
   float hotSide=flank*exp(-abs(side+5.-wind*(14.+up*.15))*.012);
   float tip=pow(max(0.,f),1.35);
   float heightScale=fireTime*(16.+25.*hotSide+13.*s(.1,.43,under));
   heightScale+=lightAge*s(-R,5.,height)*taper*(50.+60.*brow+43.*shock);
   float landing=striking*s(118.,29.,abs(p.x-880.*(hit-.5)+wind*23.))*s(-12.,4.,height+12.);
   heightScale+=landing*(73.+wind*22.);
   float density=1.-range/max(heightScale,1.)+(f-.51)*2.24;
   float heightJet=(122.+64.*sin(6.1*t+sign(p.x))+72.*tip);
   float rollup=1.-up/heightJet-abs(side-wind*(16.+up*.23)+7.)/53.+(f-.5)*2.5;
   float jet=s(-h*.87,0.,height)*s(267.,157.,height)*brow*lightAge;
   density=max(density,rollup*jet-(1.-jet)*1.8);
   float strength=s(.01,.54,density)*s(0.,12.,heightScale)*outer;
   float core=sat(density*.68+.35*lace+.26*exp(-range*.15));
   float pt=max(3.,round(rect.z*scale.x/392.));float tipGrain=length(fract(vec2(gl_FragCoord.x,vp.y-gl_FragCoord.y)/pt)-.5);
   float halftone=mix(.56+.33*core,s(.42+.17*core,.11+.225*core,tipGrain),s(2.,3.75,pt));
   vec3 ash=mix(vec3(.47,.51,.565),vec3(1.,.984,.951),s(.02,.84,core));
   vec3 tint=mix(flame(core),mix(vec3(1.,.41,.09),vec3(1.,.963,.83),s(.08,.78,core)),dots*.84);
   tint=mix(tint,mix(vec3(.145,.17,.19),ash,dark),pearlMode);
   if(dark<.5)tint=mix(vec3(.816,.036,.003),vec3(1.,.33,.009),s(.06,.98,core));
   float amt=strength*mix(1.,halftone,dots);
   if(dark<.5)amt=sat(amt*1.16);
   bg=mix(bg,tint,amt);
   flameMass=amt;glassAlpha+=amt*(1.-glassAlpha);
 }
 float seam=exp(-range*.052)*fireTime;
 bg+=dark*mix(vec3(.46,.16,.019),vec3(.117,.119,.126)*dark,pearlMode)*seam*(1.-flameMass*.53);

 // Brushed, oxidised plate with a moving band of incandescence and a long thermal tail.
 if(sd<2.){
  float dist=max(-sd,0.);
  float edge=exp(-dist*.054);
  float scratch=noise(vec2(p.x*.028,p.y*1.91));
  float oxide=fb(p*.014)+noise(p*.19)*.16;
  float temp=sat(heat*(.76+.15*oxide+.08*edge+.044*scratch)+.11*shock);
  float sheen=.026*sin(p.x*.023-height*.014)+.064*(scratch-.5)+.105*(oxide-.5);
  vec3 steel=mix(vec3(.94),vec3(.157),dark);steel=mix(steel,mix(vec3(1.),vec3(.207),dark),s(.5,-.5,entry));
  vec3 metal=mix(vec3(.24,.025,.036),vec3(.85,.092,.013),pow(temp,2.15));
  metal+=vec3(.94,.32,.067)*sheen;
  metal+=vec3(.47,.22,.034)*edge*(.57+.53*swirl)*temp;
  metal+=vec3(.18,.14,.032)*shock;
  vec3 iron=mix(vec3(.182,.046,.055),vec3(.545,.092,.071),pow(temp,2.22));
  iron+=vec3(.82,.36,.23)*sheen+vec3(.37,.195,.122)*edge*temp*(.55+.47*swirl)+vec3(.09,.045,.03)*shock;
  vec3 face=mix(steel,mix(metal,iron,pearlMode),s(.01,.62,temp));
  float wire=s(1.52,.15,dist);
  vec3 line=mix(mix(vec3(.856),vec3(.226),dark),mix(flame(.19+.79*temp),mix(vec3(.48,.109,.064),vec3(.995,.847,.719),temp*temp),pearlMode),s(.04,.61,temp));
  face=mix(face,line,wire);
  face+=vec3(.42,.25,.057)*exp(-.4*dist)*temp;
  face+=.034*(1.-temp)*exp(-abs(entry)/unit);
  if(overlay>.5){
   // Real editor, premultiplied alpha. Retain the editor's own text, buttons,
   // thumbnails and caret under a moving red wash. Glow dies out completely.
   float px=dist/unit;
   float atEdge=exp(-px*.135);
   float border=1.-smoothstep(1.35,2.85,px);
   float energy=s(.014,.73,heat+.15*shock);
   float band=exp(-pow(abs(spreadAge-.29)*2.76,2.))*fireTime;
   vec3 ironHot=mix(vec3(.52,.012,.004),vec3(.99,.096,.009),sat(.67*temp+.23*oxide+.27*band));
   ironHot+=vec3(.08,.11,.014)*sheen;
   vec3 rimHot=mix(vec3(1.,.113,.008),vec3(1.,.735,.181),sat(temp*.64+.47*band+.28*scratch));
   vec3 hot=mix(ironHot,rimHot,sat(.42*atEdge+.76*border));
   if(dark<.5)hot=mix(vec3(.89,.044,.003),vec3(1.,.26,.012),sat(border+.4*band));
   float veil=energy*(.325+.085*temp+.26*atEdge+.07*band+.22*border);
   float opacity=min(.96,veil)*s(.6,-.55,sd*scale.x/unit);
   result=vec4(clamp(hot,0.,1.)*opacity,opacity);
   return;
  }
  bg=mix(bg,face,s(.55,-.62,sd*scale.x/unit));
 }
 if(overlay>.5){
  float halo=exp(-range*.083)*heat;
  bg+=dark*vec3(.44,.069,.002)*halo;
  float alpha=sat(max(glassAlpha,max(max(bg.r,bg.g),bg.b)));
  result=vec4(clamp(bg,0.,alpha),alpha)*s(-2.,1.,sd);
 }else result=vec4(clamp(bg,0.,1.),1.);
}
