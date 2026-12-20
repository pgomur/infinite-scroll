import { BANDS } from "./constants.js";
import { SEAM } from "./patterns.js";

const number = (value) => value.toFixed(6);

const CLIP = `
  uniform vec2 view;
  uniform float scroll;
  vec4 toClip(vec2 at) {
    return vec4(at.x / view.x * 2.0 - 1.0, 1.0 - (at.y - scroll) / view.y * 2.0, 0.0, 1.0);
  }`;

export const BALL_VERTEX = `#version 300 es
  in vec2 corner;
  out vec2 p;
  void main() {
    p = vec2(corner.x, -corner.y);
    gl_Position = vec4(corner, 0.0, 1.0);
  }`;

export const BALL_FRAGMENT = `#version 300 es
  precision highp float;
  in vec2 p;
  out vec4 color;
  uniform mat3 orient;
  uniform vec3 paint;
  uniform vec3 bands[${BANDS}];
  uniform int count;
  uniform bool blended;
  uniform int pattern;
  uniform float extent;
  uniform vec3 lamp;
  uniform vec3 ground;
  vec3 toGamma(vec3 v) {
    v = clamp(v, 0.0, 1.0);
    return mix(v * 12.92, 1.055 * pow(v, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, v));
  }
  float edge(float d) {
    float w = fwidth(d);
    return smoothstep(-w, w, d);
  }
  float turn(vec3 b) {
    return atan(b.z, b.x) / ${number(Math.PI * 2)} + 0.5;
  }
  vec3 patterned(vec3 b) {
    if (pattern == 1) {
      vec3 c = mix(bands[1], bands[0], edge(b.y));
      return mix(c, bands[2], 1.0 - edge(abs(b.y) - ${number(SEAM)}));
    }
    if (pattern == 2) {
      float f = turn(b) * 6.0;
      int i = min(int(floor(f)), 5);
      vec3 c = mix(bands[i], bands[(i + 1) % 6], smoothstep(1.0 - fwidth(f), 1.0, fract(f)));
      return mix(c, bands[6], edge(abs(b.y) - 0.9));
    }
    if (pattern == 3) return mix(bands[0], bands[1], edge(abs(b.y) - 0.42));
    if (pattern == 4) {
      float f = b.z - 1.2 * (b.x * b.x - b.y * b.y);
      return mix(bands[1], bands[0], edge(abs(f) - 0.06));
    }
    if (pattern == 5) {
      float curve = abs(abs(b.x) - (0.42 + 0.55 * b.y * b.y)) / length(vec2(1.0, 1.1 * b.y));
      float line = min(min(abs(b.x), abs(b.y)), curve);
      return mix(bands[1], bands[0], edge(line - 0.034));
    }
    float s = fract(turn(b) * 3.0 + b.y * 1.2);
    return mix(bands[0], bands[1], edge(abs(s - 0.5) - 0.25));
  }
  vec3 surface(vec3 body) {
    if (pattern > 0) return patterned(body);
    float t = acos(clamp(-body.z, -1.0, 1.0)) / ${number(Math.PI)};
    vec3 tint = paint;
    if (count > 1 && blended) {
      float f = clamp(t, 0.0, 1.0) * float(count - 1);
      int i = min(int(f), count - 2);
      tint = mix(bands[i], bands[i + 1], f - float(i));
    } else if (count > 0) {
      float f = t * float(count);
      int i = min(int(f), count - 1);
      float edge = smoothstep(1.0 - fwidth(f), 1.0, fract(f));
      tint = mix(bands[i], bands[min(i + 1, count - 1)], edge);
    }
    return tint;
  }
  void main() {
    float d = dot(p, p);
    if (d >= 1.0) discard;
    vec3 n = vec3(p, -sqrt(1.0 - d));
    vec3 tint = surface(orient * n);

    vec3 L = normalize(lamp);
    vec3 H = normalize(L + vec3(0.0, 0.0, -1.0));
    vec3 R = reflect(vec3(0.0, 0.0, 1.0), n);
    float facing = clamp(-n.z, 0.0, 1.0);
    float ndl = dot(n, L);

    float key = clamp((ndl + 0.15) / 1.15, 0.0, 1.0);
    key = pow(key, 1.4);
    float occlusion = mix(0.45, 1.0, smoothstep(0.0, 0.8, facing));
    float shade = clamp(0.5 - ndl * 0.5, 0.0, 1.0);
    vec3 bounce = ground * pow(1.0 - facing, 1.5) * shade * 0.45;
    vec3 diffuse = tint * (0.22 * occlusion + 0.95 * key + bounce);

    float fresnel = 0.04 + 0.96 * pow(1.0 - facing, 5.0);
    vec3 env = mix(ground * 0.75, vec3(1.0), smoothstep(0.2, -0.7, R.z));
    float glint = clamp(dot(R, L), 0.0, 1.0);
    float softbox = pow(smoothstep(0.75, 1.0, glint), 3.0);
    float sparkle = pow(max(dot(n, H), 0.0), 60.0);
    vec3 coat = env * fresnel * 0.3 + vec3(softbox * 0.04 + sparkle * 0.14);

    vec3 lit = diffuse * (1.0 - fresnel * 0.5) + coat;
    float alpha = min(1.0, (1.0 - sqrt(d)) * extent * 1.5);
    color = vec4(toGamma(lit) * alpha, alpha);
  }`;

