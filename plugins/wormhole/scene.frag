// Wormhole - racing down a deep, twisting throat of plasma.
// Spectrum: which strands burn.   Kick: a hoop of light whipping past, and a surge.
// Every hit: lightning along the walls.   Highs: stars streaming along the walls.   Energy: how hard it all glows.
// Rule: nothing may flash the whole screen.

#define TAU 6.28318530718

mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float hash11(float p){ p = fract(p*.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x+q.y)*q.z); }
vec2 hash22(vec2 p){ float n = hash21(p); return vec2(n, hash21(p + n + 7.7)); }

vec2 path(float z){ return vec2(sin(z*.12)*2.1 + sin(z*.047)*2.4, cos(z*.101)*1.8 + sin(z*.039)*2.0); }

void camera(vec2 fragCoord, out vec3 ro, out vec3 rd){
    vec2 m = (fragCoord - .5*iResolution.xy)/iResolution.y;
    float cz = uTravel*2.4;
    ro = vec3(path(cz), cz);
    vec3 fw = normalize(vec3(path(cz + 4.0), cz + 4.0) - ro);
    vec3 rt = normalize(cross(vec3(0, 1, 0), fw)), up = cross(fw, rt);
    m *= rot(sin(iTime*.17)*.6);
    rd = normalize(fw*(.64 - .09*uKick*min(uIntensity, 1.5)) + m.x*rt + m.y*up);
}

// First pass, small: the plasma. Alpha = how much light from the depths gets past it.
void mainBuffer(out vec4 fragColor, in vec2 fragCoord){
    vec3 ro, rd, col = vec3(0.0);
    camera(fragCoord, ro, rd);
    float through = 1.0;
    float jit = hash21(fragCoord + float(iFrame % 64)*5.3), t = .3 + .25*jit;
    for (int i = 0; i < 130; i++){
        vec3 p = ro + rd*t;
        vec2 q = p.xy - path(p.z);
        float len = length(q);
        float sp = spectrum(.40 + .36*q.y/max(len, .01));
        vec2 u = q*rot(p.z*.30 - iTime*.25)/max(len, .01);  // direction around the tube, winding as it goes
        // turbulence: folded sine waves, stretched along the direction of travel
        vec3 v0 = vec3(u*2.4, p.z*.34), v = v0;
        float a = 1.2;
        for (int k = 0; k < 5; k++){ v += .55*sin(v.yzx*a + vec3(0.0, 1.7, iTime*.3))/a; a *= 1.8; }
        float R = 2.0 + .22*uBass*sin(p.z*.8 - iTime*4.0) + .45*(v.x - v0.x);
        float s = len - R;                                  // < 0 inside the tube, 0 at the wall
        float strand = pow(1.0 - abs(sin(v.x*3.1 + v.y*1.9)), 7.0);
        float vein = pow(1.0 - abs(sin(v.y*5.3 - v.z*.8)), 11.0);
        float cloud = .5 + .5*sin(v.z*1.4 + v.x);
        float dz = p.z - ro.z;
        // ribs of light around the tube, bent by the turbulence: they carry the speed
        float rib = pow(.5 + .5*cos(p.z*1.05 + v.x*.9), 14.0);
        float shock = 0.0;
        for (int j = 0; j < 3; j++){
            float w = dz - 7.0 - uOnsetAge[j]*30.0;   // starts well ahead, so it never lights the whole view
            shock += exp(-w*w*.5)*uOnsetPow[j]*exp(-uOnsetAge[j]*1.8);
        }
        float st = max(.040 + .009*t, -.36*s)*(.8 + .4*jit);    // jittered, or the steps show as contour lines
        float wall = exp(-s*s*(s < 0.0 ? 7.0 : 3.0));
        float e = .035 + .15*cloud*cloud + strand*(.45 + 2.9*sp*sp) + vein*(.7 + 1.0*uLevel)
                + rib*(.4 + .7*uMid) + shock*(.10 + 1.0*strand);
        e *= wall*exp(-t*.045)*smoothstep(.3, 3.0, t)*through;
        col += palette(.075*v.z + .075*v.x + p.z*.006 + iTime*.02 + shock*.15)*e*st;
        through *= exp(-st*wall*1.1);
        t += st;
        if (t > 60.0 || through < .02 || s > 1.6) break;
    }
    col = pow(col*(.88 + .30*uEnergy), vec3(1.6))*min(uIntensity, 1.6);
    fragColor = vec4(col, through);
}

