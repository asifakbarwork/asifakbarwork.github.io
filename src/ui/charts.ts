// SVG diagrams for the flashbacks. Each is drawn only from facts on the résumé; where a
// picture needs made-up values to explain an idea (a sweep, a noisy signal) it is captioned
// as an illustration. Animation is pure CSS/SMIL, so it costs nothing when hidden.
import type { ChartKind } from '../data/memories';

type BoxOpts = { sub?: string; hot?: boolean; d?: number; cls?: string };

const box = (x: number, y: number, w: number, h: number, label: string, o: BoxOpts = {}) => {
  const cx = x + w / 2;
  const cy = y + h / 2;
  return `<g class="n${o.hot ? ' hot' : ''}${o.cls ? ' ' + o.cls : ''}" style="--d:${o.d ?? 0}s">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7"/>
    <text x="${cx}" y="${o.sub ? cy - 2 : cy + 4}" text-anchor="middle">${label}</text>
    ${o.sub ? `<text class="s" x="${cx}" y="${cy + 11}" text-anchor="middle">${o.sub}</text>` : ''}
  </g>`;
};

type LineOpts = { d?: number; dash?: boolean; hot?: boolean; arrow?: boolean; id?: string };
const line = (path: string, o: LineOpts = {}) =>
  `<path ${o.id ? `id="${o.id}"` : ''} class="l${o.dash ? ' dash' : ''}${o.hot ? ' hot' : ''}" d="${path}" ${
    o.dash ? '' : 'pathLength="1"'
  } style="--d:${o.d ?? 0}s" ${o.arrow === false ? '' : `marker-end="url(#${o.hot ? 'ahh' : 'ah'})"`}/>`;

const dot = (path: string, dur: number, d: number, begin = 0, r = 3) =>
  `<circle class="dot" r="${r}" style="--d:${d}s"><animateMotion dur="${dur}s" begin="${begin}s" repeatCount="indefinite" path="${path}"/></circle>`;

const txt = (x: number, y: number, s: string, cls = 's', anchor = 'middle', d = 0) =>
  `<text class="${cls} t" x="${x}" y="${y}" text-anchor="${anchor}" style="--d:${d}s">${s}</text>`;

const wrap = (body: string, label: string) => `<svg class="chart" viewBox="0 0 480 300" role="img" aria-label="${label}">
  <defs>
    <marker id="ah" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path class="mk" d="M1,1 L9,5 L1,9" fill="none" stroke-width="1.5"/></marker>
    <marker id="ahh" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path class="mk hot" d="M1,1 L9,5 L1,9" fill="none" stroke-width="1.5"/></marker>
  </defs>${body}</svg>`;

function nmsOverview() {
  const dev = ['Cisco', 'Arista', 'Dell', 'Aruba'];
  let s = txt(51, 28, 'EVE-NG LAB', 's');
  dev.forEach((d, i) => (s += box(14, 40 + i * 34, 74, 26, d, { d: 0.1 + i * 0.08 })));
  s += box(130, 56, 92, 34, 'nms-worker', { sub: 'poll · discover', hot: true, d: 0.5 });
  s += box(130, 120, 92, 34, 'nms-trapd', { sub: 'traps · UDP/162', hot: true, d: 0.6 });
  s += box(130, 200, 92, 34, 'nms-scheduler', { sub: 'emits poll jobs', hot: true, d: 0.7 });
  s += box(262, 196, 100, 38, 'Redis Streams', { sub: 'job queue', d: 0.8 });
  s += box(372, 40, 104, 34, 'VictoriaMetrics', { sub: 'time series', d: 0.9 });
  s += box(372, 110, 104, 34, 'MongoDB', { sub: 'inventory · alerts', d: 1 });
  s += box(384, 196, 84, 34, 'nms-api', { sub: 'REST + web UI', hot: true, d: 1.1 });
  s += box(384, 250, 84, 30, 'nms-admin', { sub: 'CLI', hot: true, d: 1.2 });
  const polls = [53, 87, 121, 155].map((y) => `M130,73 L90,${y}`);
  polls.forEach((p, i) => (s += line(p, { d: 1.2 + i * 0.05 })));
  s += line('M90,155 L128,140', { d: 1.4 });
  s += line('M222,217 L260,215', { d: 1.3, hot: true });
  s += line('M312,196 C312,120 270,76 224,74', { d: 1.45, hot: true });
  s += line('M222,66 C300,50 330,57 370,57', { d: 1.55 });
  s += line('M222,80 C300,100 330,127 370,127', { d: 1.6 });
  s += line('M222,137 C300,140 340,135 370,133', { d: 1.65 });
  s += line('M426,196 L426,146', { d: 1.7 });
  polls.forEach((p, i) => (s += dot(p, 1.6, 2, i * 0.4, 2.5)));
  s += dot('M222,217 L260,215 M312,196 C312,120 270,76 224,74', 2.2, 2.1);
  s += txt(14, 292, 'amber outline: the NMS binaries', 's', 'start', 1.8);
  return wrap(s, 'NMS architecture: five binaries, Redis job queue, MongoDB and VictoriaMetrics');
}

