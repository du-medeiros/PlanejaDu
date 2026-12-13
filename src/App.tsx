import { useEffect } from 'react';
import { HashRouter, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { CalendarDays, CloudOff, LayoutDashboard, ListChecks, ListTodo, Search, Settings as Cog, CloudUpload } from 'lucide-react';
import { DataProvider, useData, useThemeEffect } from './lib/hooks';
import { ModalProvider, ToastProvider, useAndroidBack, useModals } from './lib/ui-state';
import Dashboard from './pages/Dashboard';
import Items from './pages/Items';
import Checklist from './pages/Checklist';
import Schedule from './pages/Schedule';
import Settings from './pages/Settings';
import { SearchOverlay } from './components/SearchOverlay';
import { ItemEditor } from './components/ItemEditor';
import { Logo } from './components/Logo';
import { onBackupState, startAutoBackup, type BackupState } from './lib/autobackup';
import { useState } from 'react';

const TABS = [
  { to: '/', label: 'Painel', icon: LayoutDashboard, title: 'Painel 2027' },
  { to: '/itens', label: 'Itens', icon: ListTodo, title: 'Itens' },
  { to: '/compras', label: 'Compras', icon: ListChecks, title: 'Compras' },
  { to: '/cronograma', label: 'Cronograma', icon: CalendarDays, title: 'Cronograma 2027' },
  { to: '/ajustes', label: 'Ajustes', icon: Cog, title: 'Ajustes' },
];

function SyncBadge() {
  const { settings } = useData();
  const [s, setS] = useState<BackupState>('idle');
  useEffect(() => onBackupState(setS), []);
  if (!settings.driveConnected) return null;
  if (s === 'running' || s === 'pending') return <CloudUpload size={18} className="animate-pulse opacity-80" aria-label="Sincronizando com o Drive" />;
  if (s === 'error' || settings.lastBackupError) return <CloudOff size={18} className="text-[#fbbf24]" aria-label="Falha no backup do Drive" />;
  return null;
}

function Shell() {
  const { settings } = useData();
  const dark = useThemeEffect(settings.theme);
  const loc = useLocation();
  const nav = useNavigate();
  const { open } = useModals();
  useAndroidBack(() => nav('/'), () => loc.pathname === '/');
  const tab = TABS.find((t) => t.to === loc.pathname) ?? TABS[0];

  useEffect(() => {
    startAutoBackup();
  }, []);
  useEffect(() => {
    document.getElementById('main')?.scrollTo(0, 0);
  }, [loc.pathname]);

  const search = () => open((close) => <SearchOverlay onClose={close} onOpenItem={(id) => open((c2) => <ItemEditor itemId={id} onClose={c2} />)} />);

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 bg-navy px-4 pb-3 text-white" style={{ paddingTop: 'calc(var(--sat) + 10px)' }}>
        <Logo size={34} />
        <h1 className="flex-1 truncate text-lg font-bold tracking-tight">{tab.title}</h1>
        <SyncBadge />
        <button aria-label="Busca global" onClick={search} className="grid size-11 place-items-center rounded-full active:bg-white/10"><Search size={22} /></button>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain" id="main">
        <Routes>
          <Route path="/" element={<Dashboard dark={dark} />} />
          <Route path="/itens" element={<Items />} />
          <Route path="/compras" element={<Checklist />} />
          <Route path="/cronograma" element={<Schedule />} />
          <Route path="/ajustes" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <nav aria-label="Navegação principal" className="grid grid-cols-5 border-t border-line bg-card" style={{ paddingBottom: 'var(--sab)' }}>
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end className={({ isActive }) => `flex min-h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${isActive ? 'text-accent' : 'text-muted'}`}>
            {({ isActive }) => (
              <>
                <span className={`grid h-7 w-14 place-items-center rounded-full transition ${isActive ? 'bg-accent-soft' : ''}`}><t.icon size={21} strokeWidth={isActive ? 2.4 : 2} /></span>
                {t.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <DataProvider fallback={<div className="grid h-full place-items-center bg-navy"><Logo size={72} /></div>}>
        <ToastProvider>
          <ModalProvider>
            <Shell />
          </ModalProvider>
        </ToastProvider>
      </DataProvider>
    </HashRouter>
  );
}
