// Category templates: what attributes and variant options each kind of product has. Shared by the demo seed and the
// production bootstrap.
import { NEW_TEMPLATES } from './catalog.js';

const BASE = [
  ['Badminton', 'Badminton racquet', [{ key: 'balance', label: 'Balance', options: ['Head heavy', 'Even', 'Head light'] }, { key: 'shaft', label: 'Shaft', options: ['Flexible', 'Medium', 'Stiff'] }, { key: 'maxTension', label: 'Max tension (lbs)' }], ['weight', 'grip']],
  ['Tennis', 'Tennis racquet', [{ key: 'headSize', label: 'Head size (sq in)' }, { key: 'pattern', label: 'String pattern' }, { key: 'weight', label: 'Unstrung weight (g)' }], ['grip']],
  ['Padel', 'Padel racquet', [{ key: 'shape', label: 'Shape', options: ['Round', 'Teardrop', 'Diamond'] }, { key: 'core', label: 'Core', options: ['Soft EVA', 'Hard EVA', 'Foam'] }], ['weight']],
  ['Pickleball', 'Pickleball paddle', [{ key: 'core', label: 'Core thickness' }, { key: 'usap', label: 'USAP approved', options: ['Yes', 'No'] }], ['shape']],
  ['Basketball', 'Basketball', [{ key: 'surface', label: 'Use', options: ['Indoor', 'Outdoor', 'Indoor/Outdoor'] }], ['size']],
  ['Multi', 'Balls & shuttles', [{ key: 'type', label: 'Type' }], ['pack']],
  ['Multi', 'String', [{ key: 'gauge', label: 'Gauge' }, { key: 'material', label: 'Material' }], ['gauge']],
  ['Multi', 'Court shoes', [{ key: 'court', label: 'Court type' }], ['size']]
];
export const ALL_TEMPLATES = [...BASE, ...NEW_TEMPLATES];
