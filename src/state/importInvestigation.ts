import {
  hydrateInvestigationState,
  isValidInvestigationState,
  type InvestigationState,
} from './investigationModel';

export const investigationImportFormat = 'thessa-investigation';
export const investigationImportVersion = 1;
export const maxImportBytes = 5 * 1024 * 1024;

export function parseInvestigationImport(text: string): InvestigationState {
  if (new TextEncoder().encode(text).byteLength > maxImportBytes) {
    throw new Error('Import file is too large; the maximum size is 5 MiB.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Import file is not valid JSON.');
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    Array.isArray(parsed) ||
    (parsed as Record<string, unknown>).format !== investigationImportFormat ||
    (parsed as Record<string, unknown>).version !== investigationImportVersion
  ) {
    throw new Error(
      'Unsupported THESSA import: expected format thessa-investigation version 1.',
    );
  }

  const state = (parsed as Record<string, unknown>).state;
  if (typeof state !== 'object' || state === null || Array.isArray(state)) {
    throw new Error('Import file is missing its investigation state.');
  }

  const candidate = {
    ...(state as Record<string, unknown>),
    version: 4,
    sourceMode: 'imported_local',
  };

  if (!isValidInvestigationState(candidate)) {
    throw new Error(
      'Import file failed validation: records or cross-references are invalid.',
    );
  }

  return hydrateInvestigationState(candidate);
}