function jobLife() {
  let s = '';
  s += box(196, 14, 120, 36, 'reclaim', { sub: 'crashed consumer', hot: true, d: 1.1 });
  s += box(12, 96, 88, 36, 'enqueue', { sub: 'scheduler', d: 0.1 });
  s += box(126, 96, 92, 36, 'pending', { sub: 'stream entry', d: 0.2 });
  s += box(250, 96, 112, 36, 'claimed', { sub: 'visibility timeout', hot: true, d: 0.3 });
  s += box(390, 96, 80, 36, 'ack ✓', { sub: 'owner-checked', d: 0.4 });
  s += box(244, 178, 124, 36, 'retry', { sub: 'exponential backoff', d: 0.9 });
  s += box(244, 252, 124, 36, 'dead-letter', { sub: 'routed aside', d: 1.3 });
  s += line('M100,114 L124,114', { d: 0.5 });
  s += line('M218,114 L248,114', { d: 0.6 });
  s += line('M362,114 L388,114', { d: 0.7, hot: true });
  s += line('M318,96 C318,62 330,40 318,34', { d: 1, hot: true });
  s += txt(330, 66, 'worker dies', 's', 'start', 1);
  s += line('M196,32 C160,32 168,60 168,94', { d: 1.15, hot: true });
  s += txt(150, 58, 're-queued', 's', 'end', 1.2);
  s += line('M306,132 L306,176', { d: 1 });
  s += txt(314, 158, 'fails', 's', 'start', 1);
  s += line('M244,196 C196,196 176,170 176,134', { d: 1.15 });
  s += txt(196, 214, 'backs off, retries', 's', 'middle', 1.2);
  s += line('M306,214 L306,250', { d: 1.4 });
  s += txt(314, 236, 'keeps failing', 's', 'start', 1.4);
  s += dot('M100,114 L388,114', 2.4, 1.8);
  s += dot('M306,132 L306,176 M244,196 C196,196 176,170 176,134', 2.6, 2, 0.8, 2.5);
  s += dot('M318,96 C318,62 330,40 318,34 M196,32 C160,32 168,60 168,94', 2.8, 2.2, 1.4, 2.5);
  return wrap(s, 'Life of a job in the Redis Streams queue');
}

function subnetSweep() {
  let s = '';
  const cell = 14;
  for (let i = 0; i < 256; i++) {
    const c = i % 16;
    const r = Math.floor(i / 16);
    const chunk = Math.floor(r / 2);
    const found = (i * 37 + 11) % 13 === 0 || (i * 7) % 29 === 3;
    s += `<rect class="cell${found ? ' found' : ''}" x="${20 + c * (cell + 1)}" y="${34 + r * (cell + 1)}" width="${cell}" height="${cell}" rx="2" style="--d:${(
      chunk * 0.7
    ).toFixed(1)}s"/>`;
  }
  s += txt(140, 22, 'ONE SUBNET · 256 ADDRESSES', 's');
  s += box(290, 40, 52, 28, '▶ start', { d: 0.2 });
  s += box(350, 40, 52, 28, '❚❚ pause', { d: 0.3 });
  s += box(410, 40, 58, 28, '↻ resume', { d: 0.4 });
  s += `<rect class="cell found legend" x="292" y="96" width="12" height="12" rx="2"/>`;
  s += txt(312, 106, 'answered ICMP / TCP', 's', 'start');
  s += `<rect class="cell legend sweepdemo" x="292" y="118" width="12" height="12" rx="2"/>`;
  s += txt(312, 128, 'chunk being swept', 's', 'start');
  s += box(290, 156, 178, 36, 'non-root container', { sub: 'CAP_NET_RAW only', hot: true, d: 0.6 });
  s += box(290, 208, 178, 36, 'save + merge addresses', { sub: 'one device, many IPs', d: 0.8 });
  s += line('M379,192 L379,206', { d: 1 });
  s += txt(379, 272, 'illustration', 's', 'middle', 1);
  return wrap(s, 'A subnet swept chunk by chunk');
}

