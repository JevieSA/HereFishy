import { useState, useRef } from 'react';
import { HashRouter, Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import { EnabledModules } from './registry';
import { useIsMobileApp } from './utils/device';
import * as Icons from 'lucide-react';

function SidebarNav() {
  const location = useLocation();

  return (
    <nav className="web-sidebar" aria-label="Primary Navigation">
      <h1 className="web-brand">HereFishy</h1>
      {EnabledModules.map((mod) => {
        const IconComponent = Icons[mod.icon] || Icons.Circle;
        const isActive = location.pathname === `/${mod.id}`;
        return (
          <Link
            key={mod.id}
            to={`/${mod.id}`}
            className="web-nav-item"
            style={{
              color: isActive ? '#00acc1' : '#90a4ae',
              fontWeight: isActive ? 700 : 500,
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

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to={`/${EnabledModules[0].id}`} replace />} />
      {EnabledModules.map((mod) => (
        <Route key={mod.id} path={`/${mod.id}`} element={<mod.component />} />
      ))}
      <Route path="*" element={<Navigate to={`/${EnabledModules[0].id}`} replace />} />
    </Routes>
  );
}

export default function App() {
  const isMobileApp = useIsMobileApp();
  const mainRef = useRef(null);
  const touchStartY = useRef(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const THRESHOLD = 70;

  const handleTouchStart = (e) => {
    if (!isMobileApp || refreshing) return;
    const el = mainRef.current;
    if (el && el.scrollTop <= 0) {
      touchStartY.current = e.touches[0].clientY;
    } else {
      touchStartY.current = null;
    }
  };

  const handleTouchMove = (e) => {
    if (touchStartY.current == null || refreshing) return;
    const el = mainRef.current;
    if (el && el.scrollTop > 0) {
      touchStartY.current = null;
      setPullDistance(0);
      return;
    }
    const delta = e.touches[0].clientY - touchStartY.current;
    if (delta > 0) {
      setPullDistance(Math.min(110, delta * 0.55));
    } else {
      setPullDistance(0);
    }
  };

  const handleTouchEnd = () => {
    if (touchStartY.current == null) return;
    touchStartY.current = null;
    if (pullDistance >= THRESHOLD) {
      setRefreshing(true);
      setPullDistance(44);
      window.location.reload();
    } else {
      setPullDistance(0);
    }
  };

  return (
    <HashRouter>
      {isMobileApp ? (
        <div className="app-shell">
          {(pullDistance > 0 || refreshing) && (
            <div
              style={{
                height: `${pullDistance}px`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#00acc1',
                fontSize: '12px',
                fontWeight: 600,
                background: '#0d2137',
                borderBottom: '1px solid rgba(0, 188, 212, 0.2)',
                overflow: 'hidden',
                transition: touchStartY.current == null ? 'height 0.2s ease' : 'none',
              }}
            >
              {refreshing
                ? '↻ Refreshing…'
                : pullDistance >= THRESHOLD
                ? '↻ Release to refresh'
                : '↓ Pull to refresh'}
            </div>
          )}
          <main
            ref={mainRef}
            className="app-main"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            <AppRoutes />
          </main>
          <BottomTabBar />
        </div>
      ) : (
        <div className="web-shell">
          <SidebarNav />
          <main className="web-main">
            <AppRoutes />
          </main>
        </div>
      )}
    </HashRouter>
  );
}
