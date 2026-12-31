// Signed tangent altitude and pixel footprint in km. The profile is shared
// by the orbital view and the elevator. The alpha channel is transmission.
// Approximate the slant column through an exponential atmosphere, broadening
// unresolved layers by the pixel footprint while preserving their energy.
export const earthLimbGLSL=/*glsl*/`
vec4 earthLimb(float heightKm,float sunCos,float forwardCos,float pixelKm){
  float blur=min(65.,pixelKm)*.45;
  float height=max(0.,heightKm);
  float molecular=exp(-height/(8.1+blur))*(8.1/(8.1+blur));
  float aerosol=exp(-height/(2.3+blur))*(2.3/(2.3+blur));
  float depth=1.-exp(-5.1*molecular-1.7*aerosol);
  float mask=smoothstep(-27.-blur,0.,heightKm);
  float day=smoothstep(-.115,.22,sunCos);
  float twilight=1.-smoothstep(.006,.181,abs(sunCos));
  float forward=pow(clamp(forwardCos,0.,1.),38.);
  float sky=exp(-height/(18.+blur))*(18./(18.+blur));
  vec3 rayleigh=mix(vec3(.009,.028,.098),vec3(.115,.45,.96),day);
  vec3 blue=rayleigh*(depth*.79+sky*.32);
  vec3 white=vec3(.58,.77,1.)*(.41+.37*forward)*aerosol*day;
  float low=exp(-height/(5.4+blur))*(5.4/(5.4+blur));
  vec3 sunset=vec3(1.,.395,.105)*low*twilight*(.68+.62*forward);
  vec3 air=mix(blue+white,blue*(1.-.89*low),twilight)+sunset;
  return vec4(air*mask,1.-depth*.89*mask);
}
`

// Angular displacements in turns in the rotating texture frame. Each band
// has a bulk drift and a bounded shear so long missions do not stretch the
// photographic chart into streaks. Smaller cells evolve independently.
// Positive drift follows a prograde world. Uranus rotates retrograde.
export const weatherGLSL=/*glsl*/`
float windPhase(float id,float y,float radius,float layerHeight){
  float lat=abs(y);
  float speed=0.,shear=0.;
  if(id==3.){
    float west=smoothstep(.28,.58,lat)*(1.-smoothstep(.76,.96,lat));
    float jet=exp(-64.*(lat-.53)*(lat-.53));
    speed=mix(-7.,-14.,layerHeight);
    shear=west*21.+layerHeight*(17.*west+43.*jet);
  }else if(id==2.){
    speed=-92.;
    shear=13.*lat+6.*sin(y*11.)-17.*layerHeight;
  }else if(id==4.){
    speed=13.;
    shear=21.*sin(y*8.+.24)+layerHeight*26.;
  }else if(id==5.){
    speed=28.;
    shear=91.*cos(y*29.+.42*sin(y*51.))+21.*sin(y*55.);
  }else if(id==6.){
    speed=89.;
    shear=308.*exp(-39.*y*y)+74.*cos(24.*y);
  }else if(id==7.){
    speed=-57.;
    shear=147.-286.*smoothstep(.22,.79,lat);
  }else if(id==8.){
    speed=-182.;
    shear=-170.+540.*smoothstep(.17,.80,lat);
  }
  float turnover=id<5.?6100.:12400.;
  float time=clock/turnover;
  float displacement=shear*(.75+.25*layerHeight)*turnover*sin(time);
  return (speed*clock+displacement)/(6283.1853*radius);
}
`