function apiLayers() {
  let s = '';
  const names: [string, string][] = [
    ['request', ''],
    ['Chi router', ''],
    ['JWT', 'identity'],
    ['permissions', 'can they?'],
    ['handler', 'OpenAPI strict'],
  ];
  names.forEach(([n, sub], i) => (s += box(8 + i * 92, 92, 80, 40, n, { sub: sub || undefined, hot: i === 4, d: 0.1 + i * 0.12 })));
  for (let i = 0; i < 4; i++) s += line(`M${88 + i * 92},112 L${98 + i * 92},112`, { d: 0.7 + i * 0.1 });
  s += line('M456,112 L476,112', { d: 1.1, hot: true });
  s += txt(466, 104, '200', 's', 'middle', 1.1);
  s += line('M232,132 L232,160', { d: 1.2 });
  s += txt(232, 172, '401', 's', 'middle', 1.25);
  s += line('M324,132 L324,160', { d: 1.25 });
  s += txt(324, 172, '403', 's', 'middle', 1.3);
  s += line('M150,90 C200,36 370,36 410,90', { d: 1.3, dash: true });
  s += txt(272, 44, 'auth-disabled mode, internal environments', 's', 'middle', 1.3);
  s += box(48, 216, 184, 38, 'audit trail', { sub: 'MongoDB · configurable TTL', hot: true, d: 1.4 });
  s += line('M136,132 L136,214', { d: 1.5, dash: true });
  s += box(300, 216, 176, 38, 'OpenAPI spec', { sub: 'generates the strict interface', d: 1.5 });
  s += line('M416,214 L416,134', { d: 1.6, dash: true });
  s += dot('M48,112 L476,112', 2.6, 1.9);
  return wrap(s, 'A request through the API layers');
}

function envelope() {
  let s = '';
  s += box(20, 40, 250, 222, '', { d: 0.1 });
  s += txt(145, 60, 'MASTER KEY · KEK', 's', 'middle', 0.2);
  s += box(44, 76, 202, 162, '', { d: 0.3 });
  s += txt(145, 96, 'DATA KEY · DEK, wrapped', 's', 'middle', 0.4);
  s += box(70, 124, 150, 84, 'device credential', { sub: 'AES-256-GCM sealed', hot: true, d: 0.5 });
  s += line('M252,36 A14,14 0 1,1 238,22', { d: 0.9, hot: true });
  s += txt(262, 18, 'key rotation', 's', 'start', 0.9);
  [92, 62, 32].forEach((r, i) => {
    s += `<circle class="ring" cx="380" cy="150" r="${r}" style="--d:${0.6 + i * 0.15}s"/>`;
    s += txt(380, 150 - r + 14, ['global', 'subnet', 'device'][i], 's', 'middle', 0.7 + i * 0.15);
  });
  s += txt(380, 272, 'three credential scopes', 's', 'middle', 1.1);
  return wrap(s, 'Envelope encryption and credential scopes');
}

