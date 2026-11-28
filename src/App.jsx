import { HashRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { EnabledModules } from './registry';
import * as Icons from 'lucide-react';

function Navigation() {
  const location = useLocation();

  return (
    <nav
      style={{
        width: 220,
        background: '#0d2137',
        padding: 24,
        height: '100vh',
        borderRight: '1px solid rgba(0, 188, 212, 0.2)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <h1 style={{ fontSize: 22, marginBottom: 32, marginTop: 0, color: '#e0e0e0' }}>HereFishy</h1>
      {EnabledModules.map((mod) => {
        const IconComponent = Icons[mod.icon] || Icons.Circle;
        const isActive = location.pathname === `/${mod.id}`;
        return (
          <Link
            key={mod.id}
            to={`/${mod.id}`}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '12px 0',
              textDecoration: 'none',
              color: isActive ? '#00acc1' : '#90a4ae',
              fontWeight: isActive ? 700 : 500,
              fontSize: 15,
              borderBottom: '1px solid transparent',
            }}
          >
            <IconComponent size={20} />
            <span>{mod.title}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export default function App() {
  return (
    <HashRouter>
      <div style={{ display: 'flex', flexDirection: 'row', height: '100vh' }}>
        <Navigation />
        <main style={{ flex: 1, padding: 24, overflow: 'auto', background: '#0a1929' }}>
          <Routes>
            <Route
              path="/"
              element={
                <div style={{ color: '#90a4ae', fontSize: 16 }}>
                  Select a module from the sidebar to get started.
                </div>
              }
            />
            {EnabledModules.map((mod) => (
              <Route key={mod.id} path={`/${mod.id}`} element={<mod.component />} />
            ))}
          </Routes>
        </main>
      </div>
    </HashRouter>
  );
}
