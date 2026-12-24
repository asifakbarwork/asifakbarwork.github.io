// The single source of truth for every word and number on the site.
// Sources: Asif's resumes (Network Engineer and SCADA versions, 2026), his GATE 2026
// scorecard, and his NMS work at Temflo. Nothing here is invented: when a fact is not
// known yet, the field is left empty and the page hides it or shows "to be added".

export type RegionId = 'experience' | 'projects' | 'learning' | 'drive';

export type ChartKind =
  | 'nms-overview'
  | 'job-life'
  | 'subnet-sweep'
  | 'api-layers'
  | 'envelope'
  | 'alert-hysteresis'
  | 'scada-flow'
  | 'rover-loop'
  | 'battery'
  | 'unet'
  | 'grades'
  | 'gate-rank'
  | 'chess'
  | 'events';

export interface Metric {
  value: number;
  label: string;
  prefix?: string;
  suffix?: string;
  decimals?: number;
}

export interface Region {
  id: RegionId;
  cortex: string;
  label: string;
  colour: string;
  labelPos: [number, number, number];
}

export interface Memory {
  id: string;
  region: RegionId;
  title: string;
  /** Short label shown on the neuron. */
  label: string;
  org?: string;
  role?: string;
  dates: string;
  year: string;
  summary: string;
  question: string;
  did: string[];
  outcome: string[];
  metrics: Metric[];
  chart: ChartKind;
  chartCaption: string;
  tech: string[];
  tags: string[];
  related?: string[];
  links?: { label: string; href: string }[];
  award?: string;
  ongoing?: boolean;
  hub?: boolean;
  parent?: string;
  /** Slots for photos/certificates that Asif will supply. */
  gallery?: { src?: string; caption: string }[];
  pos: [number, number, number];
}

export const profile = {
  name: 'Asif Akbar',
  headline: 'Network & Automation Engineer',
  subline: 'B.Tech Electrical Engineering, AMU · Temflo Systems, Delhi-NCR',
  location: 'Delhi-NCR, India',
  summary: [
    'I work at Temflo Systems on SCADA, automation and monitoring software. On a 4 MW hydro project I worked on PLC control upgrades, SCADA screens, I/O testing, loop checks and commissioning support.',
    'I also build NMS, a distributed network management system written in Go: the job queue, discovery pipeline, REST API, credential storage and alert engine, validated against real devices in an EVE-NG lab.',
    'My background is Electrical Engineering, so I am equally comfortable reading a circuit diagram or reviewing a goroutine leak. Outside work I am studying deep learning, currently medical image segmentation on kidney tumour CT data.',
  ],
  email: 'asifakbaraashu@gmail.com',
  github: 'https://github.com/asifakbarwork',
  // Asif to provide. An empty value hides the link everywhere.
  linkedin: '',
  resumePdf: '',
  skills: [
    { group: 'Automation & Control', items: ['PLC (PME platform)', 'HMI/SCADA (Emerson Movicon)', 'Field I/O interfacing', 'Alarm visibility', 'MATLAB/Simulink'] },
    { group: 'Testing & Commissioning', items: ['End-to-end I/O testing', 'Loop checks', 'Industrial network verification', 'Commissioning support'] },
    { group: 'Languages', items: ['Go', 'Python', 'Embedded C', 'C++', 'SQL', 'Bash'] },
    { group: 'Backend & Data', items: ['Redis Streams', 'MongoDB', 'VictoriaMetrics', 'Chi router', 'OpenAPI code generation'] },
    { group: 'Networking', items: ['SNMP', 'ICMP raw sockets', 'TCP probing', 'Token-bucket rate limiting', 'Alert state machines'] },
    { group: 'Security & Tooling', items: ['AES-256-GCM envelope encryption', 'JWT middleware', 'Docker', 'GitHub Actions CI', 'golangci-lint', 'Linux capabilities'] },
    { group: 'ML & Vision', items: ['PyTorch', 'MONAI', 'OpenCV', 'Scikit-learn', 'CNNs', 'Random Forest'] },
    { group: 'Embedded', items: ['STM32 (ARM Cortex-M3)', 'I²C / UART / SPI', 'Sensor integration'] },
  ],
};

