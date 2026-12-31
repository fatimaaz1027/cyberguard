/* Shared DOM references, application state, routes, and sample replay dataset */
const $ = s => document.querySelector(s);
const app = $('#app');

let user = null;
let t = 20;
let play = false;
let speed = 1;
let attack = false;
let sel = 0;
let filter = 'All';
let verdict = {};
let stop = null;

// Sample replay alerts: [secondsOffset, flowId, sourceIp, label, confidence, severity]
const A = [
  [60, '4809', '172.16.0.1', 'DDoS', 91.4, 'High'],
  [66, '4817', '172.16.0.1', 'DDoS', 97.9, 'Critical'],
  [72, '4821', '172.16.0.1', 'DDoS', 99.2, 'Critical'],
  [30, '4702', '192.168.10.9', 'Benign', 98.1, 'None']
];

const inApp = ['dashboard', 'alerts', 'flow', 'models', 'data', 'reports', 'training', 'prefs'];
