import { HashRouter, Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import { EnabledModules } from './registry';
import * as Icons from 'lucide-react';

function BottomTabBar() {
  const location = useLocation();

  return (
    <nav className="bottom-nav" aria-label="Primary Navigation">
      {EnabledModules.map((mod) => {
        const IconComponent = Icons[mod.icon] || Icons.Circle;
        const isActive = location.pathname === `/${mod.id}`;
        return (
          <Link
            key={mod.id}
            to={`/${mod.id}`}
            className="bottom-nav-item"
            style={{
              color: isActive ? '#00acc1' : '#90a4ae',
              fontWeight: isActive ? 700 : 500,
            }}
          >
            <IconComponent size={22} />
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
      <div className="app-shell">
        <main className="app-main">
          <Routes>
            <Route path="/" element={<Navigate to={`/${EnabledModules[0].id}`} replace />} />
            {EnabledModules.map((mod) => (
              <Route key={mod.id} path={`/${mod.id}`} element={<mod.component />} />
            ))}
            <Route path="*" element={<Navigate to={`/${EnabledModules[0].id}`} replace />} />
          </Routes>
        </main>
        <BottomTabBar />
      </div>
    </HashRouter>
  );
}
