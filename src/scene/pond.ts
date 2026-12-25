import type { Look } from "./looks";

/**
 * The water. A small height field is simulated on the CPU (so flowers can read
 * it and bob), then one fragment shader bends the pond bed, the koi and the
 * mirrored sky through it. Stress is a second field on the same grid: murk that
 * thins where you play in time and gathers where you miss.
 */

const VERT = `#version 300 es
in vec2 a; out vec2 v;
void main(){ v = vec2(a.x*.5+.5, .5-a.y*.5); gl_Position = vec4(a, 0., 1.); }`;

const WATER = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform vec2 uRes;
uniform float uT, uStress, uChop, uInkOn, uWords, uTitle, uDepth, uSky, uCaustics, uGlints, uStars, uMist, uPool, uShade;
uniform sampler2D uFloor, uSim, uNoise, uUnder, uInk;
uniform vec4 uCover, uMoon, uPoolAt;
uniform vec3 uTint, uDeep, uSkyA, uSkyB, uCaustic, uMurk, uInkTint, uGlint, uMoonTint, uMistTint;

float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }

void main(){
  vec2 p = v*uRes;
  vec4 s = texture(uSim, v);
  vec2 q = p/512.;

  // Ripples from the simulation plus a slow living swell.
  vec2 w1 = texture(uNoise, q*.62 + vec2(.011,.007)*uT).rg - .5;
  vec2 w2 = texture(uNoise, q*1.7 + vec2(-.017,.013)*uT).gr - .5;
  vec2 sl = s.yz + (w1*.5 + w2*(.2 + .9*uChop))*(.07 + .12*uChop);
  vec2 rp = p + sl*64.;

  float dn = texture(uNoise, q*.21 + .13).r;
  float dep = uDepth*(.55 + .9*dn) + .24*smoothstep(.35, 1., length((v-.5)*vec2(1.1, 1.)));
  vec2 pl = (p - uPoolAt.xy)/uPoolAt.zw;
  dep = clamp(dep + uPool*smoothstep(1., .1, length(pl))*.62, 0., .94);

  // Pond bed, softer the deeper it lies, with light gathered into caustics.
  vec2 fu = (rp - uCover.xy)*uCover.zw;
  float murky = clamp((dep - .3)*2.1, 0., .86);
  vec3 bed = mix(texture(uFloor, fu, murky*2.).rgb, texture(uFloor, fu, 6.).rgb, murky);
  vec2 cq = rp/330.;
  float c1 = texture(uNoise, cq + w1*.14 + vec2(.016,.009)*uT).b;
  float c2 = texture(uNoise, cq*1.23 - w1*.14 + vec2(-.012,.015)*uT + .37).b;
  float ca = min(c1, c2);
  bed *= uTint*(.80 + uCaustics*ca*2.2*uCaustic + clamp(-s.x, -.3, .8));
  vec3 col = mix(bed, uDeep, dep);

  // Fish and shadows, already premultiplied. They swim near the top, so the water tints them less.
  vec4 un = texture(uUnder, rp/uRes);
  vec3 fish = mix(un.rgb*mix(uTint, vec3(1.), .4), uDeep*un.a, dep*.34);
  col = col*(1.-un.a) + fish;

  // Murk.
  float nz = texture(uNoise, q*.5 + w2*.07 + vec2(.006,-.004)*uT).r*.62 + texture(uNoise, q*1.35 - vec2(.008,.005)*uT).g*.38;
  float fog = smoothstep(.10, .86, s.w*(.50 + 1.0*nz));
  col = mix(col, uMurk*(.66 + .72*nz), fog*.94);

  // Words written on the water; each one dissolves when stress falls below its mark.
  if (uInkOn > .5) {
    vec2 iu = (p + sl*40.)/uRes;
    float mark = texture(uInk, iu).g;
    float d = mark > .01 ? smoothstep(0., .22, mark - uStress) : 1.;
    vec2 wob = (texture(uNoise, q*2.1 + uT*.012).rg - .5)*(.005 + .085*d);
    float a = texture(uInk, iu + wob).r;
    float grain = texture(uNoise, q*3.1).g;
    float left = 1. - smoothstep(-.02, .24, d*1.25 - grain);
    col = mix(col, uInkTint, a*left*.84*uWords);
  }

  // The sky, mirrored.
  float gy = v.y + sl.y*1.5 + (nz - .5)*.3;
  vec3 sky = mix(uSkyA, uSkyB, smoothstep(0., .95, gy));
  float cloud = smoothstep(.42, .78, texture(uNoise, q*.33 + sl*.4 + vec2(.004,.002)*uT).r);
  float light = dot(s.yz, vec2(-.6, -.8));
  col = mix(col, sky, clamp(uSky*((.12 + .66*cloud)*mix(1.25, .45, v.y) + 1.6*light), 0., .82));

  if (uStars > .01) {
    vec2 sp = (p + sl*150.)/44.;
    vec2 id = floor(sp);
    float h = hash(id);
    vec2 f = fract(sp) - .5 - (vec2(hash(id+3.1), hash(id+7.7)) - .5)*.7;
    float st = step(.70, h)*smoothstep(.075, .0, length(f));
    col += uStars*st*(.45 + .55*sin(uT*1.3 + h*40.))*vec3(.8,.88,1.)*(1. - fog*.8);
  }
  if (uMoon.w > .01) {
    vec2 mp = p + sl*74. - uMoon.xy;
    float d = length(mp);
    float disc = smoothstep(uMoon.z+2., uMoon.z-2., d);
    float seas = smoothstep(.42, .66, texture(uNoise, mp/190. + .31).r);
    vec3 face = uMoonTint*(1.04 - .2*seas - .16*pow(d/uMoon.z, 4.));
    col += uMoonTint*uMoon.w*(.30*exp(-d*d/(uMoon.z*uMoon.z*6.)) + .15*exp(-d/(uMoon.z*5.)))*(1. - disc);
    col = mix(col, face, disc*uMoon.w*.93);
  }

  // Light catching the slopes.
  col += uGlint*uGlints*(max(light, 0.)*1.25 + pow(max(light*3.4, 0.), 3.)*.22);
  col *= 1. - clamp(-light, 0., .5)*.9;
  // Glitter where the web of light crosses itself.
  float tw = pow(ca, 2.4)*smoothstep(.48, .76, texture(uNoise, q*.9 + vec2(.030,-.022)*uT).r);
  col += uGlint*uGlints*tw*.62*(1. - fog*.9);

  float mi = smoothstep(.30, .86, texture(uNoise, q*.28 + vec2(.010,.003)*uT).r*.7 + texture(uNoise, q*.6 - vec2(.006,.0)*uT).g*.3);
  col = mix(col, uMistTint, mi*uMist);

  // The title floats on the surface, so it moves when you touch the water.
  if (uTitle > .01) {
    vec2 tu = (p + sl*60.)/uRes;
    float sh = textureLod(uInk, tu - vec2(0., 5.)/uRes, 3.6).b;
    col *= 1. - sh*.5*uTitle;
    col = mix(col, vec3(1., .965, .89), texture(uInk, tu).b*uTitle);
  }

  float r = length((v - .5)*vec2(1.15, 1.));
  col *= 1. - .5*pow(r, 2.6);
  col *= 1. - uShade*.46*smoothstep(.24, 0., v.y);
  col += (hash(p + fract(uT)) - .5)/255.;
  o = vec4(col, 1.);
}`;

const SPRITE_V = `#version 300 es
in vec2 aPos; in vec2 aUv; in vec4 aCol; in float aKind;
uniform vec2 uRes; out vec2 uv; out vec4 col; out float kind;
void main(){ uv = aUv; col = aCol; kind = aKind; gl_Position = vec4(aPos/uRes*2. - 1., 0., 1.); }`;

/** kind 0: textured, 1: blurred silhouette, 2: soft round shadow */
const SPRITE_F = `#version 300 es
precision highp float;
in vec2 uv; in vec4 col; in float kind; out vec4 o;
uniform sampler2D uTex;
void main(){
  if (kind < .5) { vec4 t = texture(uTex, uv); o = vec4(t.rgb*col.rgb, t.a)*col.a; }
  else if (kind < 1.5) { float a = textureLod(uTex, uv, 3.4).a*col.a; o = vec4(col.rgb*a, a); }
  else { float a = pow(max(0., 1. - length(uv)), 1.2)*col.a; o = vec4(col.rgb*a, a); }
}`;

const STRIDE = 9;

class Koi {
  x: number;
  y: number;
  dir: number;
  turn = 0;
  speed: number;
  phase = Math.random() * 9;
  burst = 0;
  constructor(
    readonly skin: number,
    readonly len: number,
    W: number,
    H: number,
  ) {
    this.x = Math.random() * W;
    this.y = Math.random() * H;
    this.dir = Math.random() * Math.PI * 2;
    this.speed = 22 + Math.random() * 14;
  }

  step(dt: number, W: number, H: number, lure: { x: number; y: number; k: number } | null) {
    let want = (Math.random() - 0.5) * 3.2;
    const m = this.len * 0.6;
    const out = this.x < -m || this.x > W + m || this.y < -m || this.y > H + m;
    const steer = (tx: number, ty: number, k: number) => {
      const a = Math.atan2(ty - this.y, tx - this.x) - this.dir;
      want += Math.atan2(Math.sin(a), Math.cos(a)) * k;
    };
    if (out) steer(W * 0.5, H * 0.5, 1.7);
    else if (lure && lure.k > 0.05) steer(lure.x, lure.y, 0.9 * lure.k);
    this.turn += (Math.max(-0.9, Math.min(0.9, want)) - this.turn) * Math.min(1, dt * 1.6);
    this.dir += this.turn * dt;
    this.burst *= Math.exp(-dt * 0.9);
    const v = this.speed * (1 + this.burst * 1.6);
    this.phase += dt * (2 + v * 0.055);
    this.x += Math.cos(this.dir) * v * dt;
    this.y += Math.sin(this.dir) * v * dt;
  }
}

interface Program {
  id: WebGLProgram;
  u: (name: string) => WebGLUniformLocation | null;
}

export interface Shadow {
  x: number;
  y: number;
  r: number;
  a: number;
}

export class Pond {
  readonly ok: boolean;
  W = 1;
  H = 1;
  stress = 0;
  title = 0;
  /** How strongly the stress words show. */
  words = 0;
  /** Darkens a pool in the middle so text can sit on it. */
  pool = 0;
  poolAt: [number, number, number, number] = [0, 0, 1, 1];
  shade = 0;
  shadows: Shadow[] = [];

  private gl!: WebGL2RenderingContext;
  private water!: Program;
  private sprite!: Program;
  private tex!: Record<"floor" | "koi" | "noise" | "sim" | "ink" | "under", WebGLTexture>;
  private fbo!: WebGLFramebuffer;
  private quad!: WebGLVertexArrayObject;
  private batchVao!: WebGLVertexArrayObject;
  private batchBuf!: WebGLBuffer;
  private batch = new Float32Array(STRIDE * 6 * 700);
  private n = 0;
  private quality = 1;
  private inkOn = false;
  private floorSize = [1280, 720];

  private gw = 0;
  private gh = 0;
  private cs = 7;
  private a = new Float32Array(0);
  private b = new Float32Array(0);
  private edge = new Float32Array(0);
  private murk = new Float32Array(0);
  private data = new Float32Array(0);
  private acc = 0;
  private koi: Koi[] = [];
  private lure = { x: 0, y: 0, k: 0 };
  private frames = 0;
  private slow = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    floor: HTMLImageElement,
    koi: HTMLImageElement,
  ) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
    this.ok = !!gl;
    if (!gl) return;
    this.gl = gl;
    this.water = this.program(VERT, WATER, ["a"]);
    this.sprite = this.program(SPRITE_V, SPRITE_F, ["aPos", "aUv", "aCol", "aKind"]);

    this.quad = gl.createVertexArray()!;
    gl.bindVertexArray(this.quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.batchVao = gl.createVertexArray()!;
    this.batchBuf = gl.createBuffer()!;
    gl.bindVertexArray(this.batchVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.batchBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.batch.byteLength, gl.DYNAMIC_DRAW);
    [2, 2, 4, 1].reduce((off, size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, STRIDE * 4, off * 4);
      return off + size;
    }, 0);

    const make = (wrap: number, filter: number) => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    };
    const mip = gl.LINEAR_MIPMAP_LINEAR;
    this.tex = {
      floor: make(gl.MIRRORED_REPEAT, mip),
      koi: make(gl.CLAMP_TO_EDGE, mip),
      noise: make(gl.REPEAT, mip),
      sim: make(gl.CLAMP_TO_EDGE, gl.LINEAR),
      ink: make(gl.CLAMP_TO_EDGE, mip),
      under: make(gl.CLAMP_TO_EDGE, gl.LINEAR),
    };
    gl.bindTexture(gl.TEXTURE_2D, this.tex.floor);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, floor);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.floorSize = [floor.naturalWidth, floor.naturalHeight];
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.koi);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, koi);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.noise);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseTile(256));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.ink);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    gl.generateMipmap(gl.TEXTURE_2D);
    this.fbo = gl.createFramebuffer()!;
  }

  dispose() {
    if (this.ok) this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

  private program(vs: string, fs: string, attrs: string[]): Program {
    const gl = this.gl;
    const id = gl.createProgram()!;
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      gl.attachShader(id, s);
    }
    attrs.forEach((name, i) => gl.bindAttribLocation(id, i, name));
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id) ?? "link");
    const seen = new Map<string, WebGLUniformLocation | null>();
    return {
      id,
      u: (name) => {
        if (!seen.has(name)) seen.set(name, gl.getUniformLocation(id, name));
        return seen.get(name)!;
      },
    };
  }

  resize(W: number, H: number) {
    this.W = W;
    this.H = H;
    this.cs = Math.max(4.5, Math.sqrt((W * H) / 26000));
    this.gw = Math.ceil(W / this.cs) + 1;
    this.gh = Math.ceil(H / this.cs) + 1;
    const n = this.gw * this.gh;
    this.a = new Float32Array(n);
    this.b = new Float32Array(n);
    this.murk = new Float32Array(n).fill(this.stress);
    this.data = new Float32Array(n * 4);
    this.edge = new Float32Array(n);
    for (let y = 0; y < this.gh; y++) {
      for (let x = 0; x < this.gw; x++) {
        const d = Math.min(x, y, this.gw - 1 - x, this.gh - 1 - y);
        this.edge[y * this.gw + x] = d < 7 ? 0.86 + 0.02 * d : 1;
      }
    }
    if (!this.koi.length) {
      const len = Math.max(104, Math.min(172, Math.min(W, H) * 0.2));
      const count = W < 700 ? 4 : 6;
      this.koi = Array.from({ length: count }, (_, i) => new Koi(i % 4, len * (0.8 + ((i * 37) % 10) / 26), W, H));
    }
    if (!this.ok) return;
    this.sizeCanvas();
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex.sim);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, this.gw, this.gh, 0, gl.RGBA, gl.FLOAT, this.data);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.under);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, Math.round(W), Math.round(H), 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex.under, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  private sizeCanvas() {
    const dpr = Math.min(1.6, window.devicePixelRatio || 1) * this.quality;
    this.canvas.width = Math.max(2, Math.round(this.W * dpr));
    this.canvas.height = Math.max(2, Math.round(this.H * dpr));
  }

  /** Red: dark words. Green: the stress level at which each dissolves. Blue: the title. */
  setInk(ink: HTMLCanvasElement | null) {
    this.inkOn = !!ink;
    if (!this.ok || !ink) return;
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex.ink);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ink);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  /** Touch the water. `depth` is roughly the height of the splash in px. */
  drop(x: number, y: number, depth: number, radius: number) {
    const { gw, gh, cs } = this;
    const R = Math.max(1.3, radius / cs);
    const cx = x / cs;
    const cy = y / cs;
    const reach = Math.ceil(R * 2.6);
    for (let j = Math.max(1, Math.floor(cy) - reach); j <= Math.min(gh - 2, Math.floor(cy) + reach); j++) {
      for (let i = Math.max(1, Math.floor(cx) - reach); i <= Math.min(gw - 2, Math.floor(cx) + reach); i++) {
        const q = ((i - cx) ** 2 + (j - cy) ** 2) / (R * R);
        if (q > 7) continue;
        const v = depth * (1 - q) * Math.exp(-q);
        this.a[j * gw + i] -= v;
        this.b[j * gw + i] -= v;
      }
    }
  }

  private stain(x: number, y: number, radius: number, f: (v: number, k: number) => number) {
    const { gw, gh, cs, murk } = this;
    const R = radius / cs;
    for (let j = Math.max(0, Math.floor((y - radius * 2) / cs)); j < Math.min(gh, Math.ceil((y + radius * 2) / cs)); j++) {
      for (let i = Math.max(0, Math.floor((x - radius * 2) / cs)); i < Math.min(gw, Math.ceil((x + radius * 2) / cs)); i++) {
        const k = Math.exp(-((i - x / cs) ** 2 + (j - y / cs) ** 2) / (R * R));
        murk[j * gw + i] = f(murk[j * gw + i], k);
      }
    }
  }
  clear(x: number, y: number, radius: number) {
    this.stain(x, y, radius, (v, k) => v * (1 - 0.92 * k));
  }
  cloud(x: number, y: number, radius: number) {
    this.stain(x, y, radius, (v, k) => Math.min(1.25, v + 0.75 * k));
  }

  /** Let the fish know something nice is happening here. */
  call(x: number, y: number) {
    this.lure = { x, y, k: 1 };
    const near = [...this.koi].sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y))[0];
    if (near) near.burst = Math.min(1, near.burst + 0.35);
  }

  /** Surface tilt at a point, for anything that floats. */
  tilt(x: number, y: number): [number, number] {
    const i = Math.max(1, Math.min(this.gw - 2, Math.round(x / this.cs)));
    const j = Math.max(1, Math.min(this.gh - 2, Math.round(y / this.cs)));
    const k = (j * this.gw + i) * 4;
    return [this.data[k + 1] || 0, this.data[k + 2] || 0];
  }

  update(dt: number) {
    // Waves travel at about 230 px a second whatever the grid size.
    const rate = 230 / (0.47 * this.cs);
    const damp = Math.exp(-1 / (1.5 * rate));
    this.acc = Math.min(0.06, this.acc + dt);
    while (this.acc > 1 / rate) {
      this.acc -= 1 / rate;
      this.wave(damp);
    }
    const { gw, gh, a, murk, data, cs } = this;
    const pull = 1 - Math.exp(-dt * 0.6);
    const spread = Math.min(0.24, dt * 2.6);
    const inv = 0.5 / cs;
    for (let y = 1; y < gh - 1; y++) {
      for (let x = 1, i = y * gw + 1; x < gw - 1; x++, i++) {
        const l = a[i - 1];
        const r = a[i + 1];
        const u = a[i - gw];
        const d = a[i + gw];
        const k = i * 4;
        data[k] = (l + r + u + d - 4 * a[i]) * 0.55;
        data[k + 1] = (r - l) * inv;
        data[k + 2] = (d - u) * inv;
        const avg = (murk[i - 1] + murk[i + 1] + murk[i - gw] + murk[i + gw]) * 0.25;
        murk[i] += (avg - murk[i]) * spread + (this.stress - murk[i]) * pull;
        data[k + 3] = murk[i];
      }
    }
    for (let x = 0; x < gw; x++) {
      data[x * 4 + 3] = data[(gw + x) * 4 + 3];
      data[((gh - 1) * gw + x) * 4 + 3] = data[((gh - 2) * gw + x) * 4 + 3];
    }
    for (let y = 0; y < gh; y++) {
      data[y * gw * 4 + 3] = data[(y * gw + 1) * 4 + 3];
      data[(y * gw + gw - 1) * 4 + 3] = data[(y * gw + gw - 2) * 4 + 3];
    }
    this.lure.k *= Math.exp(-dt * 0.35);
    for (const f of this.koi) f.step(dt, this.W, this.H, f.skin < 2 ? this.lure : null);
  }

  private wave(damp: number) {
    const { gw, gh, a, b, edge } = this;
    for (let y = 1; y < gh - 1; y++) {
      for (let x = 1, i = y * gw + 1; x < gw - 1; x++, i++) {
        const lap = a[i - 1] + a[i + 1] + a[i - gw] + a[i + gw] - 4 * a[i];
        b[i] = (a[i] + (a[i] - b[i]) * damp + lap * 0.22) * edge[i];
      }
    }
    this.a = b;
    this.b = a;
  }

  /* ---------- drawing ---------- */

  private vert(x: number, y: number, u: number, v: number, c: number[], kind: number) {
    if (this.n + STRIDE > this.batch.length) return;
    this.batch.set([x, y, u, v, c[0], c[1], c[2], c[3], kind], this.n);
    this.n += STRIDE;
  }

  private fish(f: Koi, dx: number, dy: number, col: number[], kind: number) {
    const N = 12;
    const L = f.len;
    const hw = (L * 256) / 592 / 2;
    const u0 = f.skin / 4;
    let x = f.x + Math.cos(f.dir) * L * 0.42 + dx;
    let y = f.y + Math.sin(f.dir) * L * 0.42 + dy;
    let prev: number[] | null = null;
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      const ang = f.dir - f.turn * 0.55 * s + Math.sin(f.phase - s * 3.3) * (0.05 + 0.46 * s * s);
      const nx = -Math.sin(ang) * hw;
      const ny = Math.cos(ang) * hw;
      const row = [x - nx, y - ny, x + nx, y + ny, s];
      if (prev) {
        const [ax, ay, bx, by, v0] = prev;
        this.vert(ax, ay, u0, v0, col, kind);
        this.vert(bx, by, u0 + 0.25, v0, col, kind);
        this.vert(row[0], row[1], u0, s, col, kind);
        this.vert(row[0], row[1], u0, s, col, kind);
        this.vert(bx, by, u0 + 0.25, v0, col, kind);
        this.vert(row[2], row[3], u0 + 0.25, s, col, kind);
      }
      prev = row;
      x -= (Math.cos(ang) * L) / N;
      y -= (Math.sin(ang) * L) / N;
    }
  }

  render(t: number, look: Look) {
    if (!this.ok) return;
    const gl = this.gl;
    if (gl.isContextLost()) return;
    const { W, H } = this;

    this.n = 0;
    for (const f of this.koi) this.fish(f, 14, 24, [0.02, 0.05, 0.05, 0.42], 1);
    for (const f of this.koi) this.fish(f, 0, 0, [1, 1, 1, 1], 0);
    for (const s of this.shadows) {
      const c = [0.01, 0.05, 0.05, s.a];
      const q: [number, number][] = [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]];
      for (const [i, j] of q) this.vert(s.x + i * s.r, s.y + j * s.r, i, j, c, 2);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, Math.round(W), Math.round(H));
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.sprite.id);
    gl.uniform2f(this.sprite.u("uRes"), W, H);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.koi);
    gl.uniform1i(this.sprite.u("uTex"), 0);
    gl.bindVertexArray(this.batchVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.batchBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.batch.subarray(0, this.n));
    gl.drawArrays(gl.TRIANGLES, 0, this.n / STRIDE);
    gl.disable(gl.BLEND);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    const w = this.water;
    gl.useProgram(w.id);
    (["floor", "sim", "noise", "under", "ink"] as const).forEach((name, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, this.tex[name]);
      if (name === "sim") gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.gw, this.gh, gl.RGBA, gl.FLOAT, this.data);
      gl.uniform1i(w.u({ floor: "uFloor", sim: "uSim", noise: "uNoise", under: "uUnder", ink: "uInk" }[name]), i);
    });
    const one = (k: string, v: number) => gl.uniform1f(w.u(k), v);
    const rgb = (k: string, v: number[]) => gl.uniform3f(w.u(k), v[0], v[1], v[2]);
    const scale = Math.max(W / this.floorSize[0], H / this.floorSize[1], 0.9);
    const fw = this.floorSize[0] * scale;
    const fh = this.floorSize[1] * scale;
    gl.uniform2f(w.u("uRes"), W, H);
    gl.uniform4f(w.u("uCover"), (W - fw) / 2, (H - fh) / 2, 1 / fw, 1 / fh);
    gl.uniform4f(w.u("uMoon"), look.moon[0] * W, look.moon[1] * H, look.moon[2] * (W < 560 ? 0.72 : 1), look.moon[3]);
    gl.uniform4f(w.u("uPoolAt"), ...this.poolAt);
    one("uT", t % 2000);
    one("uStress", this.stress);
    one("uChop", Math.min(1, this.stress * 0.85 + look.rain * 0.2));
    one("uInkOn", this.inkOn ? 1 : 0);
    one("uWords", this.words);
    one("uTitle", this.inkOn ? this.title : 0);
    one("uPool", this.pool);
    one("uShade", this.shade);
    one("uDepth", look.depth);
    one("uSky", look.sky);
    one("uCaustics", look.caustics);
    one("uGlints", look.glints);
    one("uStars", look.stars);
    one("uMist", look.mist);
    rgb("uTint", look.tint);
    rgb("uDeep", look.deep);
    rgb("uSkyA", look.skyA);
    rgb("uSkyB", look.skyB);
    rgb("uCaustic", look.caustic);
    rgb("uMurk", look.murk);
    rgb("uInkTint", look.ink);
    rgb("uGlint", look.glint);
    rgb("uMoonTint", look.moonTint);
    rgb("uMistTint", look.mistTint);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Soften the picture if the device can't keep up. */
  watch(dt: number) {
    this.frames++;
    if (dt > 0.024) this.slow++;
    if (this.frames < 90) return;
    if (this.slow > 45 && this.quality > 0.5) {
      this.quality *= 0.78;
      if (this.ok) this.sizeCanvas();
    }
    this.frames = 0;
    this.slow = 0;
  }
}

/** A tileable texture: two cloud channels, a web of caustic light, and grain. */
function noiseTile(n: number): Uint8Array {
  const out = new Uint8Array(n * n * 4);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const layer = (cells: number) => {
    const g = Float32Array.from({ length: cells * cells }, rnd);
    return (x: number, y: number) => {
      const fx = (x / n) * cells;
      const fy = (y / n) * cells;
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      const sx = smooth(fx - x0);
      const sy = smooth(fy - y0);
      const at = (i: number, j: number) => g[((j + cells) % cells) * cells + ((i + cells) % cells)];
      const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
      const bot = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
      return top + (bot - top) * sy;
    };
  };
  const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const cloud = () => {
    const parts = [4, 8, 16, 32, 64].map((c, i) => ({ f: layer(c), w: 0.5 ** i }));
    return (x: number, y: number) => parts.reduce((s, p) => s + p.f(x, y) * p.w, 0) / 1.9375;
  };
  const A = cloud();
  const B = cloud();
  const cells = 7;
  const pts = Array.from({ length: cells * cells }, () => [rnd(), rnd()]);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const fx = (x / n) * cells;
      const fy = (y / n) * cells;
      let d1 = 9;
      let d2 = 9;
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const cx = Math.floor(fx) + i;
          const cy = Math.floor(fy) + j;
          const p = pts[((cy + cells) % cells) * cells + ((cx + cells) % cells)];
          const d = Math.hypot(cx + p[0] - fx, cy + p[1] - fy);
          if (d < d1) {
            d2 = d1;
            d1 = d;
          } else if (d < d2) d2 = d;
        }
      }
      const web = Math.max(0, 1 - (d2 - d1) / 0.34) ** 2.2;
      const k = (y * n + x) * 4;
      const stretch = (v: number) => Math.max(0, Math.min(255, (0.5 + (v - 0.5) * 1.9) * 255));
      out[k] = stretch(A(x, y));
      out[k + 1] = stretch(B(x, y));
      out[k + 2] = web * 255;
      out[k + 3] = 255;
    }
  }
  return out;
}
