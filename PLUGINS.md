# Writing a Cuniculus plugin

A plugin is a folder with two files. Put it in `~/.config/cuniculus/plugins/<your-id>/`
(or in `plugins/` in this repo). Press **R** in the app to rescan. Saving the shader
reloads it live; compile errors show in the window and the last good version keeps running.

`plugins/nova` is the small example to copy.

## plugin.json

```json
{
  "name": "My Visual",
  "author": "you",
  "description": "One line shown as a tooltip.",
  "shader": "scene.frag",
  "bloom": 0.8,
  "aberration": 1.0,
  "order": 50
}
```

`bloom` is glow strength, `aberration` scales the colour fringing on beats, `order` sorts the list. `buffer` is optional, see "Keeping it light".

## scene.frag

GLSL 4.10 fragment code, Shadertoy style. Define:

```glsl
void mainImage(out vec4 fragColor, in vec2 fragCoord)
```

Write linear HDR colour; values above 1.0 are what blooms. The host adds bloom,
colour fringing, tonemapping, vignette and grain afterwards.

| Name | Type | Meaning |
|---|---|---|
| `iResolution` | vec3 | size in pixels |
| `iTime`, `iTimeDelta` | float | seconds since start, last frame time |
| `iFrame` | int | frame counter |
| `uBass`, `uMid`, `uHigh` | float | 0..1, below 150 Hz, 150 Hz to 2 kHz, above 2 kHz. Each is measured against its own recent peak, so it swings with the music (a kick takes `uBass` from low to 1 and back) |
| `uLevel` | float | 0..1 loudness right now, against the recent peak (so volume does not matter) |
| `uEnergy` | float | 0..1 slow "how big is this part of the track": low in a breakdown, near 1 in a drop with kicks. Good for switching big effects on and off |
| `uKick` | float | jumps to the hit's strength on each bass hit (kick), decays to 0. Use this for anything that should punch |
| `uKickCount` | float | number of bass hits so far; step colours or shapes with it |
| `uBeat` | float | jumps to 1 on any onset (kick, snare, clap, accent), decays to 0. For bass only, use `uKick` |
| `uBeatCount` | float | number of onsets so far |
| `uBeatPhase` | float | 0..1 position between beats from the BPM clock |
| `uBeatClock` | float | beats elapsed as a smooth number; use it to move or spin things at the tempo. With no tempo found it idles along with the loudness and stops in silence |
| `uPitch` | float | 0..1, where the sound's centre of mass sits (low to high), stretched to the range the music has covered recently |
| `uOnsetAge`, `uOnsetPow`, `uOnsetId` | vec4 | the last 4 bass hits (a sudden jump in the low bass only, so snares, hats and sustained bass notes do not count), newest first: seconds since each, strength 0..1, and a number unique to each (for hashing). Age is 99 when there is no hit |
| `uBpm` | float | tempo estimate, 0 if unknown |
| `uTravel` | float | distance that grows faster when the music is louder |
| `uIntensity` | float | the user's intensity slider, 0.2..2.0 |
| `uPrev` | sampler2D | your previous frame, for trails and feedback |
| `uBuffer` | sampler2D | what `mainBuffer` drew this frame, if you use one |
| `spectrum(x)` | float | 0..1 level at x in 0..1 (30 Hz to 16 kHz, log scale) |
| `wave(x)` | float | -1..1 waveform sample at x in 0..1 |
| `palette(t)` | vec3 | the user's chosen colour palette; use it so the palette switch works |

## Keeping it light

At 4K and 144 Hz a shader runs over a billion times a second, so a long loop per pixel can max out
any GPU. Soft things (glow, fog, light trails) do not need full resolution. Add `"buffer": 720` to
`plugin.json` and define a second function in the same `scene.frag`:

```glsl
void mainBuffer(out vec4 fragColor, in vec2 fragCoord)
```

It runs first, into a buffer whose short side is that many pixels (never larger than the window).
`iResolution` is the buffer's size while it runs. Read the result in `mainImage` with
`texture(uBuffer, fragCoord/iResolution.xy)`. Alpha is yours to use: Rabbit Hole keeps the wall
distance there, so the full-size pass only takes a few steps to find the exact wall.