// Second pass, full size: everything sharp.
void mainImage(out vec4 fragColor, in vec2 fragCoord){
    float I = min(uIntensity, 1.6), px = 1.0/iResolution.y;
    vec3 ro, rd;
    camera(fragCoord, ro, rd);
    vec4 buf = texture(uBuffer, fragCoord/iResolution.xy);
    vec3 col = buf.rgb;

    // a small light in the depths, always a bend away
    vec3 ed = normalize(vec3(path(ro.z + 20.0), ro.z + 20.0) - ro);
    vec3 ex = normalize(cross(vec3(0, 1, 0), ed)), ey = cross(ed, ex);
    float f = dot(rd, ed);
    vec2 e = vec2(dot(rd, ex), dot(rd, ey))/max(f, .05);
    float er = length(e);
    col += palette(iTime*.05 + .2)*(.9*exp(-er*er*260.0) + .16*exp(-er*7.0))*(.35 + .5*uLevel + .6*uKick)*(.25 + .75*buf.a);

    // Everything on the wall: walk to the wall, then work in its own coordinates (angle around the
    // tube, distance along it), wound like the strands. So it all bends with every turn.
    float t = .4;
    for (int k = 0; k < 2; k++){
        float R = 1.25 + .45*float(k), gapR = 1.0;           // two depths, the outer one near the plasma
        vec3 p = ro;
        for (int i = 0; i < 26 && t < 45.0; i++){
            p = ro + rd*t;
            gapR = R - length(p.xy - path(p.z));
            if (gapR < .004*(1.0 + t)) break;
            t += gapR*.9;
        }
        if (t >= 45.0 || gapR > .05*(1.0 + t)) continue;
        vec2 u = (p.xy - path(p.z))*rot(p.z*.30 - iTime*.25);
        float ang = atan(u.y, u.x), dz0 = p.z - ro.z, fall = exp(-t*.05)*smoothstep(.6, 2.5, t);
        if (k == 1){
            // each kick fires a hoop of light out of the depths; it hugs the wall and whips past you
            for (int j = 0; j < 4; j++){
                float w = dz0 - 24.0 + uOnsetAge[j]*38.0, wd = .05 + 2.0*px*t;
                if (abs(w) > 2.5) continue;
                col += palette(uOnsetId[j]*.137 + .1)*(exp(-w*w/(wd*wd)) + .10*exp(-abs(w)*2.2))
                     * 1.5*uOnsetPow[j]*fall*I;
            }
            // lightning crawling along the wall on every hit, snares and claps included
            for (int j = 0; j < 3 && uBeat > .04; j++){
                float fj = float(j), z = p.z;
                float run = smoothstep(.1, .9, sin(z*.33 + fj*2.4 + uBeatCount*2.0));
                if (run <= 0.0) continue;
                float path1 = fj*2.1 + uBeatCount*1.7 + .55*sin(z*.55 + fj*2.0) + .20*sin(z*1.9 - iTime*5.0 + fj) + .08*sin(z*5.3 + iTime*9.0);
                float da = abs(mod(ang - path1 + TAU*.5, TAU) - TAU*.5)*R;
                if (da > 1.2) continue;
                col += mix(vec3(1.0), palette(fj*.21 + iTime*.05), .5)*(.013/(da + .008 + px*t))*exp(-da*4.0)
                     * run*uBeat*uBeat*(.25 + .75*uEnergy)*fall*I;
            }
        }
        const float N = 22.0, L = 4.5;
        float an = (ang/TAU + .5)*N, zz = (p.z + uTravel*1.5)/L + 9.0*float(k);
        float ring = floor(zz);
        an += hash11(ring + 3.0)*N;                          // no star lines up with the next
        vec2 id = vec2(mod(floor(an), N), ring);
        float h = hash21(id + 40.0*float(k)), hh = hash21(id + 91.0);
        if (h < .60) continue;
        float dx = (fract(an) - .25 - .5*hh)*TAU*R/N;
        float dz = (fract(zz) - .12)*L;                      // 0 at the head, tail runs away from us
        float len = (.22 + .50*hh)*(1.0 + .8*uKick + .5*uLevel);
        float w = max(.007 + .012*hh, 1.1*px*t);
        float b = exp(-dx*dx/(w*w))*smoothstep(-.10, 0.0, dz)*exp(-max(dz, 0.0)*2.2/len)*(1.0 - smoothstep(2.6, 3.6, dz));
        col += mix(vec3(1.0), palette(hh + .2), .45)*b*(.8 + 2.6*uHigh)*exp(-t*.055)*smoothstep(1.4, 4.2, t)*I;
    }
    vec2 pv = (fragCoord/iResolution.xy - .5)*(.985 - .012*uBass) + .5;
    col += min(texture(uPrev, pv).rgb, vec3(2.0))*(.10 + .10*uLevel);
    float lum = dot(col, vec3(.3, .6, .1));
    col *= 1.0/(1.0 + .3*max(lum - 1.0, 0.0));
    fragColor = vec4(col, 1.0);
}
