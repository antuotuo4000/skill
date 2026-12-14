/**
 * Procedural Generative Visual Studio Engine
 * Renders bespoke, high-craft studio artwork for every starred skill
 * in both thumbnail cards and the interactive 60fps Detail Studio stage.
 */
(function (global) {
  'use strict';

  function hsla(h, s, l, a = 1) {
    return `hsla(${((h % 360) + 360) % 360}, ${s}%, ${l}%, ${a})`;
  }

  function hexToHue(hex) {
    if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) return 220;
    const raw = hex.slice(1);
    const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
    const r = parseInt(full.slice(0, 2), 16) / 255;
    const g = parseInt(full.slice(2, 4), 16) / 255;
    const b = parseInt(full.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (max === min) return 220;
    const d = max - min;
    let h = 0;
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
    return h;
  }

  function clearStage(ctx, w, h, hue, glow) {
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.04, w * 0.5, h * 0.5, w * 0.85);
    bg.addColorStop(0, hsla(hue, 38, 12 + glow * 6, 1));
    bg.addColorStop(0.55, hsla(hue + 14, 28, 7, 1));
    bg.addColorStop(1, '#06080d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  }

  function drawSubtleGrid(ctx, w, h, step, alpha) {
    ctx.save();
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = step; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = step; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  const SCENES = {
    whale(ctx, w, h, t, p) {
      const hue = 198 + (p.color - 0.5) * 90;
      clearStage(ctx, w, h, hue, p.intensity);
      // Ambient underwater dust
      for (let i = 0; i < 48; i++) {
        const px = ((i * 73.1 + t * 14 * (0.4 + p.motion)) % (w + 20)) - 10;
        const py = ((i * 41.7 + Math.sin(t + i) * 14) % h + h) % h;
        ctx.fillStyle = hsla(hue, 70, 75, 0.14 + (i % 4) * 0.05);
        ctx.fillRect(px, py, 1.8, 1.8);
      }
      // Sculpted ASCII/glyph whale silhouette
      const glyphs = ['0', '1', '/', ':', '+', '=', '*', '#', '·', 'x'];
      const cx = w * 0.5;
      const cy = h * 0.52;
      const scaleX = w * 0.37;
      const scaleY = h * 0.25;
      const cols = Math.max(22, Math.floor(w / 10));
      const rows = Math.max(12, Math.floor(h / 11));
      ctx.font = `${Math.max(7, Math.floor(w / 46))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const nx = (c / (cols - 1)) * 2 - 1; // -1..1
          const ny = (r / (rows - 1)) * 2 - 1;
          const wave = Math.sin(nx * 3.1 - t * (1.2 + p.motion * 1.4)) * 0.14;
          const yAdj = ny - wave;

          // Whale body envelope + tail fluke + dorsal fin
          const bodyTop = -0.58 * Math.sqrt(Math.max(0, 1 - Math.pow((nx + 0.12) / 0.92, 2))) * (nx > 0.35 ? 1 - (nx - 0.35) * 1.15 : 1);
          const bodyBot = 0.42 * Math.sqrt(Math.max(0, 1 - Math.pow((nx + 0.08) / 0.88, 2))) * (nx > 0.25 ? 1 - (nx - 0.25) * 1.25 : 1);
          const inBody = nx > -0.82 && nx < 0.72 && yAdj > bodyTop && yAdj < bodyBot;
          const inTail = nx >= 0.62 && nx <= 0.98 && Math.abs(yAdj) < (nx - 0.58) * 1.35 && Math.abs(yAdj) > (nx - 0.7) * 0.45;
          const inFin = nx > -0.25 && nx < 0.06 && yAdj > 0.2 && yAdj < 0.76 - Math.abs(nx + 0.1) * 2.2;

          if (inBody || inTail || inFin) {
            const x = cx + nx * scaleX;
            const y = cy + ny * scaleY;
            const rim = 1 - Math.min(1, Math.abs(yAdj - bodyTop) * 2.4);
            const alpha = (0.38 + rim * 0.52) * (0.65 + p.intensity * 0.5);
            const ch = glyphs[(c * 3 + r * 5 + Math.floor(t * 4)) % glyphs.length];
            ctx.fillStyle = hsla(hue - rim * 18, 78, 62 + rim * 26, Math.min(0.98, alpha));
            ctx.fillText(ch, x, y);
          }
        }
      }
      // Subtle glow core
      const glow = ctx.createRadialGradient(cx - scaleX * 0.2, cy, 4, cx, cy, scaleX * 0.95);
      glow.addColorStop(0, hsla(hue, 85, 65, 0.16 * p.intensity));
      glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
    },

    fiber3d(ctx, w, h, t, p) {
      const hue = 205 + (p.color - 0.5) * 100;
      clearStage(ctx, w, h, hue, p.intensity);
      const cx = w * 0.5;
      const cy = h * 0.5;
      const rad = Math.min(w, h) * 0.3;
      const segU = 38;
      const segV = 12;
      const rotY = t * (0.55 + p.motion * 0.9);
      const rotX = 0.55 + Math.sin(t * 0.5) * 0.25;

      function project(x, y, z) {
        const x1 = x * Math.cos(rotY) - z * Math.sin(rotY);
        const z1 = x * Math.sin(rotY) + z * Math.cos(rotY);
        const y2 = y * Math.cos(rotX) - z1 * Math.sin(rotX);
        const z2 = y * Math.sin(rotX) + z1 * Math.cos(rotX);
        const f = 3.2 / (3.2 - z2);
        return { x: cx + x1 * rad * f, y: cy + y2 * rad * f, z: z2 };
      }

      ctx.lineWidth = Math.max(0.8, w / 360);
      for (let i = 0; i < segU; i++) {
        const u = (i / segU) * Math.PI * 2;
        ctx.beginPath();
        for (let j = 0; j <= segV; j++) {
          const v = (j / segV) * Math.PI * 2;
          const R = 1.05;
          const r = 0.38;
          const x = (R + r * Math.cos(v)) * Math.cos(u);
          const y = (R + r * Math.cos(v)) * Math.sin(u);
          const z = r * Math.sin(v);
          const pt = project(x, y, z);
          if (j === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.strokeStyle = hsla(hue + (i / segU) * 40, 82, 65, 0.22 + p.intensity * 0.28);
        ctx.stroke();
      }
      // Highlight floating fiber nodes
      for (let i = 0; i < segU; i += 2) {
        const u = (i / segU) * Math.PI * 2;
        const pt = project(1.43 * Math.cos(u), 1.43 * Math.sin(u), Math.sin(u * 3 + t) * 0.28);
        ctx.fillStyle = hsla(hue - 15, 95, 78, 0.75);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1.6, w / 140), 0, Math.PI * 2);
        ctx.fill();
      }
    },

    cadmesh(ctx, w, h, t, p) {
      const hue = 24 + (p.color - 0.5) * 80;
      clearStage(ctx, w, h, hue, p.intensity * 0.8);
      drawSubtleGrid(ctx, w, h, Math.max(18, w / 14), 0.055);
      const cx = w * 0.5;
      const cy = h * 0.52;
      const s = Math.min(w, h) * 0.27;
      const a = t * (0.45 + p.motion * 0.8);

      const verts = [
        [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
        [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
      ];
      const edges = [
        [0,1],[1,2],[2,3],[3,0],
        [4,5],[5,6],[6,7],[7,4],
        [0,4],[1,5],[2,6],[3,7],
      ];
      const proj = verts.map(([x, y, z]) => {
        const x1 = x * Math.cos(a) - z * Math.sin(a);
        const z1 = x * Math.sin(a) + z * Math.cos(a);
        const y2 = y * Math.cos(0.55) - z1 * Math.sin(0.55);
        const z2 = y * Math.sin(0.55) + z1 * Math.cos(0.55);
        const f = 3.6 / (3.6 - z2);
        return [cx + x1 * s * f, cy + y2 * s * f];
      });

      // Inner chamfered solid glow
      ctx.fillStyle = hsla(hue, 88, 56, 0.14 * p.intensity);
      ctx.beginPath();
      ctx.moveTo(proj[0][0], proj[0][1]);
      ctx.lineTo(proj[1][0], proj[1][1]);
      ctx.lineTo(proj[5][0], proj[5][1]);
      ctx.lineTo(proj[6][0], proj[6][1]);
      ctx.lineTo(proj[7][0], proj[7][1]);
      ctx.lineTo(proj[4][0], proj[4][1]);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = hsla(hue, 92, 65, 0.88);
      ctx.lineWidth = Math.max(1.2, w / 220);
      edges.forEach(([i, j]) => {
        ctx.beginPath();
        ctx.moveTo(proj[i][0], proj[i][1]);
        ctx.lineTo(proj[j][0], proj[j][1]);
        ctx.stroke();
      });
      // Vertex handles
      proj.forEach(([x, y]) => {
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(x, y, Math.max(2, w / 120), 0, Math.PI * 2);
        ctx.fill();
      });
    },

    statechart(ctx, w, h, t, p) {
      const hue = 40 + (p.color - 0.5) * 90;
      clearStage(ctx, w, h, hue, p.intensity * 0.7);
      drawSubtleGrid(ctx, w, h, Math.max(16, w / 16), 0.045);
      const nodes = [
        { x: 0.22, y: 0.32, label: 'IDLE' },
        { x: 0.52, y: 0.25, label: 'SYNC' },
        { x: 0.78, y: 0.44, label: 'LIVE' },
        { x: 0.34, y: 0.72, label: 'DIFF' },
        { x: 0.68, y: 0.76, label: 'DONE' },
      ];
      const links = [[0,1],[1,2],[0,3],[3,4],[2,4],[1,3]];
      const bw = w * 0.17;
      const bh = h * 0.16;

      links.forEach(([a, b], idx) => {
        const na = nodes[a], nb = nodes[b];
        const ax = na.x * w, ay = na.y * h;
        const bx = nb.x * w, by = nb.y * h;
        const mx = (ax + bx) / 2;
        const my = (ay + by) / 2 - h * 0.06;
        ctx.strokeStyle = hsla(hue, 75, 68, 0.36);
        ctx.lineWidth = Math.max(1.1, w / 250);
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(mx, my, bx, by);
        ctx.stroke();
        ctx.setLineDash([]);

        // Animated token on curve
        const u = ((t * (0.35 + p.motion * 0.5) + idx * 0.23) % 1);
        const tx = (1 - u) * (1 - u) * ax + 2 * (1 - u) * u * mx + u * u * bx;
        const ty = (1 - u) * (1 - u) * ay + 2 * (1 - u) * u * my + u * u * by;
        ctx.fillStyle = hsla(hue, 95, 72, 0.95);
        ctx.beginPath();
        ctx.arc(tx, ty, Math.max(2.2, w / 110), 0, Math.PI * 2);
        ctx.fill();
      });

      const activeIdx = Math.floor(t * (0.8 + p.motion)) % nodes.length;
      nodes.forEach((n, idx) => {
        const x = n.x * w - bw / 2;
        const y = n.y * h - bh / 2;
        const isAct = idx === activeIdx;
        ctx.fillStyle = isAct ? hsla(hue, 85, 56, 0.28) : 'rgba(255,255,255,0.06)';
        ctx.strokeStyle = isAct ? hsla(hue, 95, 72, 0.95) : 'rgba(255,255,255,0.32)';
        ctx.lineWidth = isAct ? 1.8 : 1.1;
        ctx.beginPath();
        ctx.roundRect(x, y, bw, bh, 7);
        ctx.fill();
        ctx.stroke();
        if (w > 220) {
          ctx.fillStyle = '#f8fafc';
          ctx.font = `600 ${Math.max(8, Math.floor(w / 44))}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(n.label, n.x * w, n.y * h);
        }
      });
    },

    machine(ctx, w, h, t, p) {
      const hue = 28 + (p.color - 0.5) * 90;
      clearStage(ctx, w, h, hue, p.intensity);
      function drawGear(cx, cy, r, teeth, rot, color) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.strokeStyle = color;
        ctx.fillStyle = hsla(hue, 40, 20, 0.35);
        ctx.lineWidth = Math.max(1.2, w / 220);
        ctx.beginPath();
        for (let i = 0; i < teeth * 2; i++) {
          const ang = (i / (teeth * 2)) * Math.PI * 2;
          const rr = i % 2 === 0 ? r : r * 0.84;
          const x = Math.cos(ang) * rr;
          const y = Math.sin(ang) * rr;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      const sp = 0.7 + p.motion * 1.4;
      const r1 = Math.min(w, h) * 0.26;
      const r2 = r1 * 0.66;
      drawGear(w * 0.4, h * 0.54, r1, 14, t * sp, hsla(hue, 88, 68, 0.9));
      drawGear(w * 0.4 + r1 * 1.46, h * 0.54 - r1 * 0.52, r2, 10, -t * sp * 1.4 + 0.25, hsla(hue + 25, 80, 74, 0.85));
      drawGear(w * 0.22, h * 0.32, r2 * 0.72, 8, -t * sp * 1.8, hsla(hue - 18, 70, 62, 0.65));
    },

    factory(ctx, w, h, t, p) {
      const hue = 190 + (p.color - 0.5) * 90;
      clearStage(ctx, w, h, hue, p.intensity);
      // Isometric tilt-shift conveyor grid
      ctx.save();
      ctx.translate(w * 0.5, h * 0.58);
      const scale = Math.min(w, h) * 0.085;
      function iso(ix, iy, iz = 0) {
        return [(ix - iy) * scale * 1.1, (ix + iy) * scale * 0.55 - iz * scale];
      }
      // Floor grid
      ctx.strokeStyle = hsla(hue, 70, 65, 0.18);
      ctx.lineWidth = 1;
      for (let i = -4; i <= 4; i++) {
        const [x1, y1] = iso(i, -4);
        const [x2, y2] = iso(i, 4);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        const [x3, y3] = iso(-4, i);
        const [x4, y4] = iso(4, i);
        ctx.beginPath(); ctx.moveTo(x3, y3); ctx.lineTo(x4, y4); ctx.stroke();
      }
      // Moving miniature isometric cubes
      const boxes = [
        { lane: -1.5, off: 0 },
        { lane: -1.5, off: 3.2 },
        { lane: 1.2, off: 1.5 },
        { lane: 1.2, off: 4.8 },
        { lane: 0, off: 2.3 },
      ];
      boxes.forEach((b, idx) => {
        const pos = (((t * (0.9 + p.motion * 1.2) + b.off) % 7) - 3.5);
        const [bx, by] = iso(pos, b.lane, 0.6);
        const sz = scale * 0.65;
        ctx.fillStyle = hsla(hue + idx * 24, 86, 62, 0.85);
        ctx.beginPath();
        ctx.moveTo(bx, by - sz * 0.7);
        ctx.lineTo(bx + sz, by - sz * 0.2);
        ctx.lineTo(bx, by + sz * 0.3);
        ctx.lineTo(bx - sz, by - sz * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = hsla(hue + idx * 24, 80, 42, 0.9);
        ctx.beginPath();
        ctx.moveTo(bx - sz, by - sz * 0.2);
        ctx.lineTo(bx, by + sz * 0.3);
        ctx.lineTo(bx, by + sz * 1.0);
        ctx.lineTo(bx - sz, by + sz * 0.5);
        ctx.closePath();
        ctx.fill();
      });
      ctx.restore();
    },

    threeui(ctx, w, h, t, p) {
      const hue = 235 + (p.color - 0.5) * 90;
      clearStage(ctx, w, h, hue, p.intensity);
      const count = 4;
      for (let i = 0; i < count; i++) {
        const phase = t * (0.8 + p.motion) + i * 0.9;
        const cx = w * (0.28 + i * 0.15);
        const cy = h * (0.56 - i * 0.05) + Math.sin(phase) * h * 0.04;
        const cw = w * 0.28;
        const ch = h * 0.36;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.transform(1, -0.14, 0.12, 0.92, 0, 0);
        const grad = ctx.createLinearGradient(-cw / 2, -ch / 2, cw / 2, ch / 2);
        grad.addColorStop(0, hsla(hue + i * 18, 85, 72, 0.26));
        grad.addColorStop(1, hsla(hue + i * 18, 70, 40, 0.08));
        ctx.fillStyle = grad;
        ctx.strokeStyle = hsla(hue + i * 18, 90, 78, 0.55);
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 12);
        ctx.fill();
        ctx.stroke();
        // UI skeleton lines inside card
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.fillRect(-cw * 0.34, -ch * 0.24, cw * 0.48, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(-cw * 0.34, -ch * 0.06, cw * 0.66, 2.5);
        ctx.fillRect(-cw * 0.34, ch * 0.08, cw * 0.42, 2.5);
        ctx.restore();
      }
    },

    neural(ctx, w, h, t, p) {
      const hue = 272 + (p.color - 0.5) * 90;
      clearStage(ctx, w, h, hue, p.intensity);
      const pts = [];
      const n = 14;
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + t * (0.2 + p.motion * 0.4) * (i % 2 ? 1 : -0.6);
        const rad = (i % 3 === 0 ? 0.16 : 0.34) * Math.min(w, h);
        pts.push({
          x: w * 0.5 + Math.cos(ang) * rad * 1.25,
          y: h * 0.5 + Math.sin(ang) * rad * 0.9,
        });
      }
      ctx.lineWidth = 1;
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const dx = pts[i].x - pts[j].x;
          const dy = pts[i].y - pts[j].y;
          const dist = Math.hypot(dx, dy);
          if (dist < Math.min(w, h) * 0.46) {
            ctx.strokeStyle = hsla(hue + (i * 8), 85, 70, (1 - dist / (Math.min(w, h) * 0.46)) * 0.45 * p.intensity);
            ctx.beginPath();
            ctx.moveTo(pts[i].x, pts[i].y);
            ctx.lineTo(pts[j].x, pts[j].y);
            ctx.stroke();
          }
        }
      }
      pts.forEach((pt, idx) => {
        ctx.fillStyle = hsla(hue + idx * 12, 95, 76, 0.95);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, idx % 3 === 0 ? Math.max(3.5, w / 80) : Math.max(2, w / 130), 0, Math.PI * 2);
        ctx.fill();
      });
    },

    globe(ctx, w, h, t, p) {
      const hue = 158 + (p.color - 0.5) * 80;
      clearStage(ctx, w, h, hue, p.intensity);
      const cx = w * 0.5;
      const cy = h * 0.5;
      const r = Math.min(w, h) * 0.36;
      ctx.strokeStyle = hsla(hue, 75, 60, 0.34);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      // Latitudes
      for (let i = -2; i <= 2; i++) {
        const y = cy + (i / 3) * r;
        const rx = Math.sqrt(Math.max(0, r * r - (y - cy) * (y - cy)));
        ctx.beginPath();
        ctx.ellipse(cx, y, rx, rx * 0.22, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Rotating longitudes
      for (let i = 0; i < 6; i++) {
        const phase = (i / 6) * Math.PI + t * (0.25 + p.motion * 0.5);
        const rx = Math.abs(Math.cos(phase)) * r;
        ctx.beginPath();
        ctx.ellipse(cx, cy, Math.max(2, rx), r, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Live radar signals
      for (let i = 0; i < 5; i++) {
        const ang = i * 1.3 + t * 0.4;
        const px = cx + Math.cos(ang) * r * 0.58;
        const py = cy + Math.sin(ang * 1.4) * r * 0.44;
        const pulse = ((t * 1.2 + i * 0.4) % 1);
        ctx.strokeStyle = hsla(hue - 20, 95, 70, (1 - pulse) * 0.85);
        ctx.beginPath();
        ctx.arc(px, py, 3 + pulse * r * 0.24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    },

    unslop(ctx, w, h, t, p) {
      const hue = 236 + (p.color - 0.5) * 90;
      clearStage(ctx, w, h, hue, p.intensity);
      const split = w * (0.43 + Math.sin(t * (0.6 + p.motion * 0.7)) * 0.11);
      // Left: noisy vibecoded bars
      for (let i = 0; i < 18; i++) {
        const y = h * 0.14 + (i / 18) * h * 0.72;
        const bw = (Math.sin(i * 4.3 + t * 2) * 0.5 + 0.5) * Math.max(12, split - 22);
        ctx.fillStyle = hsla(310 + i * 9, 75, 58, 0.26);
        ctx.fillRect(14, y, Math.max(8, bw), 4);
      }
      // Right: crisp Swiss architectural typography grid
      ctx.save();
      ctx.beginPath();
      ctx.rect(split, 0, w - split, h);
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      ctx.fillRect(split, 0, w - split, h);
      const gx = split + Math.max(12, w * 0.05);
      const availW = Math.max(20, w - gx - 12);
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.max(11, Math.floor(w / 17))}px "Inter", sans-serif`;
      ctx.fillText('CRAFT', gx, h * 0.44);
      ctx.fillStyle = hsla(hue, 90, 74, 0.9);
      ctx.fillRect(gx, h * 0.53, availW * 0.65, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.38)';
      ctx.fillRect(gx, h * 0.63, availW * 0.85, 2);
      ctx.fillRect(gx, h * 0.71, availW * 0.58, 2);
      ctx.restore();
      // Sweep divider
      ctx.strokeStyle = hsla(hue, 95, 75, 0.95);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(split, 0);
      ctx.lineTo(split, h);
      ctx.stroke();
    },

    prism(ctx, w, h, t, p) {
      const hue = 216 + (p.color - 0.5) * 100;
      clearStage(ctx, w, h, hue, p.intensity);
      const cx = w * 0.5;
      const cy = h * 0.5;
      const r = Math.min(w, h) * 0.34;
      // Spectral rays
      for (let i = 0; i < 9; i++) {
        const ang = (i / 9) * Math.PI * 2 + t * (0.25 + p.motion * 0.5);
        const grad = ctx.createLinearGradient(cx, cy, cx + Math.cos(ang) * w * 0.6, cy + Math.sin(ang) * h * 0.6);
        grad.addColorStop(0, hsla(hue + i * 24, 92, 68, 0.42 * p.intensity));
        grad.addColorStop(1, 'transparent');
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(3, w / 48);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * w * 0.55, cy + Math.sin(ang) * h * 0.55);
        ctx.stroke();
      }
      // Four-point Gemini star
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.sin(t * 0.7) * 0.14);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const rr = i % 2 === 0 ? r * 0.85 : r * 0.22;
        const x = Math.cos(ang) * rr;
        const y = Math.sin(ang) * rr;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },

    editorial(ctx, w, h, t, p) {
      const hue = 172 + (p.color - 0.5) * 80;
      clearStage(ctx, w, h, hue, p.intensity * 0.7);
      drawSubtleGrid(ctx, w, h, Math.max(18, w / 15), 0.05);
      const pad = w * 0.12;
      // Architectural concentric Swiss diagram
      const cx = w * 0.36;
      const cy = h * 0.52;
      const r = Math.min(w, h) * 0.28;
      [1, 0.72, 0.44].forEach((k, idx) => {
        ctx.strokeStyle = idx === 0 ? hsla(hue, 85, 68, 0.8) : 'rgba(255,255,255,0.28)';
        ctx.lineWidth = idx === 0 ? 1.6 : 1;
        ctx.beginPath();
        ctx.arc(cx, cy, r * k, 0, Math.PI * 2);
        ctx.stroke();
      });
      // Rotating indicator arm + editorial callout lines
      const ang = -0.6 + Math.sin(t * (0.6 + p.motion)) * 0.4;
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      ctx.strokeStyle = hsla(hue, 90, 74, 0.9);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(px, py);
      ctx.lineTo(w * 0.62, py);
      ctx.stroke();
      // Right callout bars
      for (let i = 0; i < 4; i++) {
        const y = h * (0.28 + i * 0.14);
        ctx.fillStyle = i === 0 ? hsla(hue, 85, 68, 0.9) : 'rgba(255,255,255,0.22)';
        ctx.fillRect(w * 0.62, y, w * (0.25 - i * 0.03), 4);
      }
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
      void pad;
    },

    galaxy(ctx, w, h, t, p) {
      const hue = 264 + (p.color - 0.5) * 90;
      clearStage(ctx, w, h, hue, p.intensity);
      const cx = w * 0.5;
      const cy = h * 0.5;
      const maxR = Math.min(w, h) * 0.46;
      const count = 95;
      for (let i = 0; i < count; i++) {
        const arm = i % 3;
        const frac = i / count;
        const ang = frac * 5.2 + (arm * Math.PI * 2) / 3 + t * (0.22 + p.motion * 0.5);
        const rad = frac * maxR;
        const x = cx + Math.cos(ang) * rad * 1.15;
        const y = cy + Math.sin(ang) * rad * 0.78;
        ctx.fillStyle = hsla(hue + frac * 65, 88, 66 + frac * 22, (1 - frac * 0.55) * 0.88);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1.2, (1 - frac * 0.5) * (w / 105)), 0, Math.PI * 2);
        ctx.fill();
      }
    },

    scifi(ctx, w, h, t, p) {
      const hue = 188 + (p.color - 0.5) * 80;
      clearStage(ctx, w, h, hue, p.intensity);
      const pad = Math.min(w, h) * 0.14;
      const cut = Math.min(w, h) * 0.1;
      // Chamfered sci-fi HUD frame
      ctx.strokeStyle = hsla(hue, 95, 62, 0.85);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pad + cut, pad);
      ctx.lineTo(w - pad, pad);
      ctx.lineTo(w - pad, h - pad - cut);
      ctx.lineTo(w - pad - cut, h - pad);
      ctx.lineTo(pad, h - pad);
      ctx.lineTo(pad, pad + cut);
      ctx.closePath();
      ctx.stroke();

      // Scanning waveform
      ctx.beginPath();
      for (let x = pad + 10; x < w - pad - 10; x += 4) {
        const nx = (x - pad) / (w - pad * 2);
        const y = h * 0.5 + Math.sin(nx * 14 - t * (2.5 + p.motion * 2)) * h * 0.14 * Math.sin(nx * Math.PI);
        if (x === pad + 10) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = hsla(hue, 98, 72, 0.92);
      ctx.lineWidth = 1.8;
      ctx.stroke();
    },

    astryx(ctx, w, h, t, p) {
      const hue = 222 + (p.color - 0.5) * 80;
      clearStage(ctx, w, h, hue, p.intensity);
      const cols = 6;
      const rows = 4;
      const padX = w * 0.16;
      const padY = h * 0.2;
      const dx = (w - padX * 2) / (cols - 1);
      const dy = (h - padY * 2) / (rows - 1);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = padX + c * dx;
          const y = padY + r * dy;
          const wave = Math.sin(t * (1.2 + p.motion) + c * 0.7 + r * 0.6) * 0.5 + 0.5;
          const sz = Math.max(4, Math.min(dx, dy) * (0.28 + wave * 0.26));
          ctx.fillStyle = hsla(hue + wave * 28, 86, 62, 0.35 + wave * 0.55);
          ctx.beginPath();
          ctx.roundRect(x - sz / 2, y - sz / 2, sz, sz, sz * 0.3);
          ctx.fill();
        }
      }
    },

    chrome(ctx, w, h, t, p) {
      const hue = 145 + (p.color - 0.5) * 90;
      clearStage(ctx, w, h, hue, p.intensity);
      const cx = w * 0.5;
      const cy = h * 0.52;
      const baseR = Math.min(w, h) * 0.34;
      const colors = [hue, hue + 65, hue - 95];
      colors.forEach((cHue, idx) => {
        const r = baseR * (1 - idx * 0.24);
        const start = t * (0.6 + p.motion * 0.8) * (idx % 2 ? -1 : 1) + idx * 1.4;
        ctx.strokeStyle = hsla(cHue, 86, 64, 0.85);
        ctx.lineWidth = Math.max(3, w / 65);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, r, start, start + Math.PI * 1.35);
        ctx.stroke();
      });
    },

    tokens(ctx, w, h, t, p) {
      const hue = 328 + (p.color - 0.5) * 90;
      clearStage(ctx, w, h, hue, p.intensity);
      const sw = w * 0.16;
      const sh = h * 0.44;
      for (let i = 0; i < 4; i++) {
        const x = w * 0.14 + i * (sw + w * 0.03);
        const shift = Math.sin(t * (0.9 + p.motion) + i * 0.8) * h * 0.05;
        const y = h * 0.28 + shift;
        ctx.fillStyle = hsla(hue + i * 28, 82, 62, 0.82);
        ctx.beginPath();
        ctx.roundRect(x, y, sw, sh, 10);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(x + 6, y + sh - 16, sw - 12, 4);
      }
    },

    wireframe(ctx, w, h, t, p) {
      const hue = 48 + (p.color - 0.5) * 90;
      clearStage(ctx, w, h, hue, p.intensity);
      const pad = w * 0.12;
      const boxW = w - pad * 2;
      const boxH = h - pad * 2;
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(pad, pad, boxW, boxH, 10);
      ctx.stroke();
      // Header bar
      ctx.fillStyle = hsla(hue, 88, 64, 0.72);
      ctx.beginPath();
      ctx.roundRect(pad + 10, pad + 10, boxW * (0.35 + Math.sin(t * (0.7 + p.motion)) * 0.08), 8, 4);
      ctx.fill();
      // Morphing bento cards
      const split = 0.48 + Math.sin(t * (0.8 + p.motion)) * 0.1;
      ctx.fillStyle = hsla(hue, 75, 60, 0.22);
      ctx.beginPath();
      ctx.roundRect(pad + 10, pad + 28, boxW * split - 14, boxH - 38, 8);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.roundRect(pad + boxW * split + 4, pad + 28, boxW * (1 - split) - 14, (boxH - 46) * 0.5, 8);
      ctx.fill();
      ctx.fillStyle = hsla(hue + 35, 85, 65, 0.3);
      ctx.beginPath();
      ctx.roundRect(pad + boxW * split + 4, pad + 34 + (boxH - 46) * 0.5, boxW * (1 - split) - 14, (boxH - 46) * 0.5, 8);
      ctx.fill();
    },

    hallmark(ctx, w, h, t, p) {
      const hue = 348 + (p.color - 0.5) * 80;
      clearStage(ctx, w, h, hue, p.intensity);
      drawSubtleGrid(ctx, w, h, Math.max(18, w / 12), 0.06);
      const cx = w * 0.5;
      const cy = h * 0.5;
      const r = Math.min(w, h) * 0.3;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * (0.25 + p.motion * 0.5));
      ctx.strokeStyle = hsla(hue, 90, 64, 0.9);
      ctx.lineWidth = 2;
      ctx.strokeRect(-r, -r * 0.68, r * 2, r * 1.36);
      ctx.restore();
      ctx.fillStyle = '#fff';
      ctx.font = `700 ${Math.max(15, Math.floor(w / 12))}px "Inter", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Aa', cx, cy);
    },

    taste(ctx, w, h, t, p) {
      const hue = 258 + (p.color - 0.5) * 100;
      clearStage(ctx, w, h, hue, p.intensity);
      const spheres = [
        { x: 0.34, y: 0.46, r: 0.24, dh: 0 },
        { x: 0.62, y: 0.54, r: 0.21, dh: 42 },
        { x: 0.48, y: 0.34, r: 0.14, dh: -35 },
      ];
      spheres.forEach((s, idx) => {
        const cx = w * s.x + Math.cos(t * (0.6 + p.motion) + idx * 2) * w * 0.04;
        const cy = h * s.y + Math.sin(t * (0.7 + p.motion) + idx) * h * 0.04;
        const rad = Math.min(w, h) * s.r;
        const g = ctx.createRadialGradient(cx - rad * 0.3, cy - rad * 0.3, rad * 0.1, cx, cy, rad);
        g.addColorStop(0, hsla(hue + s.dh, 92, 82, 0.95));
        g.addColorStop(0.55, hsla(hue + s.dh, 84, 54, 0.72));
        g.addColorStop(1, hsla(hue + s.dh, 75, 22, 0.05));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      });
    },

    uupm(ctx, w, h, t, p) {
      const hue = 202 + (p.color - 0.5) * 90;
      clearStage(ctx, w, h, hue, p.intensity);
      // Desktop + Mobile synchronized frames
      const dy = Math.sin(t * (0.8 + p.motion)) * h * 0.03;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.strokeStyle = hsla(hue, 88, 68, 0.65);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(w * 0.14, h * 0.22 + dy, w * 0.52, h * 0.52, 10);
      ctx.fill();
      ctx.stroke();
      // Sine wave inside desktop
      ctx.beginPath();
      for (let x = w * 0.18; x < w * 0.62; x += 3) {
        const nx = (x - w * 0.18) / (w * 0.44);
        const y = h * 0.48 + dy + Math.sin(nx * 8 - t * 2.2) * h * 0.09;
        if (x === w * 0.18) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = hsla(hue, 96, 74, 0.95);
      ctx.lineWidth = 2;
      ctx.stroke();
      // Mobile frame
      ctx.fillStyle = 'rgba(12,18,30,0.92)';
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.roundRect(w * 0.62, h * 0.34 - dy, w * 0.22, h * 0.48, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = hsla(hue + 20, 90, 68, 0.85);
      ctx.beginPath();
      ctx.roundRect(w * 0.65, h * 0.42 - dy, w * 0.16, h * 0.14, 6);
      ctx.fill();
    },

    apple(ctx, w, h, t, p) {
      const hue = 212 + (p.color - 0.5) * 80;
      clearStage(ctx, w, h, hue, p.intensity * 0.9);
      const cx = w * 0.5;
      const cy = h * 0.5;
      const sz = Math.min(w, h) * 0.52;
      // Liquid glass squircle
      const g = ctx.createLinearGradient(cx - sz / 2, cy - sz / 2, cx + sz / 2, cy + sz / 2);
      g.addColorStop(0, 'rgba(255,255,255,0.38)');
      g.addColorStop(0.5, hsla(hue, 70, 72, 0.2));
      g.addColorStop(1, 'rgba(255,255,255,0.08)');
      ctx.fillStyle = g;
      ctx.strokeStyle = 'rgba(255,255,255,0.52)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(cx - sz / 2, cy - sz / 2, sz, sz, sz * 0.24);
      ctx.fill();
      ctx.stroke();
      // Concentric Apple HIG guide circles
      const pulse = 1 + Math.sin(t * (0.9 + p.motion)) * 0.04;
      [0.36, 0.24, 0.12].forEach((k, idx) => {
        ctx.strokeStyle = `rgba(255,255,255,${0.32 + idx * 0.22})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, sz * k * pulse, 0, Math.PI * 2);
        ctx.stroke();
      });
    },
  };

  function renderVisual(canvas, visualKey, time, params, accentHex) {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(120, Math.round(rect.width || canvas.width || 240));
    const h = Math.max(80, Math.round(rect.height || canvas.height || 160));
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    const p = {
      motion: params?.motion ?? 0.65,
      color: params?.color ?? 0.5,
      intensity: params?.intensity ?? 0.78,
    };
    const fn = SCENES[visualKey] || SCENES.tokens;
    fn(ctx, w, h, time, p, hexToHue(accentHex));
    ctx.restore();
  }

  function renderWaveform(canvas, seed, playheadProgress) {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(160, Math.round(rect.width || 400));
    const h = Math.max(20, Math.round(rect.height || 22));
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    const bars = 68;
    const gap = w / bars;
    const playX = playheadProgress * w;
    for (let i = 0; i < bars; i++) {
      const x = i * gap;
      const amp = Math.abs(Math.sin(i * 0.55 + seed) * Math.cos(i * 0.19 + seed * 0.5));
      const bh = Math.max(3, amp * (h - 4));
      ctx.fillStyle = x <= playX ? '#3b6cf6' : '#cbd5e1';
      ctx.fillRect(x, (h - bh) / 2, Math.max(1.5, gap * 0.48), bh);
    }
    // Blue playhead cursor
    ctx.fillStyle = '#3b6cf6';
    ctx.fillRect(playX - 1, 0, 2, h);
    ctx.restore();
  }

  global.SkillVisuals = {
    renderVisual,
    renderWaveform,
  };
})(window);
