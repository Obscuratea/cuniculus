// Black Hole - orbiting a black hole with a glowing disk, seen almost edge-on.
// Spectrum: spread over the disk, bass at the inner edge, highs at the rim; each part brightens and flares up off the disk.
// Tempo: how fast we orbit and the disk turns (uBeatClock), so faster music spins faster. Loudness and kicks push it on.
// Kick: a wave of light running out through the disk.
// Rule: nothing may flash the whole screen.

#define TAU 6.28318530718

mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float hash11(float p){ p = fract(p*.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x+q.y)*q.z); }

const float RIN = 2.5, ROUT = 11.5;                      // disk edges, in units of the horizon's radius
const float DIR = 1.0;                                   // 1: we move left to right around it, -1: the other way

float size(){ return .168 + .006*uKick; }                // the black centre's radius on screen
float turns(float n){ return DIR*uBeatClock*n/32.0; }    // n whole turns per 32 beats (whole, so the clock can wrap)
float orbit(){ return turns(1.0)*TAU + DIR*uTravel*.05; }
float band(float x){ return spectrum(.03 + .85*x); }

// First pass: follows a light ray bent by gravity (Schwarzschild). The disk is flat; the bending alone
// lifts its far side over the top and under the bottom. Alpha = how much of the sky passes the disk.
void mainBuffer(out vec4 fragColor, in vec2 fragCoord){
    vec2 m = (fragCoord - .5*iResolution.xy)/iResolution.y/size();
    float through = 1.0, rm = length(m);
    vec3 col = vec3(0.0);
    if (rm > ROUT/2.598 + 1.2){ fragColor = vec4(0, 0, 0, 1); return; }
    float edge = smoothstep(.09, .24, abs(rm - 1.0));     // repeat images are too fine there; the sharp ring stands in
    m *= rot(.05*sin(iTime*.07));
    float ti = .050 + .018*sin(iTime*.11);                // nearly edge-on
    vec3 n = vec3(0.0, cos(ti), -sin(ti)), e1 = vec3(1, 0, 0), e2 = cross(n, e1);
    vec3 p = vec3(m*2.598, -14.0 + .4*hash21(fragCoord)), v = vec3(0, 0, 1);
    vec3 h3 = cross(p, v);
    float h2 = dot(h3, h3), side = dot(p, n);
    int seen = 0;
    for (int i = 0; i < 190; i++){
        float r2 = dot(p, p), r = sqrt(r2);
        if (r < 1.0 || (p.z > 0.0 && r > 14.0) || through < .02) break;
        float dt = min(.08*r, max(.20, .5*abs(side)));
        v += -1.5*h2*p/(r2*r2*r)*dt;
        vec3 q = p + v*dt;
        float s2 = dot(q, n);

        // glow standing off the disk, as high as its band is loud
        float xg = (r - RIN)/(ROUT - RIN);
        if (xg > -.05 && xg < 1.0 && abs(s2) < 2.5){
            float b = (band(xg - .05) + band(xg) + band(xg + .05))/3.0;
            float H = .07 + .55*b*b;
            col += mix(vec3(1.0, .86, .74), palette(.40*xg + iTime*.015 + .1), .35 + .5*xg)
                 * through*edge*exp(-abs(s2)/H)*(.02 + .20*b*b)*smoothstep(-.05, .08, xg)*pow(1.0 - xg, 1.5)*dt;
        }

        if (s2*side < 0.0){
            seen++;
            vec3 c = mix(p, q, side/(side - s2));
            vec2 d = vec2(dot(c, e1), dot(c, e2));
            float R = length(d), x = (R - RIN)/(ROUT - RIN);
            if (x > 0.0 && x < 1.0){
                d /= R;
                float a = atan(d.y, d.x)/TAU;
                float sp = band(x);
                // two speeds of turning gas, inner part faster; whole turns, so there is no seam
                vec2 w1 = d*rot(turns(10.0)*TAU), w2 = d*rot(turns(5.0)*TAU);
                vec2 w = mix(w1, w2, smoothstep(.10, .45, x));
                // fine streaks along the orbit, drawn out by the turning
                float f = R + .22*w.x*w.y + .10*sin(R*2.0 + 3.0*w.x);
                float fine = .5 + .5*sin(f*19.0 + 2.5*sin(f*5.3));
                float mid = .5 + .5*sin(f*7.3 + 2.0*sin(f*2.1) + 2.0*w.y);
                float streak = .30 + .45*mid + .35*fine*mid;
                // clumps of hotter gas with trailing tails: these show the spin
                float clump = 0.0;
                for (int j = 0; j < 4; j++){
                    float fj = float(j), xc = .10 + .20*fj;
                    float ph = fract(-(a - turns(11.0 - 2.0*fj))*(2.0 + mod(fj, 2.0)) + hash11(fj + 2.0));
                    float dx = (x - xc)/.085;
                    clump += exp(-dx*dx)*pow(1.0 - ph, 4.0)*smoothstep(0.0, .22, ph)*(.4 + 1.6*band(xc));
                }
                float wave = 0.0;
                for (int j = 0; j < 3; j++){
                    float k = R - RIN - uOnsetAge[j]*9.0;
                    wave += exp(-k*k*1.6)*uOnsetPow[j]*exp(-uOnsetAge[j]*1.8);
                }
                // ragged, wispy rim
                float rim = .80 + .10*w2.x*w2.y*2.0 + .06*sin(3.0*w2.x + 5.0*w2.y + R);
                float body = smoothstep(0.0, .035, x)*smoothstep(rim + .18, rim - .45, x);
                if (seen > 1) body *= edge;
                float beam = 1.0 + .28*DIR*d.x;                   // the side turning towards us is a little brighter
                float e = streak*(.24 + 1.9*sp*sp + 1.5*wave) + clump*(.5 + .5*mid);
                vec3 hue = mix(vec3(1.0, .90, .80), palette(.40*x + iTime*.015 + .1), smoothstep(-.25, .40, x)*.85);
                // a thin sheet of gas: faint where we look through it, dense where we look along it
                float along = clamp(.30/max(abs(dot(normalize(v), n)), .01), .3, 5.0);
                float thick = body*(.10 + 2.6*exp(-x*7.5))*along;
                float solid = 1.0 - exp(-thick*(.5 + streak));
                col += hue*through*solid*e*beam*1.55;
                through *= 1.0 - solid*.95;
            }
        }
        side = s2; p = q;
    }
    fragColor = vec4(col*min(uIntensity, 1.6), through);
}

