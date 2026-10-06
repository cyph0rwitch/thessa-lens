export type ReviewState = 'needs_review' | 'reviewed';

export interface NetworkAsset {
  id: string;
  label: string;
  type: string;
  address: string;
  vendor: string;
  reviewState: ReviewState;
  evidenceIds: string[];
  unknownIds: string[];
  discrepancy?: string;
}

export interface EvidenceRecord {
  id: string;
  assetId: string;
  sourceType: string;
  observedAt: string;
  observation: string;
  provenance: string;
  collectionMethod: string;
}

export interface UnknownRecord {
  id: string;
  assetId: string;
  question: string;
  relatedEvidenceIds: string[];
  status: 'open' | 'resolved';
  createdAt: string;
}

export interface EvidenceConflict {
  id: string;
  assetId: string;
  evidenceIds: string[];
  summary: string;
}

export interface HypothesisRecord {
  id: string;
  assetId: string;
  statement: string;
  evidenceIds: string[];
  confidence: 'low' | 'medium' | 'high';
  unknownIds: string[];
  createdBy: 'agent' | 'human';
  createdAt: string;
}

export interface AnalysisSnapshot {
  hypotheses: HypothesisRecord[];
  unknowns: UnknownRecord[];
}

export interface SnapshotMetadata {
  id: string;
  label: string;
  collectedAt: string;
}

export interface InvestigationDataset {
  snapshot: SnapshotMetadata;
  assets: NetworkAsset[];
  evidence: EvidenceRecord[];
  evidenceConflicts: EvidenceConflict[];
}

export interface InvestigationStepRecord {
  id: string;
  assetId: string;
  objective: string;
  method: string;
  expectedEvidence: string;
  safety: 'read_only';
  status: 'draft';
  createdBy: 'agent';
  createdAt: string;
}

export const snapshot = {
  id: 'snapshot-2026-08-28-demo',
  label: 'Synthetic office network',
  collectedAt: '2026-08-28T14:24:00Z',
} as const;

export const assets: NetworkAsset[] = [
  {
    id: 'asset-01',
    label: 'gateway.lan',
    type: 'Gateway',
    address: '192.168.4.1',
    vendor: 'GL.iNet',
    reviewState: 'reviewed',
    evidenceIds: ['ev-01', 'ev-02'],
    unknownIds: [],
  },
  {
    id: 'asset-02',
    label: 'atlas-workstation',
    type: 'Workstation',
    address: '192.168.4.24',
    vendor: 'Framework',
    reviewState: 'reviewed',
    evidenceIds: ['ev-03', 'ev-04'],
    unknownIds: [],
  },
  {
    id: 'asset-03',
    label: 'archive-nas',
    type: 'Storage',
    address: '192.168.4.32',
    vendor: 'Synology',
    reviewState: 'reviewed',
    evidenceIds: ['ev-05', 'ev-06'],
    unknownIds: [],
  },
  {
    id: 'asset-04',
    label: 'studio-printer',
    type: 'Printer',
    address: '192.168.4.41',
    vendor: 'Brother Industries',
    reviewState: 'reviewed',
    evidenceIds: ['ev-07', 'ev-08'],
    unknownIds: [],
  },
  {
    id: 'asset-05',
    label: 'living-room-tv',
    type: 'Display',
    address: '192.168.4.52',
    vendor: 'Samsung Electronics',
    reviewState: 'reviewed',
    evidenceIds: ['ev-09', 'ev-10'],
    unknownIds: [],
  },
  {
    id: 'asset-06',
    label: 'matter-hub',
    type: 'IoT hub',
    address: '192.168.4.61',
    vendor: 'Nabu Casa',
    reviewState: 'reviewed',
    evidenceIds: ['ev-11', 'ev-12'],
    unknownIds: [],
  },
  {
    id: 'asset-07',
    label: 'office-printer',
    type: 'Unclassified device',
    address: '192.168.4.73',
    vendor: 'Google LLC',
    reviewState: 'needs_review',
    evidenceIds: ['ev-17', 'ev-18', 'ev-19'],
    unknownIds: ['un-20'],
    discrepancy:
      'The DHCP label conflicts with the vendor identity and advertised casting service.',
  },
  {
    id: 'asset-08',
    label: 'field-phone',
    type: 'Mobile device',
    address: '192.168.4.88',
    vendor: 'Apple',
    reviewState: 'reviewed',
    evidenceIds: ['ev-14', 'ev-15'],
    unknownIds: [],
  },
];

