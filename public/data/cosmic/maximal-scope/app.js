(() => {
  "use strict";

  const DATA = window.COSMIC_KG_DATA;
  if (!DATA) {
    console.error("COSMIC_KG_DATA not loaded.");
    return;
  }

  // -------------------------------------------------------------------------
  // 1. Minimal High-Speed Mat4 / Vec3 Math Utilities
  // -------------------------------------------------------------------------
  const Mat4 = {
    create: () => new Float32Array(16),
    perspective(out, fovy, aspect, near, far) {
      const f = 1.0 / Math.tan(fovy / 2);
      out.fill(0);
      out[0] = f / aspect;
      out[5] = f;
      out[10] = (far + near) / (near - far);
      out[11] = -1;
      out[14] = (2 * far * near) / (near - far);
      return out;
    },
    lookAt(out, eye, center, up) {
      let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
      let len = Math.hypot(zx, zy, zz) || 1;
      zx /= len; zy /= len; zz /= len;

      let xx = up[1] * zz - up[2] * zy;
      let xy = up[2] * zx - up[0] * zz;
      let xz = up[0] * zy - up[1] * zx;
      len = Math.hypot(xx, xy, xz) || 1;
      xx /= len; xy /= len; xz /= len;

      const yx = zy * xz - zz * xy;
      const yy = zz * xx - zx * xz;
      const yz = zx * xy - zy * xx;

      out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
      out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
      out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
      out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
      out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
      out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
      out[15] = 1;
      return out;
    },
    multiply(out, a, b) {
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
      for (let i = 0; i < 4; i++) {
        const b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
        out[i * 4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
        out[i * 4 + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
        out[i * 4 + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
        out[i * 4 + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
      }
      return out;
    },
  };

  function hexToRgb(hex) {
    const h = (hex || "#ffffff").replace("#", "");
    const n = parseInt(h.length === 3 ? h.split("").map(c => c + c).join("") : h, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  // -------------------------------------------------------------------------
  // 2. Graph Indexing & Spatial State
  // -------------------------------------------------------------------------
  const nodes = DATA.nodes.map((n, idx) => ({
    ...n,
    index: idx,
    baseX: n.x,
    baseY: n.y,
    baseZ: n.z,
    curX: n.x,
    curY: n.y,
    curZ: n.z,
    rgb: hexToRgb(n.color),
    glowRgb: hexToRgb(n.glow || n.color),
    phase: (idx * 1.6180339) % (Math.PI * 2),
    screenX: 0,
    screenY: 0,
    screenR: 0,
    screenDepth: 999,
    visible: true,
    filteredIn: true,
  }));

  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  const adj = new Map(nodes.map(n => [n.id, []]));

  const edges = DATA.edges
    .filter(e => nodeMap.has(e.source) && nodeMap.has(e.target))
    .map((e, idx) => {
      const s = nodeMap.get(e.source);
      const t = nodeMap.get(e.target);
      adj.get(e.source).push({ node: t, edge: e, dir: "out" });
      adj.get(e.target).push({ node: s, edge: e, dir: "in" });
      return {
        ...e,
        index: idx,
        sNode: s,
        tNode: t,
        rgb: hexToRgb(e.color || "#8ab4ff"),
      };
    });

  // Update header telemetry
  document.getElementById("stat-nodes").textContent = nodes.length;
  document.getElementById("stat-edges").textContent = edges.length;
  document.getElementById("stat-records").textContent =
    (DATA.metadata?.total_records_indexed || 0).toLocaleString();

  // -------------------------------------------------------------------------
  // 3. WebGL2 Setup & Geometry Builders
  // -------------------------------------------------------------------------
  const glCanvas = document.getElementById("cosmos-canvas");
  const hudCanvas = document.getElementById("hud-canvas");
  const hudCtx = hudCanvas.getContext("2d");

  const gl = glCanvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
  if (!gl) {
    alert("WebGL2 is required to view the 3D Cosmic Knowledge Graph.");
    return;
  }

  function compileShader(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error("Shader compile error:", gl.getShaderInfoLog(sh), src);
      return null;
    }
    return sh;
  }

  function createProgram(vsSrc, fsSrc) {
    const p = gl.createProgram();
    const vs = compileShader(gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl.FRAGMENT_SHADER, fsSrc);
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.error("Program link error:", gl.getProgramInfoLog(p));
    }
    return p;
  }

  // --- Geometry: UV Sphere ---
  function createSphereGeometry(latBands = 40, lonBands = 48) {
    const pos = [];
    const norm = [];
    const uv = [];
    const indices = [];
    for (let lat = 0; lat <= latBands; lat++) {
      const theta = (lat * Math.PI) / latBands;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      for (let lon = 0; lon <= lonBands; lon++) {
        const phi = (lon * 2 * Math.PI) / lonBands;
        const x = Math.cos(phi) * sinT;
        const y = cosT;
        const z = Math.sin(phi) * sinT;
        pos.push(x, y, z);
        norm.push(x, y, z);
        uv.push(lon / lonBands, lat / latBands);
      }
    }
    for (let lat = 0; lat < latBands; lat++) {
      for (let lon = 0; lon < lonBands; lon++) {
        const a = lat * (lonBands + 1) + lon;
        const b = a + lonBands + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const bindAttr = (loc, data, size) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };
    bindAttr(0, pos, 3);
    bindAttr(1, norm, 3);
    bindAttr(2, uv, 2);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: indices.length };
  }

  // --- Geometry: Ring (for Saturn, Uranus, Rahu, Ketu, Brihaspati Aura) ---
  function createRingGeometry(innerR = 1.35, outerR = 2.45, segs = 96) {
    const pos = [];
    const uv = [];
    const indices = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      pos.push(c * innerR, 0, s * innerR);
      uv.push(0, i / segs);
      pos.push(c * outerR, 0, s * outerR);
      uv.push(1, i / segs);
    }
    for (let i = 0; i < segs; i++) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const b0 = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b0);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    const b1 = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b1);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uv), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: indices.length };
  }

  const sphereGeo = createSphereGeometry(40, 48);
  const ringGeo = createRingGeometry(1.38, 2.52, 96);

  // -------------------------------------------------------------------------
  // 4. Shaders
  // -------------------------------------------------------------------------

  // A. Procedural 3D Planetary Shader (FBM storms, bands, craters, Fresnel rim)
  const planetProg = createProgram(
    `#version 300 es
    layout(location=0) in vec3 aPos;
    layout(location=1) in vec3 aNorm;
    layout(location=2) in vec2 aUv;
    uniform mat4 uVP;
    uniform vec3 uCenter;
    uniform float uRadius;
    uniform float uSpin;
    uniform float uTilt;
    out vec3 vWorldPos;
    out vec3 vNorm;
    out vec3 vLocal;
    out vec2 vUv;
    void main() {
      // Spin around Y then apply axial tilt around Z
      float cs = cos(uSpin), ss = sin(uSpin);
      vec3 p = vec3(aPos.x * cs - aPos.z * ss, aPos.y, aPos.x * ss + aPos.z * cs);
      float ct = cos(uTilt), st = sin(uTilt);
      p = vec3(p.x * ct - p.y * st, p.x * st + p.y * ct, p.z);
      vLocal = aPos;
      vNorm = normalize(vec3(
        (aNorm.x * cs - aNorm.z * ss) * ct - aNorm.y * st,
        (aNorm.x * cs - aNorm.z * ss) * st + aNorm.y * ct,
        aNorm.x * ss + aNorm.z * cs
      ));
      vec3 world = uCenter + p * uRadius;
      vWorldPos = world;
      vUv = aUv;
      gl_Position = uVP * vec4(world, 1.0);
    }`,
    `#version 300 es
    precision highp float;
    in vec3 vWorldPos;
    in vec3 vNorm;
    in vec3 vLocal;
    in vec2 vUv;
    uniform vec3 uCamPos;
    uniform vec3 uSunPos;
    uniform vec3 uColor;
    uniform vec3 uGlow;
    uniform int uStyle; // 0=sun,1=jupiter,2=saturn,3=moon,4=mars,5=venus,6=mercury,7=rahu,8=ketu,9=uranus,10=neptune,11=pluto,12=chiron
    uniform float uTime;
    uniform float uAlpha;
    out vec4 fragColor;

    float hash(vec3 p) {
      p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }
    float noise(vec3 x) {
      vec3 i = floor(x);
      vec3 f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
            mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
        mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
            mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
        f.z
      );
    }
    float fbm(vec3 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p = p * 2.07 + vec3(1.7, 9.2, 4.3);
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec3 N = normalize(vNorm);
      vec3 V = normalize(uCamPos - vWorldPos);
      vec3 L = normalize(uSunPos - vWorldPos);
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.6);
      float diff = max(dot(N, L), 0.0);
      vec3 H = normalize(L + V);
      float spec = pow(max(dot(N, H), 0.0), 28.0);

      vec3 p = normalize(vLocal);
      float n = fbm(p * 3.8 + vec3(uTime * 0.03, 0.0, 0.0));
      vec3 albedo = uColor;

      if (uStyle == 0) {
        // Sun / Surya: blazing animated plasma
        float plasma = fbm(p * 6.5 + vec3(uTime * 0.22, -uTime * 0.15, uTime * 0.1));
        vec3 hot = vec3(1.0, 0.96, 0.78);
        vec3 deep = vec3(1.0, 0.42, 0.05);
        albedo = mix(deep, hot, smoothstep(0.28, 0.82, plasma));
        albedo += vec3(1.0, 0.75, 0.2) * fresnel * 1.4;
        fragColor = vec4(albedo, uAlpha);
        return;
      } else if (uStyle == 1) {
        // Jupiter / Brihaspati: rich equatorial belts + Great Spot
        float lat = p.y * 9.0 + fbm(p * 4.5 + vec3(uTime * 0.04, 0.0, 0.0)) * 2.2;
        float band = 0.5 + 0.5 * sin(lat * 2.6);
        float spot = exp(-length(p - normalize(vec3(0.75, -0.25, 0.6))) * 6.5);
        vec3 cCream = vec3(1.0, 0.92, 0.74);
        vec3 cAmber = vec3(0.86, 0.55, 0.22);
        vec3 cSapphire = vec3(0.32, 0.48, 0.76);
        albedo = mix(cAmber, cCream, band);
        albedo = mix(albedo, cSapphire, smoothstep(0.55, 0.85, n) * 0.35);
        albedo = mix(albedo, vec3(0.95, 0.38, 0.18), spot * 0.85);
      } else if (uStyle == 2) {
        // Saturn / Shani: subtle banded ochre & sapphire-indigo haze
        float band = 0.5 + 0.5 * sin(p.y * 16.0 + n * 2.0);
        albedo = mix(vec3(0.65, 0.58, 0.45), vec3(0.95, 0.86, 0.64), band);
        albedo = mix(albedo, vec3(0.45, 0.54, 0.88), fresnel * 0.4);
      } else if (uStyle == 3) {
        // Moon / Chandra: cratered regolith
        float cr = fbm(p * 8.0);
        float maria = smoothstep(0.42, 0.65, n);
        albedo = mix(vec3(0.58, 0.64, 0.74), vec3(0.94, 0.96, 1.0), maria * 0.7 + cr * 0.3);
      } else if (uStyle == 4) {
        // Mars / Mangal: iron oxide + dark canyons + polar cap
        float cap = smoothstep(0.84, 0.95, abs(p.y));
        albedo = mix(vec3(0.52, 0.14, 0.08), vec3(0.96, 0.44, 0.25), n);
        albedo = mix(albedo, vec3(0.95, 0.92, 0.92), cap);
      } else if (uStyle == 5) {
        // Venus / Shukra: pearlescent golden-rose swirls
        float swirl = fbm(p * 4.5 + vec3(uTime * 0.08, p.y * 2.0, 0.0));
        albedo = mix(vec3(0.92, 0.55, 0.75), vec3(1.0, 0.91, 0.78), swirl);
      } else if (uStyle == 7 || uStyle == 8) {
        // Rahu / Ketu shadow nodes: dark eclipsing heart + electric rim vortex
        float vtx = fbm(p * 6.0 + vec3(0.0, uTime * 0.25, uTime * 0.18));
        albedo = mix(vec3(0.06, 0.04, 0.12), uColor, vtx * 0.65);
        albedo += uGlow * fresnel * 2.2;
        fragColor = vec4(albedo, uAlpha);
        return;
      } else {
        // Mercury / Outer worlds: procedural atmospheric or rocky bands
        float band = fbm(p * 5.0 + vec3(0.0, p.y * 3.0, 0.0));
        albedo = mix(uColor * 0.55, uColor * 1.15, band);
      }

      // Self-luminous cosmic lighting + solar directional light + atmospheric Fresnel
      vec3 lit = albedo * (0.48 + 0.78 * diff) + uGlow * fresnel * 1.35 + vec3(1.0) * spec * 0.22;
      fragColor = vec4(lit, uAlpha);
    }`
  );

  // B. Planetary Ring Shader
  const ringProg = createProgram(
    `#version 300 es
    layout(location=0) in vec3 aPos;
    layout(location=1) in vec2 aUv;
    uniform mat4 uVP;
    uniform vec3 uCenter;
    uniform float uScale;
    uniform float uTilt;
    uniform float uTime;
    out vec2 vUv;
    void main() {
      float ct = cos(uTilt), st = sin(uTilt);
      vec3 p = aPos * uScale;
      float rot = uTime * 0.12;
      float cr = cos(rot), sr = sin(rot);
      p = vec3(p.x * cr - p.z * sr, p.y, p.x * sr + p.z * cr);
      p = vec3(p.x * ct - p.y * st, p.x * st + p.y * ct, p.z);
      vUv = aUv;
      gl_Position = uVP * vec4(uCenter + p, 1.0);
    }`,
    `#version 300 es
    precision highp float;
    in vec2 vUv;
    uniform vec3 uColor;
    uniform float uAlpha;
    out vec4 fragColor;
    void main() {
      float r = vUv.x;
      float bands = 0.55 + 0.45 * sin(r * 38.0) * cos(r * 13.0);
      float cassini = smoothstep(0.04, 0.11, abs(r - 0.62));
      float edgeFade = smoothstep(0.0, 0.12, r) * smoothstep(1.0, 0.84, r);
      float a = edgeFade * bands * cassini * 0.72 * uAlpha;
      fragColor = vec4(uColor * (0.85 + 0.35 * bands), a);
    }`
  );

  // C. Radiant Ball-Light & Starfield Point Sprite Shader
  const orbProg = createProgram(
    `#version 300 es
    layout(location=0) in vec3 aPos;
    layout(location=1) in vec3 aColor;
    layout(location=2) in vec3 aGlow;
    layout(location=3) in float aSize;
    layout(location=4) in float aAlpha;
    uniform mat4 uVP;
    uniform float uPixelRatio;
    uniform float uBloom;
    out vec3 vColor;
    out vec3 vGlow;
    out float vAlpha;
    void main() {
      vec4 clip = uVP * vec4(aPos, 1.0);
      gl_Position = clip;
      float dist = max(clip.w, 1.0);
      gl_PointSize = clamp((aSize * 540.0 * uPixelRatio * uBloom) / dist, 1.5, 190.0);
      vColor = aColor;
      vGlow = aGlow;
      vAlpha = aAlpha;
    }`,
    `#version 300 es
    precision highp float;
    in vec3 vColor;
    in vec3 vGlow;
    in float vAlpha;
    out vec4 fragColor;
    void main() {
      vec2 d = gl_PointCoord * 2.0 - 1.0;
      float r = length(d);
      if (r > 1.0) discard;
      // Jewel-like ball-lighted orb: hot pearl core + spherical shading + soft bloom halo
      float core = exp(-r * r * 26.0);
      float sphereBody = smoothstep(0.46, 0.16, r) * (0.75 + 0.35 * clamp(1.0 - length(d - vec2(-0.12, -0.14)) * 2.2, 0.0, 1.0));
      float halo = exp(-r * 3.6) * 0.78 + pow(max(0.0, 1.0 - r), 2.8) * 0.32;
      vec3 col = mix(vGlow, vColor, smoothstep(0.55, 0.1, r)) * (sphereBody * 1.15 + halo * 0.95);
      col += vec3(1.0, 0.98, 0.92) * core * 1.25;
      float alpha = clamp((core + sphereBody * 0.9 + halo * 0.75) * vAlpha, 0.0, 1.0);
      fragColor = vec4(col * alpha, alpha);
    }`
  );

  // D. Twinkling Multi-Spectral Starfield & Nebulae Shader
  const starProg = createProgram(
    `#version 300 es
    layout(location=0) in vec3 aPos;
    layout(location=1) in vec3 aColor;
    layout(location=2) in float aSize;
    layout(location=3) in float aPhase;
    uniform mat4 uVP;
    uniform float uTime;
    uniform float uPixelRatio;
    out vec3 vColor;
    out float vTwinkle;
    void main() {
      vec4 clip = uVP * vec4(aPos, 1.0);
      gl_Position = clip;
      float dist = max(clip.w, 1.0);
      float tw = 0.65 + 0.35 * sin(uTime * 1.7 + aPhase);
      gl_PointSize = clamp((aSize * 280.0 * uPixelRatio * tw) / dist, 1.0, 48.0);
      vColor = aColor;
      vTwinkle = tw;
    }`,
    `#version 300 es
    precision highp float;
    in vec3 vColor;
    in float vTwinkle;
    out vec4 fragColor;
    void main() {
      vec2 d = gl_PointCoord * 2.0 - 1.0;
      float r = length(d);
      if (r > 1.0) discard;
      float g = exp(-r * r * 6.5) * vTwinkle;
      fragColor = vec4(vColor * g, g);
    }`
  );

  // E. Luminous Energy-Beam Line Shader
  const lineProg = createProgram(
    `#version 300 es
    layout(location=0) in vec3 aPos;
    layout(location=1) in vec4 aColor;
    uniform mat4 uVP;
    out vec4 vColor;
    void main() {
      gl_Position = uVP * vec4(aPos, 1.0);
      vColor = aColor;
    }`,
    `#version 300 es
    precision highp float;
    in vec4 vColor;
    out vec4 fragColor;
    void main() {
      fragColor = vec4(vColor.rgb * vColor.a, vColor.a);
    }`
  );

  // -------------------------------------------------------------------------
  // 5. Static Starry Void & Sacred Ecliptic Buffers
  // -------------------------------------------------------------------------
  const STAR_COUNT = 6800;
  const NEBULA_COUNT = 95;
  const starPos = new Float32Array((STAR_COUNT + NEBULA_COUNT) * 3);
  const starCol = new Float32Array((STAR_COUNT + NEBULA_COUNT) * 3);
  const starSize = new Float32Array(STAR_COUNT + NEBULA_COUNT);
  const starPhase = new Float32Array(STAR_COUNT + NEBULA_COUNT);

  const spectralPalette = [
    [0.68, 0.84, 1.0],
    [0.92, 0.96, 1.0],
    [1.0, 0.94, 0.78],
    [1.0, 0.80, 0.56],
    [0.86, 0.74, 1.0],
  ];

  // Deterministic pseudo-random generator for stable starfields
  let seed = 42108;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < STAR_COUNT; i++) {
    const u = rand() * 2 - 1;
    const phi = rand() * Math.PI * 2;
    const r = 135 + Math.pow(rand(), 0.75) * 620;
    const s = Math.sqrt(1 - u * u);
    starPos[i * 3] = r * s * Math.cos(phi);
    starPos[i * 3 + 1] = r * u * 0.85;
    starPos[i * 3 + 2] = r * s * Math.sin(phi);
    const c = spectralPalette[Math.floor(rand() * spectralPalette.length)];
    const bright = 0.55 + rand() * 0.55;
    starCol[i * 3] = c[0] * bright;
    starCol[i * 3 + 1] = c[1] * bright;
    starCol[i * 3 + 2] = c[2] * bright;
    starSize[i] = 0.45 + Math.pow(rand(), 2.4) * 2.1;
    starPhase[i] = rand() * Math.PI * 2;
  }

  // Deep Nebula Clouds in the void
  const nebulaPalette = [
    [0.09, 0.14, 0.34],
    [0.24, 0.10, 0.36],
    [0.32, 0.18, 0.06],
    [0.06, 0.22, 0.30],
  ];
  for (let i = 0; i < NEBULA_COUNT; i++) {
    const idx = STAR_COUNT + i;
    const ang = rand() * Math.PI * 2;
    const r = 90 + rand() * 145;
    starPos[idx * 3] = r * Math.cos(ang);
    starPos[idx * 3 + 1] = (rand() - 0.5) * 90;
    starPos[idx * 3 + 2] = r * Math.sin(ang);
    const c = nebulaPalette[i % nebulaPalette.length];
    starCol[idx * 3] = c[0] * 0.26;
    starCol[idx * 3 + 1] = c[1] * 0.26;
    starCol[idx * 3 + 2] = c[2] * 0.26;
    starSize[idx] = 28 + rand() * 34;
    starPhase[idx] = rand() * Math.PI * 2;
  }

  const starVAO = gl.createVertexArray();
  gl.bindVertexArray(starVAO);
  const makeStarBuf = (loc, arr, size) => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  };
  makeStarBuf(0, starPos, 3);
  makeStarBuf(1, starCol, 3);
  makeStarBuf(2, starSize, 1);
  makeStarBuf(3, starPhase, 1);
  gl.bindVertexArray(null);

  // Sacred Celestial Orbit & Ecliptic Ring Lines
  const ringSegs = 128;
  const orbitRadii = [11.5, 16.5, 22.0, 27.5, 34.0, 42.0, 50.0, 56.5, 62.0, 76.0, 95.0];
  const orbitVerts = [];
  const orbitCols = [];
  for (const r of orbitRadii) {
    const isZodiac = r === 76.0;
    const isNakshatra = r === 95.0;
    const col = isZodiac
      ? [0.42, 0.68, 1.0, 0.20]
      : isNakshatra
      ? [0.76, 0.54, 1.0, 0.16]
      : [0.98, 0.78, 0.35, 0.12];
    for (let i = 0; i < ringSegs; i++) {
      const a0 = (i / ringSegs) * Math.PI * 2;
      const a1 = ((i + 1) / ringSegs) * Math.PI * 2;
      orbitVerts.push(r * Math.cos(a0), 0, r * Math.sin(a0), r * Math.cos(a1), 0, r * Math.sin(a1));
      orbitCols.push(...col, ...col);
    }
  }
  const orbitLineCount = orbitVerts.length / 3;
  const orbitVAO = gl.createVertexArray();
  gl.bindVertexArray(orbitVAO);
  makeStarBuf(0, new Float32Array(orbitVerts), 3);
  makeStarBuf(1, new Float32Array(orbitCols), 4);
  gl.bindVertexArray(null);

  // Dynamic buffers for Orbs (Nodes + Galilean moons + Traveling link pulses), and Edges
  const MAX_ORBS = nodes.length + 12 + edges.length * 2;
  const orbPosBuf = gl.createBuffer();
  const orbColBuf = gl.createBuffer();
  const orbGlowBuf = gl.createBuffer();
  const orbSizeBuf = gl.createBuffer();
  const orbAlphaBuf = gl.createBuffer();
  const orbVAO = gl.createVertexArray();
  gl.bindVertexArray(orbVAO);
  const setupDyn = (loc, buf, size, byteLen) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, byteLen, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  };
  setupDyn(0, orbPosBuf, 3, MAX_ORBS * 12);
  setupDyn(1, orbColBuf, 3, MAX_ORBS * 12);
  setupDyn(2, orbGlowBuf, 3, MAX_ORBS * 12);
  setupDyn(3, orbSizeBuf, 1, MAX_ORBS * 4);
  setupDyn(4, orbAlphaBuf, 1, MAX_ORBS * 4);
  gl.bindVertexArray(null);

  const orbPosArr = new Float32Array(MAX_ORBS * 3);
  const orbColArr = new Float32Array(MAX_ORBS * 3);
  const orbGlowArr = new Float32Array(MAX_ORBS * 3);
  const orbSizeArr = new Float32Array(MAX_ORBS);
  const orbAlphaArr = new Float32Array(MAX_ORBS);

  const edgePosBuf = gl.createBuffer();
  const edgeColBuf = gl.createBuffer();
  const edgeVAO = gl.createVertexArray();
  gl.bindVertexArray(edgeVAO);
  setupDyn(0, edgePosBuf, 3, edges.length * 2 * 12);
  setupDyn(1, edgeColBuf, 4, edges.length * 2 * 16);
  gl.bindVertexArray(null);
  const edgePosArr = new Float32Array(edges.length * 6);
  const edgeColArr = new Float32Array(edges.length * 8);

  // -------------------------------------------------------------------------
  // 6. Camera, Real-Time Cursor Pointer Motion & Interaction State
  // -------------------------------------------------------------------------
  const state = {
    yaw: 0.55,
    pitch: 0.34,
    dist: 138,
    targetYaw: 0.55,
    targetPitch: 0.34,
    targetDist: 138,
    targetFocus: [0, 2, 0],
    currentFocus: [0, 2, 0],
    // Real-time cursor tracking (-1..1)
    mouseX: 0,
    mouseY: 0,
    smoothMouseX: 0,
    smoothMouseY: 0,
    screenMouseX: -999,
    screenMouseY: -999,
    cursorStrength: 1.15,
    bloomStrength: 1.25,
    orbitsLive: true,
    showLabels: true,
    showAllLinks: true,
    activeFilter: "all",
    hoveredNode: null,
    selectedNode: null,
    drawerOffset: 0,
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragMoved: false,
    simTime: 0,
    lastFrame: performance.now(),
  };

  // Filter logic
  function applyFilter(filter) {
    state.activeFilter = filter;
    for (const n of nodes) {
      if (filter === "all") {
        n.filteredIn = true;
      } else if (filter === "navagraha") {
        n.filteredIn = n.category === "planet";
      } else if (filter === "vedic_jupiter") {
        n.filteredIn = n.group === "vedic_jupiter" || n.id === "planet:jupiter" || n.datasets.includes("vedic_jupiter_knowledge_graph.sql");
      } else {
        n.filteredIn = n.group === filter || n.category === "planet";
      }
    }
  }

  // Smooth fly-to node
  function focusNode(node, zoomDist = null) {
    if (!node) return;
    state.selectedNode = node;
    state.targetFocus = [node.curX, node.curY, node.curZ];
    state.targetDist = zoomDist || (node.category === "planet" ? Math.max(18, node.radius * 8.5) : 34);
    openInspector(node);
  }

  function resetExpanse() {
    state.selectedNode = null;
    state.targetFocus = [0, 2, 0];
    state.targetDist = 138;
    state.targetYaw = 0.55;
    state.targetPitch = 0.34;
    closeInspector();
  }

  // -------------------------------------------------------------------------
  // 7. Pointer & Controls Listeners
  // -------------------------------------------------------------------------
  glCanvas.addEventListener("pointermove", (e) => {
    const rect = glCanvas.getBoundingClientRect();
    state.screenMouseX = e.clientX - rect.left;
    state.screenMouseY = e.clientY - rect.top;
    state.mouseX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    state.mouseY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);

    if (state.dragging) {
      const dx = e.clientX - state.dragStartX;
      const dy = e.clientY - state.dragStartY;
      if (Math.hypot(dx, dy) > 4) state.dragMoved = true;
      state.targetYaw -= dx * 0.0055;
      state.targetPitch = Math.max(-1.35, Math.min(1.35, state.targetPitch - dy * 0.0055));
      state.dragStartX = e.clientX;
      state.dragStartY = e.clientY;
    }
  });

  glCanvas.addEventListener("pointerdown", (e) => {
    state.dragging = true;
    state.dragMoved = false;
    state.dragStartX = e.clientX;
    state.dragStartY = e.clientY;
  });

  window.addEventListener("pointerup", () => {
    if (state.dragging && !state.dragMoved) {
      if (state.hoveredNode) {
        focusNode(state.hoveredNode);
      }
    }
    state.dragging = false;
  });

  glCanvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.1 : 0.9;
    state.targetDist = Math.max(10, Math.min(280, state.targetDist * factor));
  }, { passive: false });

  // UI Bindings
  document.querySelectorAll("#filter-pills .pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#filter-pills .pill").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      applyFilter(btn.dataset.filter);
    });
  });

  document.querySelectorAll(".tour-btn[data-focus]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const n = nodeMap.get(btn.dataset.focus);
      if (n) focusNode(n);
    });
  });

  document.getElementById("btn-reset-view").addEventListener("click", resetExpanse);
  document.getElementById("ctrl-cursor").addEventListener("input", (e) => {
    state.cursorStrength = parseFloat(e.target.value);
  });
  document.getElementById("ctrl-bloom").addEventListener("input", (e) => {
    state.bloomStrength = parseFloat(e.target.value);
  });

  const btnOrbit = document.getElementById("btn-orbit");
  btnOrbit.addEventListener("click", () => {
    state.orbitsLive = !state.orbitsLive;
    btnOrbit.classList.toggle("active", state.orbitsLive);
    btnOrbit.textContent = state.orbitsLive ? "Orbits: Live" : "Orbits: Paused";
  });

  const btnLabels = document.getElementById("btn-labels");
  btnLabels.addEventListener("click", () => {
    state.showLabels = !state.showLabels;
    btnLabels.classList.toggle("active", state.showLabels);
    btnLabels.textContent = state.showLabels ? "Labels: On" : "Labels: Off";
  });

  const btnLinks = document.getElementById("btn-links");
  btnLinks.addEventListener("click", () => {
    state.showAllLinks = !state.showAllLinks;
    btnLinks.classList.toggle("active", state.showAllLinks);
    btnLinks.textContent = state.showAllLinks ? "All Links: On" : "All Links: Focus";
  });

  // Search box
  const searchInput = document.getElementById("search-input");
  const searchResults = document.getElementById("search-results");
  searchInput.addEventListener("input", () => {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) {
      searchResults.classList.add("hidden");
      return;
    }
    const matches = nodes
      .filter(n =>
        n.label.toLowerCase().includes(q) ||
        (n.sanskrit && n.sanskrit.toLowerCase().includes(q)) ||
        n.category.toLowerCase().includes(q)
      )
      .slice(0, 14);
    if (!matches.length) {
      searchResults.classList.add("hidden");
      return;
    }
    searchResults.innerHTML = matches
      .map(
        n => `<div class="search-item" data-id="${escHtml(n.id)}">
          <span>${escHtml(n.label)}${n.sanskrit ? ` <small style="color:#fbbf24">${escHtml(n.sanskrit)}</small>` : ""}</span>
          <span class="search-item-cat">${escHtml(n.category)}</span>
        </div>`
      )
      .join("");
    searchResults.classList.remove("hidden");
    searchResults.querySelectorAll(".search-item").forEach((el) => {
      el.addEventListener("click", () => {
        const n = nodeMap.get(el.dataset.id);
        if (n) focusNode(n);
        searchResults.classList.add("hidden");
        searchInput.value = "";
      });
    });
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".search-wrap")) searchResults.classList.add("hidden");
  });

  // -------------------------------------------------------------------------
  // 8. Inspector Drawer & Tooltip
  // -------------------------------------------------------------------------
  const drawer = document.getElementById("inspector-drawer");
  const drawerContent = document.getElementById("inspector-content");
  const tooltip = document.getElementById("hover-tooltip");

  function closeInspector() {
    drawer.classList.add("hidden");
    document.body.classList.remove("inspector-open");
  }
  document.getElementById("btn-close-inspector").addEventListener("click", () => {
    state.selectedNode = null;
    closeInspector();
  });

  function escHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /** Only http(s) links may be rendered; anything else (javascript:, data:) becomes inert. */
  function safeUrl(url) {
    try {
      const parsed = new URL(String(url || ""), window.location.href);
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "#";
    } catch {
      return "#";
    }
  }

  function openInspector(node) {
    const neighbors = adj.get(node.id) || [];
    // Deduplicate neighbor chips
    const seen = new Set();
    const chipList = [];
    for (const item of neighbors) {
      const key = `${escHtml(item.node.id)}:${escHtml(item.edge.relation)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      chipList.push(item);
      if (chipList.length >= 28) break;
    }

    const metaEntries = Object.entries(node.meta || {}).filter(
      ([k, v]) => v !== null && v !== undefined && v !== "" && !["planet_shader", "has_rings", "ring_color", "has_moons", "orbit_r", "orbit_y", "orbit_angle"].includes(k)
    );

    let html = `
      <span class="insp-badge">${escHtml(node.category)} · ${node.mentions.toLocaleString()} mentions</span>
      <h2 class="insp-title">${escHtml(node.label)}</h2>
      ${node.sanskrit ? `<div class="insp-sanskrit">${escHtml(node.sanskrit)}</div>` : ""}
      <p class="insp-summary">${escHtml(node.summary)}</p>
    `;

    if (metaEntries.length) {
      html += `<div class="insp-section"><h3>Vedic &amp; Cosmic Attributes</h3><div class="kv-grid">`;
      for (const [k, v] of metaEntries) {
        const val = Array.isArray(v) ? v.join(", ") : typeof v === "object" ? JSON.stringify(v) : String(v);
        html += `<div class="kv-card"><div class="kv-label">${escHtml(k.replace(/_/g, " "))}</div><div class="kv-val">${escHtml(val)}</div></div>`;
      }
      html += `</div></div>`;
    }

    if (chipList.length) {
      html += `<div class="insp-section"><h3>Connected Linkings (${neighbors.length})</h3><div class="link-chips">`;
      for (const item of chipList) {
        html += `<button class="link-chip" data-jump="${escHtml(item.node.id)}"><span class="link-rel">${escHtml(item.edge.relation.replace(/_/g, " "))}</span>${escHtml(item.node.label)}</button>`;
      }
      html += `</div></div>`;
    }

    if (node.claims && node.claims.length) {
      html += `<div class="insp-section"><h3>Vedic SQL Provenance (${node.claims.length})</h3>`;
      for (const cl of node.claims.slice(0, 8)) {
        html += `<div class="claim-card"><p>${escHtml(cl.text)}</p>`;
        if (cl.sources && cl.sources.length) {
          html += `<div class="claim-sources">` + cl.sources.map(s => `<a href="${escHtml(safeUrl(s.url))}" target="_blank" rel="noopener noreferrer">↗ ${escHtml(s.label)}</a>`).join("") + `</div>`;
        }
        html += `</div>`;
      }
      html += `</div>`;
    }

    if (node.excerpts && node.excerpts.length) {
      html += `<div class="insp-section"><h3>Dataset Excerpts (${(node.datasets || []).length} sources)</h3>`;
      for (const ex of node.excerpts) {
        html += `<div class="excerpt-card"><div class="excerpt-src">${escHtml(ex.source)} · ${escHtml(ex.title)}</div><p>${escHtml(ex.text)}</p></div>`;
      }
      html += `</div>`;
    }

    drawerContent.innerHTML = html;
    drawerContent.querySelectorAll(".link-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = nodeMap.get(btn.dataset.jump);
        if (target) focusNode(target);
      });
    });
    drawer.classList.remove("hidden");
    document.body.classList.add("inspector-open");
  }

  function updateTooltip(node) {
    if (!node || state.dragging) {
      tooltip.classList.add("hidden");
      return;
    }
    const connCount = (adj.get(node.id) || []).length;
    tooltip.innerHTML = `
      <div><span class="tt-title">${escHtml(node.label)}</span>${node.sanskrit ? `<span class="tt-sanskrit">${escHtml(node.sanskrit)}</span>` : ""}</div>
      <div class="tt-meta">${escHtml(node.category)} · ${connCount} linkings · ${node.mentions.toLocaleString()} mentions</div>
      <div class="tt-desc">${escHtml(node.summary)}</div>
    `;
    const tx = Math.min(window.innerWidth - 300, state.screenMouseX + 18);
    const ty = Math.min(window.innerHeight - 140, state.screenMouseY + 18);
    tooltip.style.left = `${Math.max(12, tx)}px`;
    tooltip.style.top = `${Math.max(12, ty)}px`;
    tooltip.classList.remove("hidden");
  }

  // -------------------------------------------------------------------------
  // 9. Main Animation & Render Loop (60 FPS)
  // -------------------------------------------------------------------------
  const projMat = Mat4.create();
  const viewMat = Mat4.create();
  const vpMat = Mat4.create();

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    glCanvas.width = Math.floor(w * dpr);
    glCanvas.height = Math.floor(h * dpr);
    hudCanvas.width = Math.floor(w * dpr);
    hudCanvas.height = Math.floor(h * dpr);
    hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    gl.viewport(0, 0, glCanvas.width, glCanvas.height);
  }
  window.addEventListener("resize", resize);
  resize();

  const PLANET_STYLE_MAP = {
    sun: 0, jupiter: 1, saturn: 2, moon: 3, mars: 4, venus: 5,
    mercury: 6, rahu: 7, ketu: 8, uranus: 9, neptune: 10, pluto: 11, chiron: 12,
  };

  function render(now) {
    const dt = Math.min(0.05, (now - state.lastFrame) / 1000);
    state.lastFrame = now;
    if (state.orbitsLive) {
      state.simTime += dt;
    }
    const t = now * 0.001;
    const orbitT = state.simTime;

    // 1. Smoothly damp cursor pointer & camera
    state.smoothMouseX += (state.mouseX - state.smoothMouseX) * 0.085;
    state.smoothMouseY += (state.mouseY - state.smoothMouseY) * 0.085;

    state.yaw += (state.targetYaw - state.yaw) * 0.08;
    state.pitch += (state.targetPitch - state.pitch) * 0.08;
    state.dist += (state.targetDist - state.dist) * 0.08;
    for (let k = 0; k < 3; k++) {
      state.currentFocus[k] += (state.targetFocus[k] - state.currentFocus[k]) * 0.08;
    }

    // Real-time cursor-driven parallax camera steering + gentle cosmic drift
    const effYaw = state.yaw + state.smoothMouseX * 0.38 * state.cursorStrength + Math.sin(t * 0.09) * 0.04;
    const effPitch = Math.max(-1.42, Math.min(1.42, state.pitch - state.smoothMouseY * 0.28 * state.cursorStrength));
    const camX = state.currentFocus[0] + state.dist * Math.cos(effPitch) * Math.sin(effYaw);
    const camY = state.currentFocus[1] + state.dist * Math.sin(effPitch);
    const camZ = state.currentFocus[2] + state.dist * Math.cos(effPitch) * Math.cos(effYaw);

    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    Mat4.perspective(projMat, 0.78, aspect, 0.4, 1500);
    Mat4.lookAt(viewMat, [camX, camY, camZ], state.currentFocus, [0, 1, 0]);
    Mat4.multiply(vpMat, projMat, viewMat);

    // 2. Update Orbital Positions + Cursor Magnetic Ripple
    const cursorWorldOffsetX = state.smoothMouseX * 2.8 * state.cursorStrength;
    const cursorWorldOffsetY = state.smoothMouseY * 2.1 * state.cursorStrength;

    for (const n of nodes) {
      if (n.category === "planet" && n.meta && n.meta.orbit_r > 0) {
        const r = n.meta.orbit_r;
        const speed = 0.22 / Math.sqrt(r);
        const ang = (n.meta.orbit_angle || 0) + orbitT * speed;
        n.curX = r * Math.cos(ang);
        n.curZ = r * Math.sin(ang);
        n.curY = (n.meta.orbit_y || 0) + Math.sin(t * 0.8 + n.phase) * 0.5;
      } else if (n.group === "vedic_jupiter") {
        // Keep Jupiter's Vedic constellation anchored around Brihaspati in real time
        const jup = nodeMap.get("planet:jupiter");
        const jBase = jup ? [jup.curX - jup.baseX, jup.curY - jup.baseY, jup.curZ - jup.baseZ] : [0, 0, 0];
        const floatY = Math.sin(t * 0.9 + n.phase) * 0.75;
        n.curX = n.baseX + jBase[0] + Math.cos(t * 0.35 + n.phase) * 0.45;
        n.curY = n.baseY + jBase[1] + floatY;
        n.curZ = n.baseZ + jBase[2] + Math.sin(t * 0.35 + n.phase) * 0.45;
      } else {
        const swirl = orbitT * 0.015;
        const cs = Math.cos(swirl), sn = Math.sin(swirl);
        n.curX = n.baseX * cs - n.baseZ * sn;
        n.curZ = n.baseX * sn + n.baseZ * cs;
        n.curY = n.baseY + Math.sin(t * 0.7 + n.phase) * 0.65;
      }

      // Subtle real-time cursor field response per orb
      n.curX += cursorWorldOffsetX * Math.sin(n.phase) * 0.25;
      n.curY += cursorWorldOffsetY * Math.cos(n.phase) * 0.25;
    }

    // Keep camera locked cleanly if following a moving planet
    if (state.selectedNode) {
      state.targetFocus = [state.selectedNode.curX, state.selectedNode.curY, state.selectedNode.curZ];
    }

    // 3. Project Nodes to Screen Space for Hover Raycasting & Labels
    const w = window.innerWidth;
    const h = window.innerHeight;
    let bestHover = null;
    let bestDist = Infinity;

    for (const n of nodes) {
      const cx = vpMat[0] * n.curX + vpMat[4] * n.curY + vpMat[8] * n.curZ + vpMat[12];
      const cy = vpMat[1] * n.curX + vpMat[5] * n.curY + vpMat[9] * n.curZ + vpMat[13];
      const cw = vpMat[3] * n.curX + vpMat[7] * n.curY + vpMat[11] * n.curZ + vpMat[15];
      if (cw <= 0.5) {
        n.visible = false;
        continue;
      }
      n.visible = true;
      n.screenDepth = cw;
      n.screenX = (cx / cw * 0.5 + 0.5) * w;
      n.screenY = (-cy / cw * 0.5 + 0.5) * h;
      n.screenR = Math.max(8, (n.radius * 420) / cw);

      if (n.filteredIn && state.screenMouseX >= 0) {
        const d = Math.hypot(n.screenX - state.screenMouseX, n.screenY - state.screenMouseY);
        const hitR = Math.max(15, n.screenR * 1.15);
        if (d < hitR && d < bestDist) {
          bestDist = d;
          bestHover = n;
        }
      }
    }
    state.hoveredNode = bestHover;
    glCanvas.style.cursor = bestHover ? "pointer" : state.dragging ? "grabbing" : "crosshair";
    updateTooltip(bestHover);

    // Determine focus highlight set
    const focusNodeActive = state.hoveredNode || state.selectedNode;
    const highlightedSet = new Set();
    if (focusNodeActive) {
      highlightedSet.add(focusNodeActive.id);
      for (const item of adj.get(focusNodeActive.id) || []) {
        highlightedSet.add(item.node.id);
      }
    }

    // 4. Begin WebGL2 Frame
    gl.clearColor(0.011, 0.019, 0.048, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // --- Pass 1: Deep Starfield & Nebulae (Additive, no depth write) ---
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(starProg);
    gl.uniformMatrix4fv(gl.getUniformLocation(starProg, "uVP"), false, vpMat);
    gl.uniform1f(gl.getUniformLocation(starProg, "uTime"), t);
    gl.uniform1f(gl.getUniformLocation(starProg, "uPixelRatio"), dpr);
    gl.bindVertexArray(starVAO);
    gl.drawArrays(gl.POINTS, 0, STAR_COUNT + NEBULA_COUNT);

    // --- Pass 2: Sacred Ecliptic & Orbital Rings ---
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.useProgram(lineProg);
    gl.uniformMatrix4fv(gl.getUniformLocation(lineProg, "uVP"), false, vpMat);
    gl.bindVertexArray(orbitVAO);
    gl.drawArrays(gl.LINES, 0, orbitLineCount);

    // --- Pass 3: Knowledge Graph Energy Linkings ---
    let edgeVertIdx = 0;
    const activePulses = [];
    for (const e of edges) {
      const s = e.sNode, trg = e.tNode;
      const inFilter = s.filteredIn && trg.filteredIn;
      const isHighlight = focusNodeActive && (s === focusNodeActive || trg === focusNodeActive);
      if (!inFilter && !isHighlight) continue;
      if (!state.showAllLinks && !isHighlight && focusNodeActive) continue;

      let alpha = 0.22;
      if (focusNodeActive) {
        alpha = isHighlight ? 0.88 : 0.045;
      } else if (e.kind === "vedic_sql" || e.kind === "vedic") {
        alpha = 0.36;
      }

      const pBase = edgeVertIdx * 6;
      const cBase = edgeVertIdx * 8;
      edgePosArr[pBase] = s.curX; edgePosArr[pBase + 1] = s.curY; edgePosArr[pBase + 2] = s.curZ;
      edgePosArr[pBase + 3] = trg.curX; edgePosArr[pBase + 4] = trg.curY; edgePosArr[pBase + 5] = trg.curZ;

      const r = e.rgb[0], g = e.rgb[1], b = e.rgb[2];
      edgeColArr[cBase] = r; edgeColArr[cBase + 1] = g; edgeColArr[cBase + 2] = b; edgeColArr[cBase + 3] = alpha;
      edgeColArr[cBase + 4] = r; edgeColArr[cBase + 5] = g; edgeColArr[cBase + 6] = b; edgeColArr[cBase + 7] = alpha;
      edgeVertIdx++;

      // Spawn animated light pulses along highlighted or core Vedic links
      if (isHighlight || (!focusNodeActive && e.weight >= 4)) {
        activePulses.push(e);
      }
    }

    if (edgeVertIdx > 0) {
      gl.bindVertexArray(edgeVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, edgePosBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, edgePosArr.subarray(0, edgeVertIdx * 6));
      gl.bindBuffer(gl.ARRAY_BUFFER, edgeColBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, edgeColArr.subarray(0, edgeVertIdx * 8));
      gl.drawArrays(gl.LINES, 0, edgeVertIdx * 2);
    }

    // --- Pass 4: 3D Procedural Planetary Models (with Depth Test!) ---
    gl.enable(gl.DEPTH_TEST);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const sunNode = nodeMap.get("planet:sun");
    const sunPos = sunNode ? [sunNode.curX, sunNode.curY, sunNode.curZ] : [0, 0, 0];

    gl.useProgram(planetProg);
    gl.uniformMatrix4fv(gl.getUniformLocation(planetProg, "uVP"), false, vpMat);
    gl.uniform3f(gl.getUniformLocation(planetProg, "uCamPos"), camX, camY, camZ);
    gl.uniform3f(gl.getUniformLocation(planetProg, "uSunPos"), sunPos[0], sunPos[1], sunPos[2]);
    gl.uniform1f(gl.getUniformLocation(planetProg, "uTime"), t);
    gl.bindVertexArray(sphereGeo.vao);

    const planetNodes = nodes.filter(n => n.category === "planet");
    for (const p of planetNodes) {
      const dim = focusNodeActive && !highlightedSet.has(p.id) ? 0.35 : 1.0;
      const alpha = p.filteredIn ? dim : 0.2;
      gl.uniform3f(gl.getUniformLocation(planetProg, "uCenter"), p.curX, p.curY, p.curZ);
      gl.uniform1f(gl.getUniformLocation(planetProg, "uRadius"), p.radius);
      gl.uniform1f(gl.getUniformLocation(planetProg, "uSpin"), t * (p.id === "planet:sun" ? 0.14 : 0.32) + p.phase);
      gl.uniform1f(gl.getUniformLocation(planetProg, "uTilt"), p.id === "planet:uranus" ? 1.25 : 0.28);
      gl.uniform3f(gl.getUniformLocation(planetProg, "uColor"), p.rgb[0], p.rgb[1], p.rgb[2]);
      gl.uniform3f(gl.getUniformLocation(planetProg, "uGlow"), p.glowRgb[0], p.glowRgb[1], p.glowRgb[2]);
      gl.uniform1i(gl.getUniformLocation(planetProg, "uStyle"), PLANET_STYLE_MAP[p.meta?.planet_shader] ?? 6);
      gl.uniform1f(gl.getUniformLocation(planetProg, "uAlpha"), alpha);
      gl.drawElements(gl.TRIANGLES, sphereGeo.count, gl.UNSIGNED_SHORT, 0);
    }

    // Planetary Rings (Saturn, Uranus, Rahu, Ketu)
    gl.useProgram(ringProg);
    gl.uniformMatrix4fv(gl.getUniformLocation(ringProg, "uVP"), false, vpMat);
    gl.uniform1f(gl.getUniformLocation(ringProg, "uTime"), t);
    gl.bindVertexArray(ringGeo.vao);
    for (const p of planetNodes) {
      if (!p.meta?.has_rings) continue;
      const rc = hexToRgb(p.meta.ring_color || p.color);
      const alpha = focusNodeActive && !highlightedSet.has(p.id) ? 0.25 : 0.95;
      gl.uniform3f(gl.getUniformLocation(ringProg, "uCenter"), p.curX, p.curY, p.curZ);
      gl.uniform1f(gl.getUniformLocation(ringProg, "uScale"), p.radius);
      gl.uniform1f(gl.getUniformLocation(ringProg, "uTilt"), p.id === "planet:uranus" ? 1.15 : 0.42);
      gl.uniform3f(gl.getUniformLocation(ringProg, "uColor"), rc[0], rc[1], rc[2]);
      gl.uniform1f(gl.getUniformLocation(ringProg, "uAlpha"), alpha);
      gl.drawElements(gl.TRIANGLES, ringGeo.count, gl.UNSIGNED_SHORT, 0);
    }

    // --- Pass 5: Dazzling Ball-Lighted Orbs, Planetary Aura Halos, Jupiter's Moons & Light Pulses ---
    gl.disable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE, gl.ONE);
    let orbCount = 0;
    const pushOrb = (x, y, z, col, glow, size, alpha) => {
      if (orbCount >= MAX_ORBS) return;
      const i3 = orbCount * 3;
      orbPosArr[i3] = x; orbPosArr[i3 + 1] = y; orbPosArr[i3 + 2] = z;
      orbColArr[i3] = col[0]; orbColArr[i3 + 1] = col[1]; orbColArr[i3 + 2] = col[2];
      orbGlowArr[i3] = glow[0]; orbGlowArr[i3 + 1] = glow[1]; orbGlowArr[i3 + 2] = glow[2];
      orbSizeArr[orbCount] = size;
      orbAlphaArr[orbCount] = alpha;
      orbCount++;
    };

    for (const n of nodes) {
      const isHighlight = focusNodeActive && highlightedSet.has(n.id);
      const isFocusSelf = n === focusNodeActive;
      let alpha = n.filteredIn ? 0.96 : 0.14;
      if (focusNodeActive && !isHighlight) alpha *= 0.22;

      const pulse = 1.0 + 0.09 * Math.sin(t * 2.2 + n.phase);
      if (n.category === "planet") {
        // Outer luminous solar/planetary bloom halo around the 3D sphere
        pushOrb(
          n.curX, n.curY, n.curZ,
          n.rgb,
          n.glowRgb,
          n.radius * (isFocusSelf ? 3.5 : 2.75) * pulse,
          alpha * (n.id === "planet:sun" ? 0.92 : 0.48)
        );
        // Jupiter's 4 Galilean Moons orbiting Brihaspati!
        if (n.meta?.has_moons) {
          for (let m = 0; m < 4; m++) {
            const mr = n.radius * (1.7 + m * 0.45);
            const mang = t * (1.4 - m * 0.22) + m * 1.57;
            pushOrb(
              n.curX + mr * Math.cos(mang),
              n.curY + Math.sin(mang * 2.0) * 0.35,
              n.curZ + mr * Math.sin(mang),
              [1.0, 0.96, 0.84],
              [0.98, 0.78, 0.3],
              0.38,
              alpha
            );
          }
        }
      } else {
        // Ball-lighted Knowledge Graph Node
        pushOrb(
          n.curX, n.curY, n.curZ,
          n.rgb,
          n.glowRgb,
          n.radius * (isFocusSelf ? 1.85 : isHighlight ? 1.45 : 1.15) * pulse,
          alpha
        );
      }
    }

    // Traveling light pulses along cosmic links
    for (let i = 0; i < activePulses.length; i++) {
      const e = activePulses[i];
      const u = (t * 0.48 + e.index * 0.17) % 1.0;
      const px = e.sNode.curX + (e.tNode.curX - e.sNode.curX) * u;
      const py = e.sNode.curY + (e.tNode.curY - e.sNode.curY) * u;
      const pz = e.sNode.curZ + (e.tNode.curZ - e.sNode.curZ) * u;
      pushOrb(px, py, pz, [1.0, 0.97, 0.88], e.rgb, 0.36, 0.92);
    }

    gl.useProgram(orbProg);
    gl.uniformMatrix4fv(gl.getUniformLocation(orbProg, "uVP"), false, vpMat);
    gl.uniform1f(gl.getUniformLocation(orbProg, "uPixelRatio"), dpr);
    gl.uniform1f(gl.getUniformLocation(orbProg, "uBloom"), state.bloomStrength);

    gl.bindVertexArray(orbVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, orbPosBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, orbPosArr.subarray(0, orbCount * 3));
    gl.bindBuffer(gl.ARRAY_BUFFER, orbColBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, orbColArr.subarray(0, orbCount * 3));
    gl.bindBuffer(gl.ARRAY_BUFFER, orbGlowBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, orbGlowArr.subarray(0, orbCount * 3));
    gl.bindBuffer(gl.ARRAY_BUFFER, orbSizeBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, orbSizeArr.subarray(0, orbCount));
    gl.bindBuffer(gl.ARRAY_BUFFER, orbAlphaBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, orbAlphaArr.subarray(0, orbCount));
    gl.drawArrays(gl.POINTS, 0, orbCount);

    // 5. Render Crisp 2D Overlay Labels, Target Reticles & Cursor Pointer Aura
    hudCtx.clearRect(0, 0, w, h);

    // Subtle glowing cursor pointer aura
    if (state.screenMouseX >= 0) {
      const grad = hudCtx.createRadialGradient(
        state.screenMouseX, state.screenMouseY, 1,
        state.screenMouseX, state.screenMouseY, 64
      );
      grad.addColorStop(0, "rgba(251, 191, 36, 0.16)");
      grad.addColorStop(0.5, "rgba(96, 165, 250, 0.06)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      hudCtx.fillStyle = grad;
      hudCtx.beginPath();
      hudCtx.arc(state.screenMouseX, state.screenMouseY, 64, 0, Math.PI * 2);
      hudCtx.fill();
    }

    if (state.showLabels) {
      hudCtx.textAlign = "center";
      hudCtx.textBaseline = "top";
      for (const n of nodes) {
        if (!n.visible || !n.filteredIn) continue;
        const isPlanet = n.category === "planet";
        const isRashi = n.category === "rashi";
        const isHighlighted = focusNodeActive && highlightedSet.has(n.id);
        const showThis =
          isPlanet ||
          isHighlighted ||
          (isRashi && n.screenDepth < 190) ||
          n.screenDepth < 68;
        if (!showThis) continue;

        let alpha = isPlanet || isHighlighted ? 0.96 : Math.max(0.18, 1.0 - n.screenDepth / 155);
        if (focusNodeActive && !isHighlighted) alpha *= 0.2;

        hudCtx.font = isPlanet || n === focusNodeActive
          ? "600 12px Inter, Segoe UI, sans-serif"
          : "500 10.5px Inter, Segoe UI, sans-serif";

        const labelY = n.screenY + Math.min(28, n.screenR * 0.55) + 5;
        hudCtx.fillStyle = `rgba(5, 8, 20, ${alpha * 0.72})`;
        hudCtx.fillText(n.label, n.screenX + 1, labelY + 1);
        hudCtx.fillStyle = n === focusNodeActive
          ? `rgba(254, 240, 138, ${alpha})`
          : isPlanet
          ? `rgba(241, 245, 255, ${alpha})`
          : `rgba(199, 214, 244, ${alpha})`;
        hudCtx.fillText(n.label, n.screenX, labelY);
      }
    }

    // Target reticle on hovered / selected orb
    const reticleNode = state.hoveredNode || state.selectedNode;
    if (reticleNode && reticleNode.visible) {
      const rr = Math.max(16, reticleNode.screenR * 0.85);
      hudCtx.save();
      hudCtx.translate(reticleNode.screenX, reticleNode.screenY);
      hudCtx.rotate(t * 0.9);
      hudCtx.strokeStyle = "rgba(251, 191, 36, 0.85)";
      hudCtx.lineWidth = 1.5;
      hudCtx.setLineDash([7, 6]);
      hudCtx.beginPath();
      hudCtx.arc(0, 0, rr, 0, Math.PI * 2);
      hudCtx.stroke();
      hudCtx.restore();
    }

    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
})();
