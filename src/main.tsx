import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { applyDeviceCompatibilityClasses } from './utils/platform.ts';

applyDeviceCompatibilityClasses();

createRoot(document.getElementById('root')!).render(<App />);
