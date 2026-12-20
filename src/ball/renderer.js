import { BANDS, STROKE_SIZE } from "./constants.js";
import { compile, shape } from "./gl.js";
import { axes, spline } from "./math.js";
import {
  BALL_FRAGMENT,
  BALL_VERTEX,
  PAINT_FRAGMENT,
  PAINT_VERTEX,
  STROKE_FRAGMENT,
  STROKE_VERTEX,
} from "./shaders.js";

export function createSphere(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: false });
  if (!gl) return null;
  let ball = null;
  let drawn = null;

  function setup() {
    ball = shape(
      gl,
      compile(gl, BALL_VERTEX, BALL_FRAGMENT, [
        "orient",
        "paint",
        "bands",
        "count",
        "blended",
        "pattern",
        "extent",
        "lamp",
        "ground",
      ]),
    );
    drawn = null;
  }

  function invalidate() {
    drawn = null;
  }

  function draw({ rotation, lamp, color, swatches, mode, pattern, ground }) {
    const key = [rotation, lamp, color, swatches, mode, pattern, ground, canvas.width].join("|");
    if (key === drawn || gl.isContextLost()) return;
    drawn = key;
    const { program, uniforms, vao } = ball;
    const striped = swatches.slice(0, BANDS);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.uniformMatrix3fv(uniforms.orient, false, axes(rotation));
    gl.uniform3fv(uniforms.paint, color);
    gl.uniform1i(uniforms.count, striped.length);
    if (striped.length) gl.uniform3fv(uniforms.bands, striped.flat());
    gl.uniform1i(uniforms.blended, mode === "gradient" ? 1 : 0);
    gl.uniform1i(uniforms.pattern, pattern);
    gl.uniform1f(uniforms.extent, canvas.width / 2);
    gl.uniform3fv(uniforms.lamp, lamp);
    gl.uniform3fv(uniforms.ground, ground);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  return { setup, invalidate, draw };
}

export function createTrail(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: false });
  if (!gl) return null;
  let strokes = null;
  let finish = null;
  let layer = null;
  let data = new Float32Array(STROKE_SIZE * 4096);
  let count = 0;
  let origin = 0;

  function setup() {
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    strokes = shape(gl, compile(gl, STROKE_VERTEX, STROKE_FRAGMENT, ["view", "ratio"]), [
      ["center", 2],
      ["size", 1],
      ["tint", 3],
    ]);
    finish = shape(
      gl,
      compile(gl, PAINT_VERTEX, PAINT_FRAGMENT, [
        "paint",
        "texel",
        "reach",
        "lamp",
        "ratio",
        "shift",
        "span",
        "grain",
      ]),
    );
    layer = null;
  }

  function target() {
    const { width, height } = canvas;
    if (!width || !height) return null;
    if (layer && layer.width === width && layer.height === height) return layer;
    if (layer) {
      gl.deleteTexture(layer.texture);
      gl.deleteFramebuffer(layer.buffer);
    }
    const result = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, result);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const buffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, result, 0);
    const ready = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!ready) {
      gl.deleteTexture(result);
      gl.deleteFramebuffer(buffer);
      layer = null;
      return null;
    }
    layer = { width, height, texture: result, buffer };
    return layer;
  }

  function dab(x, y, size, r, g, b) {
    if (data.length < (count + 1) * STROKE_SIZE) {
      const grown = new Float32Array(data.length * 2);
      grown.set(data);
      data = grown;
    }
    const o = count * STROKE_SIZE;
    data[o] = x;
    data[o + 1] = y - origin;
    data[o + 2] = size;
    data[o + 3] = r;
    data[o + 4] = g;
    data[o + 5] = b;
    count++;
  }

  function queueStrokes(points, top, bottom, life, now) {
    count = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const from = a && !b.gap ? a : b;
      if (Math.max(from.y, b.y) < top || Math.min(from.y, b.y) > bottom) continue;
      const fade = Math.sqrt(life(b, now));
      const spacing = Math.max(1.5, Math.min(from.width, b.width) * fade * 0.25);
      const steps = Math.max(1, Math.ceil(Math.hypot(b.x - from.x, b.y - from.y) / spacing));
      const next = points[i + 1];
      const curve = spline(
        (!from.gap && points[i - 2]) || from,
        from,
        b,
        next && !next.gap ? next : b,
      );
      for (let s = 1; s <= steps; s++) {
        const k = s / steps;
        const mix = (u, v) => u + (v - u) * k;
        const [x, y] = curve(k);
        dab(x, y, (mix(from.width, b.width) / 2) * fade, b.color[0], b.color[1], b.color[2]);
      }
    }
  }

  function queueSplashes(splashes, top, bottom, life, now) {
    for (const item of splashes) {
      if (item.y + item.extent < top || item.y - item.extent > bottom) continue;
      const k = Math.min(Math.max((now - item.born) / 180, 0), 1);
      const spread = 0.3 + 0.7 * (1 - (1 - k) ** 3);
      const size = spread * Math.sqrt(life(item, now));
      const d = item.dabs;
      for (let i = 0; i < d.length; i += 6) {
        dab(
          item.x + d[i] * spread,
          item.y + d[i + 1] * spread,
          d[i + 2] * size,
          d[i + 3],
          d[i + 4],
          d[i + 5],
        );
      }
    }
  }

  function draw({ points, splashes, band, width, height, ratio, radius, life, now, lamp, grain }) {
    if (gl.isContextLost()) return;
    const surface = target();
    if (!surface) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, surface.buffer);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    origin = band;
    const top = band - radius * 2;
    const bottom = band + height + radius * 2;

    queueStrokes(points, top, bottom, life, now);
    queueSplashes(splashes, top, bottom, life, now);
    if (count) {
      const { program, uniforms, vao, instances } = strokes;
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, instances);
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * STROKE_SIZE), gl.STREAM_DRAW);
      gl.uniform2f(uniforms.view, width, height);
      gl.uniform1f(uniforms.ratio, ratio);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    const { program, uniforms, vao } = finish;
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, surface.texture);
    gl.uniform1i(uniforms.paint, 0);
    gl.uniform2f(uniforms.texel, 1 / canvas.width, 1 / canvas.height);
    gl.uniform1f(uniforms.reach, Math.max(2.2, 1.6 * ratio));
    gl.uniform3fv(uniforms.lamp, lamp);
    gl.uniform1f(uniforms.ratio, ratio);
    gl.uniform1f(uniforms.shift, band % 8192);
    gl.uniform1f(uniforms.span, canvas.height / ratio);
    gl.uniform1f(uniforms.grain, grain);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND);
  }

  return { setup, draw };
}
