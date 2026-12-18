import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { M3eTheme } from '@m3e/react/theme';
import '@m3e/web/snackbar';
import '@m3e/icons';
import AdminPage from './pages/AdminPage';
import PublicPage from './pages/PublicPage';
import './styles/global.css';

export default function App() {
  return (
    <M3eTheme scheme="auto" contrast="standard" density="0" motion="expressive">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PublicPage />} />
          <Route path="/admin/*" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </M3eTheme>
  );
}