function alertHysteresis() {
  let s = '';
  s += `<line class="axis" x1="40" y1="190" x2="460" y2="190"/><line class="axis" x1="40" y1="30" x2="40" y2="190"/>`;
  s += line('M40,80 L460,80', { dash: true, hot: true, arrow: false, d: 0.2 });
  s += txt(456, 74, 'raise', 's', 'end', 0.2);
  s += line('M40,130 L460,130', { dash: true, arrow: false, d: 0.3 });
  s += txt(456, 144, 'clear', 's', 'end', 0.3);
  const pts = [[40, 170], [70, 160], [95, 150], [115, 120], [135, 85], [150, 70], [168, 78], [185, 100], [200, 92], [218, 112], [236, 96], [252, 118], [270, 104], [290, 122], [306, 100], [322, 118], [340, 140], [360, 158], [385, 150], [410, 165], [440, 158], [460, 168]];
  s += line('M' + pts.map((p) => p.join(',')).join(' L'), { d: 0.4, arrow: false });
  s += txt(236, 58, 'wobbles between the lines do not re-alert', 's', 'middle', 1.6);
  s += `<rect class="band ok" x="40" y="204" width="100" height="16" style="--d:1.2s"/>`;
  s += `<rect class="band act" x="140" y="204" width="192" height="16" style="--d:1.4s"/>`;
  s += `<rect class="band ok" x="332" y="204" width="128" height="16" style="--d:1.6s"/>`;
  s += txt(90, 216, 'OK', 'b', 'middle', 1.2);
  s += txt(236, 216, 'ONE ALERT · ACTIVE', 'b dark', 'middle', 1.4);
  s += txt(396, 216, 'OK', 'b', 'middle', 1.6);
  s += box(40, 246, 90, 30, 'alert', { d: 1.8 });
  s += box(158, 244, 180, 34, 'AIMS client', { sub: 'retry · breaker · rate limit', hot: true, d: 1.9 });
  s += box(372, 246, 88, 30, 'incident', { d: 2 });
  s += line('M130,261 L156,261', { d: 2 });
  s += line('M338,261 L370,261', { d: 2.1 });
  return wrap(s, 'Hysteresis: raise above one threshold, clear below a lower one');
}

function scadaFlow() {
  let s = '<g class="n" style="--d:.1s"><g class="wheel">';
  s += `<circle cx="70" cy="130" r="42" class="ring2"/><circle cx="70" cy="130" r="8" class="ring2"/>`;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const x = 70 + Math.cos(a) * 42;
    const y = 130 + Math.sin(a) * 42;
    s += `<path class="bucket" d="M${x - 5},${y} a5,5 0 0,0 10,0" transform="rotate(${(a * 180) / Math.PI + 90} ${x} ${y})"/>`;
    s += `<line class="spoke" x1="70" y1="130" x2="${x}" y2="${y}"/>`;
  }
  s += '</g></g>';
  s += `<line class="jet" x1="14" y1="86" x2="62" y2="88"/>`;
  s += txt(70, 196, 'Pelton turbine', 'm', 'middle', 0.2);
  s += txt(70, 210, '4 MW · horizontal', 's', 'middle', 0.25);
  s += box(124, 112, 100, 40, 'Field I/O', { sub: 'sensors · actuators', d: 0.4 });
  s += box(238, 112, 84, 40, 'PME PLC', { sub: 'unit control', hot: true, d: 0.55 });
  s += line('M112,132 L122,132', { d: 0.7 });
  s += line('M224,132 L236,132', { d: 0.8 });
  s += line('M322,132 L346,132', { d: 0.9, hot: true });
  s += txt(334, 164, 'network', 's', 'middle', 0.9);
  s += `<g class="n" style="--d:.7s"><rect x="348" y="62" width="120" height="132" rx="6"/>
    <text class="s" x="408" y="78" text-anchor="middle">MOVICON HMI / SCADA</text>
    <polyline class="trend" points="358,120 372,112 386,116 400,100 414,106 428,96 442,102 456,92"/>
    <rect class="alarm" x="358" y="134" width="100" height="12" rx="2"/>
    <text class="s dark" x="408" y="143" text-anchor="middle">ALARM · unit</text>
    <rect class="row" x="358" y="152" width="100" height="10" rx="2"/>
    <rect class="row" x="358" y="168" width="100" height="10" rx="2"/></g>`;
  s += line('M140,230 L466,230', { dash: true, arrow: false, d: 1.1 });
  s += txt(303, 250, 'end-to-end I/O testing · loop checks · network verification', 's', 'middle', 1.2);
  s += txt(303, 268, 'commissioning support', 's', 'middle', 1.3);
  s += dot('M112,132 L346,132', 2, 1.4);
  return wrap(s, 'Signal flow from the turbine to the SCADA screens');
}