export const STROKE_VERTEX = `#version 300 es
  in vec2 corner;
  in vec2 center;
  in float size;
  in vec2 facing;
  in float cut;
  in vec3 tint;
  uniform float ratio;
  out vec2 local;
  flat out float vSize;
  flat out vec2 vFacing;
  flat out float vCut;
  flat out vec3 vTint;
  ${CLIP}
  void main() {
    local = corner * (size + 1.0 / ratio);
    vSize = size;
    vFacing = facing;
    vCut = cut;
    vTint = tint;
    gl_Position = toClip(center + local);
  }`;

export const STROKE_FRAGMENT = `#version 300 es
  precision highp float;
  in vec2 local;
  flat in float vSize;
  flat in vec2 vFacing;
  flat in float vCut;
  flat in vec3 vTint;
  out vec4 color;
  uniform float ratio;
  void main() {
    float a = clamp((vSize - length(local)) * ratio + 0.5, 0.0, 1.0) *
      clamp((dot(local, vFacing) - vCut) * ratio + 0.5, 0.0, 1.0);
    if (a <= 0.0) discard;
    color = vec4(vTint * a, a);
  }`;

export const PAINT_VERTEX = `#version 300 es
  in vec2 corner;
  out vec2 uv;
  void main() {
    uv = corner * 0.5 + 0.5;
    gl_Position = vec4(corner, 0.0, 1.0);
  }`;

export const PAINT_FRAGMENT = `#version 300 es
  precision highp float;
  in vec2 uv;
  out vec4 color;
  uniform sampler2D paint;
  uniform vec2 texel;
  uniform float reach;
  uniform vec3 lamp;
  uniform float ratio;
  uniform float shift;
  uniform float span;
  uniform float grain;
  const float PERIOD = 8192.0;
  float cover(vec2 at) {
    return texture(paint, at).a;
  }
  float random(vec2 cell, float cells) {
    uvec2 q = uvec2(mod(cell, cells));
    q = q * uvec2(1597334673u, 3812015801u);
    uint n = (q.x ^ q.y) * 1597334673u;
    return float(n) / 4294967295.0;
  }
  float noise(vec2 p, float size) {
    float cells = PERIOD / size;
    vec2 at = p / size;
    vec2 i = floor(at);
    vec2 f = at - i;
    f = f * f * (3.0 - 2.0 * f);
    float a = random(i, cells);
    float b = random(i + vec2(1.0, 0.0), cells);
    float c = random(i + vec2(0.0, 1.0), cells);
    float d = random(i + vec2(1.0, 1.0), cells);
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float paper() {
    vec2 p = vec2(gl_FragCoord.x / ratio, mod(shift + span - gl_FragCoord.y / ratio, PERIOD));
    float fine = random(floor(p), PERIOD) - 0.5;
    float tooth = noise(p, 4.0) - 0.5;
    float cloud = noise(p, 256.0) * 0.6 + noise(p, 64.0) * 0.4 - 0.5;
    return fine * 0.7 + tooth * 0.5 + cloud * 0.9;
  }
  vec4 ground(float tone) {
    float a = abs(tone) * grain;
    return tone > 0.0 ? vec4(vec3(a * 0.6), a * 0.6) : vec4(0.0, 0.0, 0.0, a);
  }
  void main() {
    vec4 base = texture(paint, uv);
    float tone = paper();
    if (base.a <= 0.002) {
      color = ground(tone);
      return;
    }
    vec2 dx = vec2(texel.x * reach, 0.0);
    vec2 dy = vec2(0.0, texel.y * reach);
    float gx = cover(uv + dx) - cover(uv - dx) + 0.5 * (cover(uv + 2.0 * dx) - cover(uv - 2.0 * dx));
    float gy = cover(uv - dy) - cover(uv + dy) + 0.5 * (cover(uv - 2.0 * dy) - cover(uv + 2.0 * dy));
    float body = 0.0;
    body += cover(uv + dx) + cover(uv - dx) + cover(uv + dy) + cover(uv - dy);
    body += cover(uv + 2.0 * dx) + cover(uv - 2.0 * dx) + cover(uv + 2.0 * dy) + cover(uv - 2.0 * dy);
    body = (body + base.a) / 9.0;

    vec3 L = normalize(lamp);
    vec3 n = normalize(vec3(-gx * 0.9, -gy * 0.9, -1.0));
    vec3 H = normalize(L + vec3(0.0, 0.0, -1.0));
    float level = max(-L.z, 0.2);
    float shade = clamp(dot(n, L) / level, 0.0, 1.7);
    float gloss = max(pow(max(dot(n, H), 0.0), 20.0) - pow(max(-H.z, 0.0), 20.0), 0.0);
    float rim = smoothstep(0.25, 0.9, body);

    vec3 tint = base.rgb * mix(1.0, shade, 0.6) * mix(0.8, 1.0, rim);
    tint += vec3(gloss * 0.7 * base.a);
    tint *= 1.0 + tone * 0.12;
    color = vec4(min(tint, vec3(base.a)), base.a) + ground(tone) * (1.0 - base.a);
  }`;
