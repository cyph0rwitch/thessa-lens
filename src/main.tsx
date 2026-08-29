import { createRoot } from 'react-dom/client';
import App from './App';
import { InvestigationProvider } from './state/investigation';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <InvestigationProvider>
    <App />
  </InvestigationProvider>,
);