function roverLoop() {
  let s = '';
  s += `<rect class="frame" x="14" y="34" width="332" height="186" rx="10" style="--d:.1s"/>`;
  s += txt(26, 52, 'MATLAB / SIMULINK MODEL', 's', 'start', 0.1);
  s += txt(34, 104, 'setpoint', 's', 'start', 0.2);
  s += `<g class="n" style="--d:.3s"><circle cx="96" cy="110" r="12"/><text x="96" y="114" text-anchor="middle">Σ</text></g>`;
  s += box(130, 90, 82, 40, 'controller', { hot: true, d: 0.4 });
  s += box(236, 90, 90, 40, 'rover', { sub: 'plant', d: 0.5 });
  s += box(166, 160, 80, 34, 'sensors', { d: 0.6 });
  s += line('M60,110 L82,110', { d: 0.6 });
  s += line('M108,110 L128,110', { d: 0.7 });
  s += line('M212,110 L234,110', { d: 0.8 });
  s += line('M326,110 L326,177 L248,177', { d: 0.9 });
  s += line('M166,177 L96,177 L96,124', { d: 1 });
  s += line('M346,126 L372,126', { d: 1.2, hot: true });
  s += box(374, 100, 94, 50, 'hardware', { sub: 'trials', hot: true, d: 1.3 });
  s += `<g class="n" style="--d:1.4s"><rect x="386" y="172" width="70" height="22" rx="4"/>
    <circle cx="396" cy="202" r="8"/><circle cx="421" cy="202" r="8"/><circle cx="446" cy="202" r="8"/></g>`;
  s += txt(421, 232, 'timing issues', 's', 'middle', 1.5);
  s += txt(421, 244, 'debugged on hardware', 's', 'middle', 1.5);
  s += txt(180, 252, 'helical angle mechanism: simpler, lower part cost', 's', 'middle', 1.6);
  s += txt(180, 266, 'trade-offs documented · BOM prepared', 's', 'middle', 1.7);
  s += dot('M108,110 L326,110 L326,177 L96,177 L96,124', 3, 1.6);
  return wrap(s, 'Control loop verified in Simulink before hardware trials');
}

function battery() {
  let s = '';
  s += box(12, 50, 104, 40, 'INA219', { sub: 'voltage · current', d: 0.1 });
  s += box(12, 112, 104, 40, 'DHT11', { sub: 'temperature', d: 0.2 });
  s += box(180, 76, 104, 50, 'STM32F103', { sub: 'ARM Cortex-M3', hot: true, d: 0.35 });
  s += box(180, 146, 104, 30, 'SoC', { sub: 'Coulomb counting', d: 0.5 });
  s += box(326, 46, 128, 36, 'relay cut-off', { sub: 'on fault conditions', d: 0.6 });
  s += box(326, 104, 128, 40, 'LCD', { sub: 'State-of-Health', d: 0.7 });
  s += line('M116,70 L178,94', { d: 0.6, hot: true });
  s += txt(146, 74, 'I²C', 'm', 'middle', 0.6);
  s += line('M116,132 L178,112', { d: 0.65 });
  s += line('M232,126 L232,144', { d: 0.7, arrow: false });
  s += line('M284,92 L324,66', { d: 0.8 });
  s += line('M284,108 L324,122', { d: 0.85 });
  s += box(12, 222, 124, 36, 'NASA PCOE', { sub: 'battery ageing data', d: 1 });
  s += box(162, 222, 118, 36, 'Random Forest', { sub: 'regressor · Python', hot: true, d: 1.1 });
  s += box(306, 222, 54, 36, 'SOH', { d: 1.2 });
  s += line('M136,240 L160,240', { d: 1.2 });
  s += line('M280,240 L304,240', { d: 1.25 });
  s += line('M333,222 L360,146', { d: 1.3, dash: true });
  // R² gauge
  s += `<circle class="gauge-track" cx="420" cy="232" r="30"/>
    <circle class="gauge" cx="420" cy="232" r="30" pathLength="1" style="--v:0.94" transform="rotate(-90 420 232)"/>
    <text class="m" x="420" y="236" text-anchor="middle">0.94</text><text class="s" x="420" y="276" text-anchor="middle">R² · MAE &lt; 0.2%</text>`;
  s += dot('M116,70 L178,94', 1.4, 1.5, 0, 2.5);
  return wrap(s, 'Battery Health Monitoring System block diagram');
}

