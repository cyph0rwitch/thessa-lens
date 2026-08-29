import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type Dispatch,
  type ReactNode,
} from 'react';
import { assets } from '../data/synthetic';
import {
  createInitialState,
  investigationReducer,
  type InvestigationAction,
  type InvestigationState,
} from './investigationModel';

const STORAGE_KEY = 'thessa-lens-investigation-v3';

function loadSavedState(): InvestigationState {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return createInitialState();

    const parsed = JSON.parse(saved) as Partial<InvestigationState>;
    const selectedAssetExists = assets.some(
      (asset) => asset.id === parsed.selectedAssetId,
    );

    if (
      parsed.version !== 3 ||
      !selectedAssetExists ||
      !Array.isArray(parsed.hypotheses) ||
      !Array.isArray(parsed.unknowns) ||
      !Array.isArray(parsed.steps) ||
      !Array.isArray(parsed.activity)
    ) {
      return createInitialState();
    }

    return parsed as InvestigationState;
  } catch {
    return createInitialState();
  }
}

interface InvestigationContextValue {
  state: InvestigationState;
  dispatch: Dispatch<InvestigationAction>;
}

const InvestigationContext = createContext<InvestigationContextValue | null>(
  null,
);

export function InvestigationProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(
    investigationReducer,
    undefined,
    loadSavedState,
  );

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const value = useMemo(() => ({ state, dispatch }), [state]);

  return (
    <InvestigationContext.Provider value={value}>
      {children}
    </InvestigationContext.Provider>
  );
}

export function useInvestigation() {
  const context = useContext(InvestigationContext);
  if (!context) {
    throw new Error('useInvestigation must be used inside InvestigationProvider');
  }
  return context;
}
