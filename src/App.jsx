import { useEffect } from 'react';
import Display from './pages/Display.jsx';
import Control from './pages/Control.jsx';

function currentPath() {
  const path = window.location.pathname.replace(/\/+$/, '');
  return path || '/';
}

export default function App() {
  const isControl = currentPath() === '/control';

  useEffect(() => {
    document.title = isControl ? 'Control panel · DisplayHub' : 'DisplayHub — Quran smart display';
  }, [isControl]);

  return isControl ? <Control /> : <Display />;
}