function unet() {
  let s = '';
  const enc = [[70, 40, 26, 70], [110, 100, 22, 56], [146, 150, 18, 44], [178, 192, 16, 34]];
  const dec = [[384, 40, 26, 70], [348, 100, 22, 56], [316, 150, 18, 44], [286, 192, 16, 34]];
  enc.forEach(([x, y, w, h], i) => (s += `<rect class="blk forming" x="${x}" y="${y}" width="${w}" height="${h}" rx="3" style="--d:${0.2 + i * 0.15}s"/>`));
  s += `<rect class="blk hot forming" x="206" y="222" width="68" height="22" rx="3" style="--d:.8s"/>`;
  dec.forEach(([x, y, w, h], i) => (s += `<rect class="blk forming" x="${x}" y="${y}" width="${w}" height="${h}" rx="3" style="--d:${1.4 - i * 0.15}s"/>`));
  for (let i = 0; i < 4; i++) {
    const [ex, ey, ew, eh] = enc[i];
    const [dx, , ,] = dec[i];
    s += line(`M${ex + ew + 2},${ey + eh / 2} L${dx - 2},${ey + eh / 2}`, { dash: true, d: 1.5 + i * 0.1 });
  }
  s += line('M96,112 L112,98', { d: 0.4 });
  s += line('M132,158 L148,148', { d: 0.5 });
  s += line('M164,196 L178,190', { d: 0.6 });
  s += line('M194,228 L204,232', { d: 0.7 });
  s += line('M274,232 L286,226', { d: 0.9 });
  s += line('M302,190 L316,196', { d: 1 });
  s += line('M334,148 L348,158', { d: 1.1 });
  s += line('M370,98 L384,112', { d: 1.2 });
  s += `<g class="n" style="--d:.1s"><rect x="14" y="52" width="46" height="46" rx="4"/>
    <ellipse class="ct" cx="37" cy="75" rx="17" ry="14"/><ellipse class="ct" cx="30" cy="77" rx="4" ry="6"/><ellipse class="ct" cx="44" cy="77" rx="4" ry="6"/></g>`;
  s += txt(37, 114, 'CT slice', 's', 'middle', 0.1);
  s += `<g class="n" style="--d:1.6s"><rect x="420" y="52" width="46" height="46" rx="4"/>
    <ellipse class="mask" cx="449" cy="78" rx="6" ry="8"/></g>`;
  s += txt(443, 114, 'mask', 's', 'middle', 1.6);
  s += line('M60,75 L68,75', { d: 0.2 });
  s += line('M410,75 L418,75', { d: 1.6 });
  s += txt(240, 20, 'BASELINE U-NET · MONAI · KiTS', 's', 'middle', 0.1);
  s += txt(112, 214, 'encoder', 's', 'middle', 0.3);
  s += txt(368, 214, 'decoder', 's', 'middle', 1.2);
  s += `<rect class="frame" x="140" y="262" width="200" height="28" rx="6" style="--d:1.9s"/>`;
  s += txt(240, 280, 'next: conditional diffusion models', 's', 'middle', 1.9);
  return wrap(s, 'U-Net segmentation baseline');
}

function grades() {
  const rows: [string, number, string, number][] = [
    ['Matriculation · CBSE · 2019', 0.934, '93.4%', 60],
    ['Intermediate · CBSE · 2021', 0.766, '76.6%', 140],
    ['B.Tech Electrical Engineering · AMU · 2026', 0.82, 'CGPA 8.2 / 10', 220],
  ];
  let s = '';
  rows.forEach(([label, v, val, y], i) => {
    s += txt(20, y, label, 'm', 'start', 0.1 + i * 0.2);
    s += `<rect class="track" x="20" y="${y + 12}" width="440" height="14" rx="7"/>`;
    s += `<rect class="fill${i === 2 ? ' hot' : ''}" x="20" y="${y + 12}" width="${440 * v}" height="14" rx="7" style="--d:${0.3 + i * 0.25}s"/>`;
    s += txt(460, y, val, 'm', 'end', 0.5 + i * 0.25);
  });
  return wrap(s, 'Academic record');
}

