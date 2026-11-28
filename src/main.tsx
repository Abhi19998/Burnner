import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register Service Worker immediately for Android WebAPK / PWA installability and offline support
registerSW({
  immediate: true,
  onRegisterError() {
    // Ignore SW registration restrictions in sandboxed iframes
  },
});

createRoot(document.getElementById('root')!).render(<App />);