export const evidence: EvidenceRecord[] = [
  {
    id: 'ev-01',
    assetId: 'asset-01',
    sourceType: 'DHCP lease',
    observedAt: '2026-08-28T14:20:02Z',
    observation: 'The gateway holds the expected address 192.168.4.1.',
    provenance: 'Synthetic gateway lease table',
    collectionMethod: 'Imported snapshot',
  },
  {
    id: 'ev-02',
    assetId: 'asset-01',
    sourceType: 'Inventory record',
    observedAt: '2026-08-28T14:20:05Z',
    observation: 'The device vendor and gateway role match the saved inventory.',
    provenance: 'Synthetic asset inventory',
    collectionMethod: 'Snapshot correlation',
  },
  {
    id: 'ev-03',
    assetId: 'asset-02',
    sourceType: 'DHCP lease',
    observedAt: '2026-08-28T14:20:18Z',
    observation: 'The hostname atlas-workstation is active at 192.168.4.24.',
    provenance: 'Synthetic gateway lease table',
    collectionMethod: 'Imported snapshot',
  },
  {
    id: 'ev-04',
    assetId: 'asset-02',
    sourceType: 'Inventory record',
    observedAt: '2026-08-28T14:20:20Z',
    observation: 'The recorded owner and workstation category agree.',
    provenance: 'Synthetic asset inventory',
    collectionMethod: 'Snapshot correlation',
  },
  {
    id: 'ev-05',
    assetId: 'asset-03',
    sourceType: 'DHCP reservation',
    observedAt: '2026-08-28T14:20:31Z',
    observation: 'archive-nas uses its reserved address 192.168.4.32.',
    provenance: 'Synthetic gateway configuration export',
    collectionMethod: 'Imported snapshot',
  },
  {
    id: 'ev-06',
    assetId: 'asset-03',
    sourceType: 'Service advertisement',
    observedAt: '2026-08-28T14:20:34Z',
    observation: 'The device advertises a storage-management service.',
    provenance: 'Synthetic passive service record',
    collectionMethod: 'Passive observation',
  },
  {
    id: 'ev-07',
    assetId: 'asset-04',
    sourceType: 'DHCP lease',
    observedAt: '2026-08-28T14:20:42Z',
    observation: 'studio-printer is active at 192.168.4.41.',
    provenance: 'Synthetic gateway lease table',
    collectionMethod: 'Imported snapshot',
  },
  {
    id: 'ev-08',
    assetId: 'asset-04',
    sourceType: 'Service advertisement',
    observedAt: '2026-08-28T14:20:45Z',
    observation: 'The device advertises an IPP printing service.',
    provenance: 'Synthetic passive service record',
    collectionMethod: 'Passive observation',
  },
  {
    id: 'ev-09',
    assetId: 'asset-05',
    sourceType: 'DHCP lease',
    observedAt: '2026-08-28T14:20:54Z',
    observation: 'living-room-tv is active at 192.168.4.52.',
    provenance: 'Synthetic gateway lease table',
    collectionMethod: 'Imported snapshot',
  },
  {
    id: 'ev-10',
    assetId: 'asset-05',
    sourceType: 'Service advertisement',
    observedAt: '2026-08-28T14:20:58Z',
    observation: 'The display advertises a media-control service.',
    provenance: 'Synthetic passive service record',
    collectionMethod: 'Passive observation',
  },
  {
    id: 'ev-11',
    assetId: 'asset-06',
    sourceType: 'DHCP lease',
    observedAt: '2026-08-28T14:21:08Z',
    observation: 'matter-hub is active at 192.168.4.61.',
    provenance: 'Synthetic gateway lease table',
    collectionMethod: 'Imported snapshot',
  },
  {
    id: 'ev-12',
    assetId: 'asset-06',
    sourceType: 'Inventory record',
    observedAt: '2026-08-28T14:21:11Z',
    observation: 'The saved vendor and IoT hub category agree.',
    provenance: 'Synthetic asset inventory',
    collectionMethod: 'Snapshot correlation',
  },
  {
    id: 'ev-14',
    assetId: 'asset-08',
    sourceType: 'DHCP lease',
    observedAt: '2026-08-28T14:21:18Z',
    observation: 'field-phone is active at 192.168.4.88.',
    provenance: 'Synthetic gateway lease table',
    collectionMethod: 'Imported snapshot',
  },
  {
    id: 'ev-15',
    assetId: 'asset-08',
    sourceType: 'Inventory record',
    observedAt: '2026-08-28T14:21:22Z',
    observation: 'The saved vendor and mobile-device category agree.',
    provenance: 'Synthetic asset inventory',
    collectionMethod: 'Snapshot correlation',
  },
  {
    id: 'ev-17',
    assetId: 'asset-07',
    sourceType: 'DHCP lease',
    observedAt: '2026-08-28T14:21:31Z',
    observation: 'The DHCP hostname is “office-printer”.',
    provenance: 'Synthetic gateway lease table',
    collectionMethod: 'Imported snapshot',
  },
  {
    id: 'ev-18',
    assetId: 'asset-07',
    sourceType: 'Vendor identity',
    observedAt: '2026-08-28T14:21:35Z',
    observation: 'The MAC vendor identity maps to Google LLC.',
    provenance: 'Synthetic OUI mapping record',
    collectionMethod: 'Snapshot enrichment',
  },
  {
    id: 'ev-19',
    assetId: 'asset-07',
    sourceType: 'Service advertisement',
    observedAt: '2026-08-28T14:21:39Z',
    observation: 'The device advertises the _googlecast._tcp casting service.',
    provenance: 'Synthetic passive mDNS record',
    collectionMethod: 'Passive observation',
  },
];

export const unknowns: UnknownRecord[] = [
  {
    id: 'un-20',
    assetId: 'asset-07',
    question: 'Whether this device is authorized or recognized by its owner.',
    relatedEvidenceIds: ['ev-17', 'ev-18', 'ev-19'],
    status: 'open',
    createdAt: '2026-08-28T14:22:00Z',
  },
];

export const evidenceConflicts: EvidenceConflict[] = [
  {
    id: 'conflict-01',
    assetId: 'asset-07',
    evidenceIds: ['ev-17', 'ev-18', 'ev-19'],
    summary:
      'The printer-like hostname is inconsistent with the Google vendor identity and casting-service advertisement.',
  },
];

export const initialHypotheses: HypothesisRecord[] = [];

export const syntheticDataset: InvestigationDataset = {
  snapshot,
  assets,
  evidence,
  evidenceConflicts,
};