function gateRank() {
  const cols = 60;
  const rows = 10;
  const frac = 8899 / 65801;
  let s = '';
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const rank = (c * rows + r) / (cols * rows);
      s += `<circle class="cand${rank < frac ? ' top' : ''}" cx="${30 + c * 7.1}" cy="${84 + r * 8}" r="2.2" style="--d:${(c * 0.02).toFixed(2)}s"/>`;
    }
  }
  const mx = 30 + frac * cols * 7.1;
  s += line(`M${mx},64 L${mx},166`, { hot: true, arrow: false, d: 1.3 });
  s += txt(mx, 56, 'AIR 8,899', 'm hot', 'middle', 1.4);
  s += txt(30, 186, 'rank 1', 's', 'start', 0.2);
  s += txt(450, 186, '65,801 candidates', 's', 'end', 1.2);
  s += line(`M30,200 L${mx},200`, { hot: true, arrow: false, d: 1.6 });
  s += txt((30 + mx) / 2 + 6, 220, 'top 13.5%', 'm hot', 'start', 1.7);
  s += txt(240, 262, 'GATE 2026 · ELECTRICAL ENGINEERING · QUALIFIED', 's', 'middle', 1.9);
  return wrap(s, 'GATE 2026 rank among all candidates');
}

function chess() {
  let s = '';
  const sq = 32;
  const ox = 112;
  const oy = 20;
  const path = ['b1', 'c3', 'e4', 'f6', 'd7', 'b6', 'a4', 'c5', 'e6', 'g7', 'h5', 'g3', 'e2', 'c1'];
  const at = (p: string) => [ox + (p.charCodeAt(0) - 96 - 0.5) * sq, oy + (8 - Number(p[1]) + 0.5) * sq];
  for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) {
    s += `<rect class="sq${(f + r) % 2 ? ' dk' : ''}" x="${ox + f * sq}" y="${oy + r * sq}" width="${sq}" height="${sq}"/>`;
  }
  path.forEach((p, i) => {
    const [x, y] = at(p);
    s += `<circle class="visit" cx="${x}" cy="${y}" r="5" style="--d:${0.4 + i * 0.22}s"/>`;
  });
  const d = 'M' + path.map((p) => at(p).join(',')).join(' L');
  s += line(d, { hot: true, arrow: false, d: 0.3 });
  s += `<text class="knight" font-size="24"><animateMotion dur="7s" repeatCount="indefinite" path="${d}" rotate="0"/>♞</text>`;
  return wrap(s, 'A knight crossing the board');
}

function events() {
  let s = '';
  const steps: [string, string][] = [['the plan', ''], ['logistics', 'mostly'], ['on schedule', 'kept'], ['the event', 'happens']];
  s += line('M60,150 L420,150', { d: 0.2, arrow: false });
  steps.forEach(([a, b], i) => {
    const x = 60 + i * 120;
    s += `<g class="n${i === 3 ? ' hot' : ''}" style="--d:${0.3 + i * 0.2}s"><circle cx="${x}" cy="150" r="16"/><text x="${x}" y="154" text-anchor="middle">${i + 1}</text></g>`;
    s += txt(x, 196, a, 'm', 'middle', 0.4 + i * 0.2);
    if (b) s += txt(x, 212, b, 's', 'middle', 0.45 + i * 0.2);
  });
  s += dot('M60,150 L420,150', 3.5, 1.2, 0, 4);
  s += txt(240, 90, 'TECHNICAL EVENTS · AMU', 's', 'middle', 0.1);
  return wrap(s, 'Event coordination: from the plan to the day');
}