export const regions: Region[] = [
  { id: 'experience', cortex: 'Motor cortex', label: 'Experience', colour: '#7fe7ff', labelPos: [-9, 9.2, -3] },
  { id: 'projects', cortex: 'Prefrontal cortex', label: 'Projects', colour: '#a78bfa', labelPos: [9.5, 8.8, 0] },
  { id: 'learning', cortex: 'Hippocampus', label: 'Learning', colour: '#8ff0c8', labelPos: [5, -10, 4] },
  { id: 'drive', cortex: 'Amygdala', label: 'Drive', colour: '#ffcf8a', labelPos: [0, 10.8, 6.5] },
];

export const memories: Memory[] = [
  // ───────────────────────── Experience ─────────────────────────
  {
    id: 'nms',
    region: 'experience',
    hub: true,
    title: 'NMS: a distributed network management system',
    label: 'Temflo NMS',
    org: 'Temflo Systems Private Limited',
    role: 'Network Engineer',
    dates: '2026 — Present',
    year: '2026',
    summary: 'A Go monorepo that discovers, polls and alerts on network devices, built through reviewed PRs and tested against real vendor gear.',
    question: 'How do you watch a whole network of switches and routers, find what is on it, and raise the right alert at the right time, without the system itself becoming the thing that fails?',
    did: [
      'Worked on NMS, a Go monorepo shipping five binaries: API, worker, scheduler, trap daemon and admin CLI.',
      'Built the backbone pieces: the Redis Streams job queue, the discovery pipeline, the REST API layer, credential management and the alert engine.',
      'Every change went through PR review, gofmt, go vet, golangci-lint and race-detector runs before merging.',
    ],
    outcome: [
      'Authored 290+ Go files across 23+ PRs, and roughly half of them are unit and integration tests.',
      'Validated end to end in an EVE-NG lab against virtual Cisco, Arista, Dell and Aruba devices.',
    ],
    metrics: [
      { value: 290, suffix: '+', label: 'Go files authored' },
      { value: 50, prefix: '~', suffix: '%', label: 'of them tests' },
      { value: 23, suffix: '+', label: 'pull requests' },
      { value: 4, label: 'vendor platforms in the lab' },
    ],
    chart: 'nms-overview',
    chartCaption: 'Five binaries around a Redis job queue, MongoDB inventory and VictoriaMetrics time series.',
    tech: ['Go', 'Redis Streams', 'MongoDB', 'VictoriaMetrics', 'SNMP', 'ICMP', 'Docker', 'GitHub Actions'],
    tags: ['go', 'redis', 'mongodb', 'networking', 'backend', 'testing', 'temflo'],
    related: ['nms-queue', 'nms-discovery', 'nms-api', 'nms-vault', 'nms-alerts', 'hydro'],
    pos: [-9, 1, -2],
  },
  {
    id: 'nms-queue',
    region: 'experience',
    parent: 'nms',
    title: 'The Redis Streams job queue',
    label: 'Job queue',
    org: 'Temflo Systems · NMS',
    dates: '2026',
    year: '2026',
    summary: 'Written from scratch: every poll and discovery job in NMS flows through it.',
    question: 'Thousands of polling jobs, workers that can crash halfway through one: how do you make sure no job is lost and none is done twice?',
    did: [
      'Wrote the Redis Streams job queue from scratch on consumer groups.',
      'Visibility timeouts and exponential backoff for retries, with dead-letter routing for jobs that keep failing.',
      'Reclaim of jobs left behind by crashed consumers, and ownership-checked acknowledgements so a worker can only finish a job it still holds.',
    ],
    outcome: [
      'A queue that recovers on its own from crashed workers and poison jobs, and that the scheduler, worker and discovery pipeline all build on.',
    ],
    metrics: [],
    chart: 'job-life',
    chartCaption: 'The life of a job: claimed, retried with backoff, reclaimed after a crash, or dead-lettered.',
    tech: ['Go', 'Redis Streams', 'Consumer groups'],
    tags: ['go', 'redis', 'backend', 'reliability', 'temflo'],
    related: ['nms', 'nms-discovery'],
    pos: [-13, 3.4, -0.4],
  },
  {
    id: 'nms-discovery',
    region: 'experience',
    parent: 'nms',
    title: 'The discovery pipeline',
    label: 'Discovery',
    org: 'Temflo Systems · NMS',
    dates: '2026',
    year: '2026',
    summary: 'End to end, from the scheduler controls to the devices saved in inventory.',
    question: 'How do you sweep whole subnets for live devices, safely, from a container that does not run as root?',
    did: [
      'Built a discovery scheduler with start, pause and resume controls.',
      'Chunked ICMP and TCP sweeps running from a non-root container image, using only the CAP_NET_RAW capability.',
      'A device save and address merge handler, so a device found on several addresses stays one device.',
    ],
    outcome: [
      'Discovery runs end to end, covered by a Docker integration test that runs in CI.',
    ],
    metrics: [],
    chart: 'subnet-sweep',
    chartCaption: 'Illustration: a subnet swept chunk by chunk, with pause and resume between chunks.',
    tech: ['Go', 'ICMP raw sockets', 'TCP probing', 'Docker', 'CAP_NET_RAW', 'CI'],
    tags: ['go', 'networking', 'docker', 'ci', 'temflo'],
    related: ['nms', 'nms-queue'],
    pos: [-9.6, 5.6, -4.8],
  },
  {
    id: 'nms-api',
    region: 'experience',
    parent: 'nms',
    title: 'The REST API layer',
    label: 'REST API & security',
    org: 'Temflo Systems · NMS',
    dates: '2026',
    year: '2026',
    summary: 'A typed, authenticated, audited API in front of the whole system.',
    question: 'How do you give operators and other systems one safe door into the NMS, and keep a record of who walked through it?',
    did: [
      'Put together the API on the Chi router, behind an OpenAPI-generated strict interface.',
      'JWT and permission middleware, plus an auth-disabled mode for internal environments.',
      'A request-audit trail stored in MongoDB with a configurable TTL.',
    ],
    outcome: [
      'Every request is typed by the OpenAPI contract, checked for identity and permission, and audited.',
    ],
    metrics: [],
    chart: 'api-layers',
    chartCaption: 'A request through the layers: router, authentication, permissions, typed handler, audit.',
    tech: ['Go', 'Chi', 'OpenAPI', 'JWT', 'MongoDB'],
    tags: ['go', 'backend', 'security', 'mongodb', 'temflo'],
    related: ['nms', 'nms-vault'],
    pos: [-5.2, 3.8, -4],
  },
  {
    id: 'nms-vault',
    region: 'experience',
    parent: 'nms',
    title: 'Credential management',
    label: 'Credential vault',
    org: 'Temflo Systems · NMS',
    dates: '2026',
    year: '2026',
    summary: 'Device credentials encrypted at rest, scoped, rotatable and testable live.',
    question: 'An NMS holds the keys to every device on the network. How do you store them so that a leaked database is not a leaked network?',
    did: [
      'Credentials at three scopes: global, subnet and device.',
      'AES-256-GCM envelope encryption with key rotation.',
      'Create, update, list and live-test endpoints, and transactional linking of credentials to devices.',
    ],
    outcome: [
      'Secrets are never stored in plain text, keys can rotate, and an operator can test a credential against a device before relying on it.',
    ],
    metrics: [
      { value: 256, suffix: '-bit', label: 'AES-GCM keys' },
      { value: 3, label: 'credential scopes' },
    ],
    chart: 'envelope',
    chartCaption: 'Envelope encryption: a data key seals each secret, and a master key seals the data key.',
    tech: ['Go', 'AES-256-GCM', 'MongoDB transactions', 'SNMP'],
    tags: ['go', 'security', 'mongodb', 'temflo'],
    related: ['nms', 'nms-api'],
    pos: [-5.6, -1.6, 0.8],
  },
  {
    id: 'nms-alerts',
    region: 'experience',
    parent: 'nms',
    title: 'The alert engine and Alerts page',
    label: 'Alert engine',
    org: 'Temflo Systems · NMS',
    dates: '2026',
    year: '2026',
    summary: 'From a noisy signal to one clear alert, sent on to the incident system and shown to operators.',
    question: 'A link flaps, a CPU hovers near its threshold: how do you raise one honest alert instead of a hundred noisy ones?',
    did: [
      'Shipped the alert engine: a hysteresis state machine with MongoDB-backed alert records.',
      'An AIMS API client with retries, a circuit breaker and rate limiting.',
      'The Alerts page in React and TypeScript: active totals by severity, a count on the Alerts menu item, and the alert history.',
    ],
    outcome: [
      'Validated end to end in EVE-NG against Cisco, Arista, Dell and Aruba gear.',
    ],
    metrics: [{ value: 4, label: 'vendor platforms validated' }],
    chart: 'alert-hysteresis',
    chartCaption: 'Illustration of hysteresis: an alert raises above one threshold and clears only below a lower one.',
    tech: ['Go', 'MongoDB', 'React', 'TypeScript', 'Circuit breaker', 'EVE-NG'],
    tags: ['go', 'networking', 'reliability', 'mongodb', 'alarms', 'temflo'],
    related: ['nms', 'hydro'],
    pos: [-12.6, -2, -3.8],
  },
  {
    id: 'hydro',
    region: 'experience',
    title: 'Mandakini Hydro Project',
    label: 'Hydro SCADA',
    org: 'Temflo Systems Private Limited',
    role: 'SCADA & Automation Engineer',
    dates: '2026 — Present',
    year: '2026',
    summary: 'Control and SCADA work on a 4 MW horizontal Pelton turbine.',
    question: 'How do you make a running hydro plant more reliable to control, and give its operators a clear view of every signal and alarm?',
    did: [
      'Executed control system upgrades on the PME platform, where the PME PLC handles unit control and field I/O interfacing.',
      'Designed, built and modified HMI/SCADA screens in Emerson Movicon for real-time plant monitoring and alarm visibility.',
      'Performed end-to-end I/O testing, loop checks and industrial network communication verification.',
    ],
    outcome: [
      'Supported site coordination, engineering requirement analysis and plant commissioning.',
    ],
    metrics: [{ value: 4, suffix: ' MW', label: 'horizontal Pelton turbine' }],
    chart: 'scada-flow',
    chartCaption: 'From the turbine to the operator: field I/O, the PME PLC, the industrial network and the SCADA screens.',
    tech: ['PLC (PME)', 'Emerson Movicon', 'HMI/SCADA', 'Field I/O', 'Loop checks'],
    tags: ['scada', 'control', 'automation', 'alarms', 'electrical', 'temflo'],
    related: ['nms', 'iisc'],
    pos: [-6.6, -6, 3.2],
  },
  {
    id: 'iisc',
    region: 'experience',
    title: 'Autonomous rover, IISc Bengaluru',
    label: 'IISc internship',
    org: 'Robotics & Control Systems, IISc Bengaluru',
    role: 'Engineering Intern',
    dates: 'Dec 2024 — Jan 2025',
    year: '2024',
    summary: 'Sensors, control logic and models for an autonomous rover.',
    question: 'How do you know a control algorithm will behave before you trust it with real hardware?',
    did: [
      'Helped integrate sensors and control logic for an autonomous rover, alongside the mechanical and embedded software teams.',
      'Built and ran MATLAB/Simulink models to verify control algorithms before hardware trials.',
      'Debugged timing issues that surfaced once the code moved to real hardware.',
    ],
    outcome: [
      'Proposed a simpler helical angle adjustment mechanism that cut part cost; documented the trade-offs and prepared the BOM.',
    ],
    metrics: [],
    chart: 'rover-loop',
    chartCaption: 'Model first: the control loop verified in Simulink, then on the rover.',
    tech: ['MATLAB', 'Simulink', 'Sensors', 'Control systems', 'BOM'],
    tags: ['control', 'embedded', 'matlab', 'hardware'],
    related: ['battery', 'hydro'],
    pos: [-1.8, -2.6, -6],
  },

  // ───────────────────────── Projects ─────────────────────────
  {
    id: 'battery',
    region: 'projects',
    title: 'Battery Health Monitoring System',
    label: 'Battery health',
    role: 'Final-year B.Tech project',
    org: 'ZHCET, Aligarh Muslim University',
    dates: '2025 — 2026',
    year: '2026',
    award: '3rd Best Project · Expo 2.0, ZHCET AMU (2026)',
    summary: 'Real-time battery monitoring on an STM32, with a machine-learning estimate of battery health.',
    question: 'Can a small microcontroller watch a battery in real time, protect it from faults, and tell you how healthy it still is?',
    did: [
      'Monitored voltage, current and temperature in real time with an INA219 over I²C and a DHT11, with relay-based load cut-off on fault conditions.',
      'Estimated state of charge by Coulomb counting.',
      'Trained a Random Forest Regressor on NASA PCOE battery-ageing data to predict State-of-Health, displayed on an LCD.',
    ],
    outcome: [
      'State-of-Health prediction reached R² = 0.94 with MAE under 0.2% on the test set.',
      'Awarded 3rd Best Project at Expo 2.0, ZHCET AMU (2026).',
    ],
    metrics: [
      { value: 0.94, decimals: 2, label: 'R² for State-of-Health' },
      { value: 0.2, decimals: 1, prefix: '< ', suffix: '%', label: 'mean absolute error' },
      { value: 3, suffix: 'rd', label: 'best project, Expo 2.0' },
    ],
    chart: 'battery',
    chartCaption: 'Sensors over I²C into the STM32, which protects the load and shows SoC and SOH.',
    tech: ['STM32F103', 'Embedded C', 'Python', 'I²C', 'INA219', 'DHT11', 'Random Forest'],
    tags: ['embedded', 'ml', 'python', 'hardware', 'electrical', 'amu'],
    related: ['iisc', 'amu', 'kidney'],
    gallery: [
      { caption: 'Award certificate' },
      { caption: 'The hardware' },
      { caption: 'At Expo 2.0' },
    ],
    pos: [7.4, 2.2, 2.6],
  },
  {
    id: 'kidney',
    region: 'projects',
    ongoing: true,
    title: 'Kidney Tumour Segmentation',
    label: 'Kidney tumour segmentation',
    role: 'Ongoing research project',
    dates: '2026 — ongoing',
    year: '2026',
    summary: 'Learning medical image segmentation on the KiTS kidney tumour CT dataset.',
    question: 'Can a network learn to outline a kidney tumour in a CT scan, slice by slice?',
    did: [
      'Setting up a segmentation pipeline on the KiTS CT dataset: loading volumes and writing preprocessing transforms.',
      'Getting a baseline U-Net running with MONAI.',
    ],
    outcome: [
      'Next: reading into conditional diffusion models for medical image segmentation, working through the architecture before implementing it.',
    ],
    metrics: [],
    chart: 'unet',
    chartCaption: 'The baseline: a U-Net that maps a CT slice to a segmentation mask. Still forming.',
    tech: ['Python', 'PyTorch', 'MONAI', 'U-Net', 'Diffusion models'],
    tags: ['ml', 'python', 'deep-learning'],
    related: ['battery'],
    pos: [11.6, 5.6, -1.6],
  },

  // ───────────────────────── Learning ─────────────────────────
  {
    id: 'amu',
    region: 'learning',
    title: 'B.Tech in Electrical Engineering',
    label: 'B.Tech, AMU',
    org: 'Aligarh Muslim University, Aligarh',
    dates: 'Graduated June 2026',
    year: '2026',
    summary: 'Electrical Engineering at ZHCET, Aligarh Muslim University, graduated with a CGPA of 8.2.',
    question: 'Where did it start?',
    did: [
      'B.Tech in Electrical Engineering at Aligarh Muslim University, graduated June 2026.',
      'Intermediate (CBSE), 2021, and Matriculation (CBSE), 2019.',
    ],
    outcome: [
      'Graduated with a CGPA of 8.2, with a final-year project that won 3rd Best Project at Expo 2.0.',
    ],
    metrics: [
      { value: 8.2, decimals: 1, label: 'CGPA, B.Tech', suffix: ' / 10' },
      { value: 93.4, decimals: 1, suffix: '%', label: 'Matriculation, 2019' },
      { value: 76.6, decimals: 1, suffix: '%', label: 'Intermediate, 2021' },
    ],
    chart: 'grades',
    chartCaption: 'Matriculation 2019 · Intermediate 2021 · B.Tech 2026.',
    tech: ['Electrical Engineering', 'ZHCET, AMU'],
    tags: ['electrical', 'amu'],
    related: ['battery', 'gate', 'events'],
    pos: [2.4, -5.4, 5.8],
  },
  {
    id: 'gate',
    region: 'learning',
    title: 'GATE 2026, Electrical Engineering',
    label: 'GATE 2026',
    org: 'Organised by IIT Guwahati',
    dates: 'February 2026',
    year: '2026',
    summary: 'Qualified GATE 2026 in Electrical Engineering with an All India Rank of 8,899.',
    question: 'How do I measure up against every Electrical Engineering graduate in the country?',
    did: [
      'Sat the GATE 2026 Electrical Engineering paper on 14 February 2026.',
    ],
    outcome: [
      'Qualified, with an All India Rank of 8,899 among 65,801 candidates: within the top 14%.',
    ],
    metrics: [
      { value: 8899, label: 'All India Rank' },
      { value: 65801, label: 'candidates appeared' },
      { value: 13.5, decimals: 1, prefix: 'top ', suffix: '%', label: 'of candidates' },
    ],
    chart: 'gate-rank',
    chartCaption: 'Every candidate who sat the EE paper, ranked; the marker is AIR 8,899.',
    tech: ['Electrical Engineering'],
    tags: ['electrical', 'amu'],
    related: ['amu'],
    pos: [7, -7.2, 3],
  },

  // ───────────────────────── Drive ─────────────────────────
  {
    id: 'chess',
    region: 'drive',
    title: 'Chess',
    label: 'Chess',
    dates: 'Ongoing',
    year: '—',
    summary: 'I play regularly, and like the problem-solving more than the competition.',
    question: 'What do I do when I am not working?',
    did: ['I play chess regularly.'],
    outcome: ['I like the problem-solving aspect more than the competition.'],
    metrics: [],
    chart: 'chess',
    chartCaption: 'A knight finding its way across the board.',
    tech: ['Problem solving'],
    tags: ['problem-solving'],
    related: ['events'],
    pos: [-2.4, 7.6, 5],
  },
  {
    id: 'events',
    region: 'drive',
    title: 'Event coordination at AMU',
    label: 'Event coordination',
    org: 'Aligarh Muslim University',
    dates: 'At AMU',
    year: '—',
    summary: 'Organised technical events at AMU: mostly logistics and keeping things on schedule.',
    question: 'Who makes sure the event actually happens on time?',
    did: ['Organised technical events at AMU.'],
    outcome: ['Mostly logistics and keeping things on schedule.'],
    metrics: [],
    chart: 'events',
    chartCaption: 'From the plan to the day itself.',
    tech: ['Coordination', 'Logistics', 'Scheduling'],
    tags: ['amu', 'coordination'],
    related: ['amu'],
    pos: [2.6, 6.2, 7.6],
  },
];

export const byId = new Map(memories.map((m) => [m.id, m]));

export interface Link {
  a: number;
  b: number;
  weight: number;
}

/** Synapses between memories: shared tags, plus a strong bond for explicit relations. */
export function memoryLinks(): Link[] {
  const links: Link[] = [];
  for (let i = 0; i < memories.length; i++) {
    for (let j = i + 1; j < memories.length; j++) {
      const a = memories[i];
      const b = memories[j];
      const shared = a.tags.filter((t) => b.tags.includes(t)).length;
      const explicit = (a.related?.includes(b.id) || b.related?.includes(a.id)) ? 2 : 0;
      const weight = shared + explicit;
      if (weight >= 2) links.push({ a: i, b: j, weight });
    }
  }
  return links;
}
