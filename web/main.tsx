import { createRoot } from 'react-dom/client';
import '../src/index.css';
import { AdminApp } from './AdminApp';

createRoot(document.getElementById('root')!).render(<AdminApp />);
