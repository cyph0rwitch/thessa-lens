export type InvestigationDataMode = 'synthetic_demo' | 'imported_local';

export const syntheticDataDisclosure = {
  dataMode: 'synthetic_demo',
  notice:
    'Synthetic demo data only. THESSA Lens is not connected to a live network and has not discovered, scanned, contacted, or modified any real device.',
} as const;

export const importedLocalDisclosure = {
  dataMode: 'imported_local',
  notice:
    'Imported local data. THESSA Lens keeps this investigation in the current browser and does not upload, scan, contact, or modify any device.',
} as const;

export type DataDisclosure =
  | typeof syntheticDataDisclosure
  | typeof importedLocalDisclosure;

export function disclosureFor(mode: InvestigationDataMode): DataDisclosure {
  return mode === 'imported_local'
    ? importedLocalDisclosure
    : syntheticDataDisclosure;
}