// one layer of stars on a cylinder around us; yaw slides with the orbit, 'smear' stretches them along it
vec3 starLayer(vec2 sky, float N, float seed, float px, float smear, float size, float keep){
    vec2 g = vec2(sky.x/TAU*N, sky.y/TAU*N);
    vec2 id = vec2(mod(floor(g.x), N), floor(g.y));
    float h = hash21(id + seed), h2 = hash21(id + seed + 31.7);
    if (h < keep) return vec3(0.0);
    float cell = TAU/N, mag = pow((h - keep)/(1.0 - keep), 6.0);
    vec2 d = (fract(g) - vec2(.35 + .3*h2, .2 + .6*fract(h2*7.3)))*cell;
    float w = max(size*(.5 + 1.3*mag), px), len = w + min(smear*(.4 + .6*mag), cell*.16);
    float tw = .8 + .2*sin(iTime*(1.0 + 4.0*h2) + h2*60.0) + .9*uHigh*step(.5, h2);
    return mix(vec3(1.0), palette(h2), .35)*(.30 + 2.4*mag)*tw*exp(-d.y*d.y/(w*w) - d.x*d.x/(len*len));
}

// Second pass, full size: the sky, the thin ring of light, and dust between us and the hole.
void mainImage(out vec4 fragColor, in vec2 fragCoord){
    vec2 m = (fragCoord - .5*iResolution.xy)/iResolution.y;
    float M = size(), r = length(m), px = 1.0/iResolution.y;
    vec4 buf = texture(uBuffer, fragCoord/iResolution.xy);
    vec3 col = buf.rgb;
    float speed = .002 + .006*uLevel + .012*uKick, orb = orbit();
    if (r > M){
        float k = M*M/(r*r);
        vec2 b = m*(1.0 - k);                                     // light bends around the hole
        vec3 dir = normalize(vec3(b, .9));
        vec2 sky = vec2(atan(dir.x, dir.z) - orb, asin(dir.y));
        // a faint band of milky light across the sky, so the orbit reads even where stars are few
        vec3 s = dir; s.xz *= rot(orb);
        vec3 v = s*2.6;
        float a = 1.3;
        for (int i = 0; i < 5; i++){ v += .7*sin(v.yzx*a + 1.3*float(i))/a; a *= 1.8; }
        float belt = exp(-pow((s.y + .35*s.x)*2.4, 2.0));
        float n = .5 + .5*sin(v.x*1.5 + v.y);
        vec3 back = palette(.18*v.y + .25)*n*n*(.012 + .055*belt)*(.7 + .5*uLevel);
        back += starLayer(sky, 90.0, 0.0, px, speed, .0011, .55) + starLayer(sky, 150.0, 50.0, px, speed, .0008, .55);
        col += back*buf.a*smoothstep(.80, .45, k);
    }
    float d = r - M*1.015;
    vec3 rc = mix(vec3(1.0, .94, .85), palette(iTime*.015 + .1), .3);
    col += rc*(.9*exp(-d*d*200000.0) + .0010/(abs(d) + .004))*(.45 + .4*uLevel + .5*uKick)*(.3 + .7*buf.a);

    // soft light spilling around the hole
    vec2 g = m*vec2(.72, 1.0);
    col += mix(vec3(1.0, .86, .78), palette(iTime*.015 + .2), .5)*exp(-max(length(g) - M, 0.0)*9.0)*(.035 + .05*uLevel + .03*uKick)*smoothstep(M*.97, M*1.06, r);

    // dust nearer than the hole slides the other way, and faster: that is what makes it an orbit
    vec2 near = vec2(atan(m.x, .9) + 2.0*orb, m.y*.9);
    col += starLayer(near, 34.0, 90.0, px, speed*4.0, .0016, .80)*.5;

    float lum = dot(col, vec3(.3, .6, .1));
    col *= 1.0/(1.0 + .3*max(lum - 1.0, 0.0));
    fragColor = vec4(col, 1.0);
}