function xnn() {
  let s = '';
  // architecture: every hidden neuron is a whole XGBoost model
  s += box(8, 50, 58, 40, 'image', { sub: '28×28', d: 0.1 });
  s += box(84, 44, 88, 52, 'features', { sub: 'pixels · HOG', d: 0.2 });
  const l1 = [22, 50, 78, 106].map((y) => y + 2);
  const l2 = [36, 64, 92].map((y) => y + 2);
  l1.forEach((y, i) => (s += box(204, y, 50, 22, 'XGB', { hot: true, d: 0.4 + i * 0.06 })));
  l2.forEach((y, i) => (s += box(288, y, 50, 22, 'XGB', { hot: true, d: 0.75 + i * 0.06 })));
  s += box(368, 46, 104, 50, 'output head', { sub: 'XGBoost or MLP', d: 1 });
  s += line('M66,70 L82,70', { d: 0.2 });
  l1.forEach((y, i) => (s += line(`M172,70 L202,${y + 11}`, { d: 0.35 + i * 0.05, arrow: false })));
  l1.forEach((a) => l2.forEach((b, j) => (s += line(`M254,${a + 11} L286,${b + 11}`, { d: 0.7 + j * 0.05, arrow: false }))));
  l2.forEach((y, i) => (s += line(`M338,${y + 11} L366,71`, { d: 0.95 + i * 0.04, arrow: false })));
  s += txt(229, 14, 'layer 1', 's', 'middle', 0.4);
  s += txt(313, 28, 'layer 2', 's', 'middle', 0.75);
  s += dot('M172,70 L202,61 L254,61 L286,75 L338,75 L366,71', 2.6, 1.2, 0, 2.5);
  // the pilot: MNIST accuracy, mean of 3 seeds (5,000 train / 1,500 test)
  const rows: [string, number, boolean][] = [
    ['XGBoost', 0.97, false],
    ['MLP', 0.9678, false],
    ['Random Forest', 0.9669, false],
    ['XNN-T', 0.7307, true],
    ['XNN-H', 0.7047, true],
  ];
  s += txt(14, 164, 'PILOT · MNIST ACCURACY · MEAN OF 3 SEEDS', 's', 'start', 1.2);
  const x0 = 112;
  const w = 312;
  rows.forEach(([label, v, hot], i) => {
    const y = 176 + i * 22;
    s += txt(x0 - 10, y + 11, label, hot ? 'm hot' : 'm', 'end', 1.3 + i * 0.08);
    s += `<rect class="track" x="${x0}" y="${y + 2}" width="${w}" height="12" rx="4"/>`;
    s += `<rect class="fill${hot ? ' hot' : ' mute'}" x="${x0}" y="${y + 2}" width="${(w * v).toFixed(1)}" height="12" rx="4" style="--d:${1.35 + i * 0.08}s"/>`;
    s += txt(x0 + w + 8, y + 11, `${(v * 100).toFixed(1)}%`, 'm', 'start', 1.5 + i * 0.08);
  });
  return wrap(s, 'XNN: layers of XGBoost neurons, and the pilot accuracy on MNIST against baselines');
}

function curriculum() {
  // three courses as three tracks of milestones, in the order they are taught
  const tracks: [string, string, string[]][] = [
    ['MACHINE LEARNING', '134 videos', ['EDA', 'features', 'regression', 'SVM · trees', 'ensembles', 'clustering']],
    ['DEEP LEARNING', '84 videos', ['perceptron', 'backprop', 'optimisers', 'CNN', 'RNN · LSTM', 'transformer']],
    ['GENAI · LANGCHAIN', '21 videos', ['prompts', 'chains', 'RAG', 'tools', 'agent', 'Ollama']],
  ];
  let s = '';
  tracks.forEach(([name, count, steps], t) => {
    const y = 54 + t * 86;
    const d = 0.2 + t * 0.5;
    s += txt(14, y - 22, name, 'm hot', 'start', d);
    s += txt(466, y - 22, count, 's', 'end', d);
    s += line(`M20,${y} L460,${y}`, { arrow: false, d });
    steps.forEach((st, i) => {
      const x = 32 + i * 83;
      s += `<circle class="stop${i === steps.length - 1 ? ' hot' : ''}" cx="${x}" cy="${y}" r="5" style="--d:${(d + 0.1 + i * 0.07).toFixed(2)}s"/>`;
      s += txt(x, y + 22, st, 's', 'middle', d + 0.15 + i * 0.07);
    });
    s += dot(`M20,${y} L460,${y}`, 4 + t, d + 0.4, 0, 2.5);
  });
  return wrap(s, 'Three CampusX courses: machine learning, deep learning, and generative AI with LangChain');
}

const builders: Record<ChartKind, () => string> = {
  'nms-overview': nmsOverview,
  'job-life': jobLife,
  'subnet-sweep': subnetSweep,
  'api-layers': apiLayers,
  envelope,
  'alert-hysteresis': alertHysteresis,
  'scada-flow': scadaFlow,
  'rover-loop': roverLoop,
  battery,
  unet,
  grades,
  'gate-rank': gateRank,
  chess,
  events,
  xnn,
  curriculum,
};

export const chart = (k: ChartKind) => builders[k]();
