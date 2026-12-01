'use client';
import { useEffect, useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { Activity, ArrowUpRight, Bell, Compass, Map, MapPin, Plus, Route, X, Search, FileText, Menu, Moon, Sun, LogOut, User as UserIcon } from 'lucide-react';
import { briefing, categories, demoIncidents, distance, center, type Incident, type Point } from '../lib/hazards';
import { supabase, loadIncidents, submitIncident } from '../lib/supabase';
import type { User } from '@supabase/supabase-js';
import AuthPanel from './AuthPanel';
import IncidentList from './IncidentList';
import ReportForm from './ReportForm';
import RoutePlanner from './RoutePlanner';
import { CityConditions } from './CityConditions';
import { HazardInspector } from './HazardInspector';
import { clusterHotspots } from '../lib/clustering';
const HazardMap = dynamic(() => import('./HazardMap'), { ssr: false, loading: () => <div className="map-canvas loading">Loading city map…</div> });
const nav = [{ id: 'map', label: 'Live Map', short: 'Map', icon: Map }, { id: 'route', label: 'Route Planner', short: 'Planner', icon: Route }, { id: 'city', label: 'City Conditions', short: 'Conditions', icon: Activity }, { id: 'feed', label: 'Field Reports', short: 'Feed', icon: FileText }] as const;
type Page = typeof nav[number]['id'];
export default function CivicPulse() {
    const [page, setPage] = useState<Page>('map');
    const [items, setItems] = useState<Incident[]>([]);
    const [ready, setReady] = useState(false);
    const [filter, setFilter] = useState('All');
    const [area, setArea] = useState('All');
    const [selected, setSelected] = useState<string>();
    const [notice, setNotice] = useState('');
    const [nearby, setNearby] = useState(false);
    const [location, setLocation] = useState<Point>(center);
    const [user, setUser] = useState<User | null>(null);
    const [authOpen, setAuthOpen] = useState(false);
    const [authSignup, setAuthSignup] = useState(false);
    const [reportOpen, setReportOpen] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [theme, setTheme] = useState<'dark' | 'light'>('dark');
    const [query, setQuery] = useState('');
    const [severity, setSeverity] = useState('All');
    const [loaded, setLoaded] = useState(false);
    const [readError, setReadError] = useState('');
    useEffect(() => { try {
        const stored = localStorage.getItem('civicpulse-theme');
        if (stored === 'light' || stored === 'dark')
            setTheme(stored);
    }
    catch { } }, []);
    useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
    function toggleTheme() { const next = theme === 'dark' ? 'light' : 'dark'; setTheme(next); try {
        localStorage.setItem('civicpulse-theme', next);
    }
    catch { } }
    function openAuth(signup = false) { setAuthSignup(signup); setAuthOpen(true); setMenuOpen(false); }
    async function logout() { if (!supabase)
        return; const { error } = await supabase.auth.signOut(); if (error)
        setNotice(error.message); setMenuOpen(false); }
    const [busy, setBusy] = useState(false);
    const live = Boolean(supabase);
    useEffect(() => {
        if (!menuOpen && !reportOpen && !authOpen)
            return;
        const original = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const close = (event: KeyboardEvent) => { if (event.key !== 'Escape')
            return; if (authOpen)
            setAuthOpen(false);
        else if (reportOpen && !busy)
            setReportOpen(false);
        else
            setMenuOpen(false); };
        window.addEventListener('keydown', close);
        return () => { document.body.style.overflow = original; window.removeEventListener('keydown', close); };
    }, [menuOpen, reportOpen, authOpen, busy]);
    const refresh = useCallback(async () => {
        try {
            setItems(await loadIncidents());
            setReadError('');
        }
        catch (error) {
            setReadError('Database read failed: ' + (error as {
                message?: string;
            }).message);
        }
        finally {
            setLoaded(true);
        }
    }, []);
    useEffect(() => {
        if (!supabase) {
            try {
                const raw = localStorage.getItem('civicpulse-v2');
                setItems(raw ? JSON.parse(raw) : demoIncidents());
            }
            catch {
                setItems(demoIncidents());
            }
            setReady(true);
            setLoaded(true);
            return;
        }
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
        void refresh();
        const timer = setInterval(() => void refresh(), 20000);
        return () => { subscription.unsubscribe(); clearInterval(timer); };
    }, [refresh]);
    useEffect(() => { if (live)
        void refresh(); }, [user?.id, live, refresh]);
    useEffect(() => {
        if (ready && !live) {
            try {
                localStorage.setItem('civicpulse-v2', JSON.stringify(items));
            }
            catch {
                setNotice('Storage is full. Recent changes may not persist.');
            }
        }
    }, [items, ready, live]);
    const visible = items.filter(i => (filter === 'All' || i.category === filter) && (area === 'All' || i.area === area) && (severity === 'All' || i.severity === severity) && `${i.area} ${i.description} ${i.category}`.toLowerCase().includes(query.trim().toLowerCase()));
    const current = visible.find(i => i.id === selected) ?? visible[0];
    const zones = clusterHotspots(visible);
    const high = visible.filter(i => i.severity === 'High').length;
    function navigate(p: Page) { setPage(p); setSelected(undefined); setNotice(''); setNearby(false); }
    async function save(i: Incident, existing?: string) {
        if (busy)
            return;
        if (live && !user) {
            openAuth();
            setNotice('Sign in to submit a report.');
            return;
        }
        setBusy(true);
        try {
            let id = existing ?? i.id;
            if (live && user) {
                id = await submitIncident(i, user.id, existing);
                await refresh();
            }
            else {
                setItems(old => existing ? old.map(x => x.id === existing ? { ...x, reports: x.reports + 1, observedAt: i.observedAt } : x) : [i, ...old]);
            }
            setReportOpen(false);
            setPage('map');
            setFilter('All');
            setArea('All');
            setSeverity('All');
            setQuery('');
            setSelected(id);
            setNotice(existing ? 'Supporting report added.' : 'Report saved.');
        }
        catch (error) {
            setNotice('Report failed: ' + (error as {
                message?: string;
            }).message);
        }
        finally {
            setBusy(false);
        }
    }
    const [resolvable, setResolvable] = useState<string[]>([]);
    useEffect(() => {
        let active = true;
        setResolvable([]);
        if (supabase && user)
            void supabase.rpc('my_resolvable_hazards').then(({ data, error }) => {
                if (active && !error)
                    setResolvable(data ?? []);
            });
        return () => { active = false; };
    }, [user, items]);
    async function resolve(id: string) {
        if (!window.confirm('Mark this hazard resolved? It will disappear from active maps and route warnings.'))
            return;
        if (supabase) {
            const { error } = await supabase.rpc('resolve_hazard', { p_incident: id });
            if (error) {
                setNotice(error.message);
                setSelected(undefined);
                return;
            }
            await refresh();
        }
        else
            setItems(old => old.filter(i => i.id !== id));
        setSelected(undefined);
        setNotice('Incident marked resolved.');
    }
    async function confirm(id: string) {
        if (!supabase) {
            setItems(old => old.map(i => i.id === id && !i.confirmed ? { ...i, confirmed: true, confirmations: (i.confirmations ?? 0) + 1 } : i));
            return;
        }
        if (!user) {
            openAuth();
            return;
        }
        const { error } = await supabase.rpc('confirm_hazard', { p_incident: id });
        if (error) {
            setNotice(error.message);
            setSelected(undefined);
        }
        else
            await refresh();
    }
    function openReport() {
        if (live && !user) {
            openAuth();
            setNotice('Sign in to submit a report.');
            return;
        }
        setNotice('');
        setReportOpen(true);
        setMenuOpen(false);
    }
    function openAlerts() {
        setNearby(v => !v);
        if (!nearby && window.isSecureContext && navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(p => setLocation([p.coords.latitude, p.coords.longitude]), () => { });
        }
    }
    const inspector = current ? <HazardInspector incident={current} onConfirm={() => void confirm(current.id)} onResolve={(!live || resolvable.includes(current.id)) ? () => void resolve(current.id) : undefined} onPlan={() => navigate('route')} live={live}/> : <div className="panel inspector-empty">
      <MapPin size={28}/>
      <h3>No incident selected</h3>
      <p>
        {loaded ? 'No matching community reports. This does not establish that the area is safe.' : 'Loading community reports…'}
      </p>
    </div>;
    const navButtons = (mobile = false) => nav.map(({ id, label, short, icon: Icon }) => <button key={id} className={page === id ? 'nav-active' : ''} aria-current={page === id ? 'page' : undefined} onClick={() => { navigate(id); setMenuOpen(false); window.scrollTo(0, 0); }}>
      <Icon size={18}/>
      <span>
        {mobile ? short : label}
      </span>
    </button>);
    return <div className="shell">
        
      <header className="topbar">
            
        <button className="brand" onClick={() => navigate('map')} aria-label="CivicPulse home">
          <Activity size={23}/>
          <span>CivicPulse<span className="brand-dot">.</span></span>
        </button>
            
        <nav className="desktop-nav" aria-label="Primary navigation">
          {navButtons()}
        </nav>
            
        <div className="top-actions">
                
          {live && <div className="account-actions">
            {user ? <>
              <span className="account-name">
                <UserIcon size={15}/>
                {user.email?.split('@')[0] ?? 'Citizen'}
              </span>
              <button className="secondary" onClick={() => void logout()}>Log out</button>
            </> : <>
              <button className="secondary" onClick={() => openAuth()}>Log in</button>
              <button className="secondary" onClick={() => openAuth(true)}>Sign up</button>
            </>}
          </div>}
                
          <button className="primary" onClick={openReport}>
            <Plus size={17}/>
            <span>Report hazard</span>
          </button>
                
          <button className="icon-button" aria-label="Nearby alerts" onClick={openAlerts}>
            <Bell size={19}/>
          </button>
                
          <button className="icon-button" aria-label="Open navigation menu" onClick={() => setMenuOpen(true)}>
            <Menu size={21}/>
          </button>
            
        </div>
        
      </header>
        
      <main>
            
        <section className="hero">
                
          <div className="hero-copy">
                    
            <div className="eyebrow">
              <span>NAGPUR · MAHARASHTRA, INDIA</span>
              <span className="hero-sep"> / </span>
              {live ? 'COMMUNITY REPORTS' : 'SYNTHETIC DEMO'}
            </div>
                    
            <h1>
              {page === 'map' ? 'Know before you go.' : page === 'city' ? 'City conditions.' : page === 'route' ? 'Plan your journey.' : 'Field reports.'}
            </h1>
                    
            <p>
              {page === 'map' ? 'Community hazard intelligence and informed journeys across Nagpur.' : page === 'city' ? 'A data-grounded briefing of reported hazards in your city.' : page === 'route' ? 'Compare real road routes against active community reports.' : 'Explore citizen observations, supporting reports and confirmations.'}
            </p>
                
          </div>
                
          <div className="hero-right">
                    
            <button className="secondary theme-switch" onClick={toggleTheme}>
              {theme === 'dark' ? <Sun size={15}/> : <Moon size={15}/>} 
              {theme === 'dark' ? 'Light mode' : 'Dark mode'}
            </button>
                    
            <div className="stats">
                        
              <div className="stat">
                <span>Active hazards</span>
                <strong>
                  {loaded && !readError ? visible.length : '—'}
                </strong>
                <small className="red-text">{high} high severity</small>
              </div>
                        
              <div className="stat">
                <span>Hotspots</span>
                <strong className="amber-text">
                  {loaded && !readError ? zones.length : '—'}
                </strong>
                <small>Distinct clusters</small>
              </div>
                        
              <div className="stat">
                <span>Supporting reports</span>
                <strong className="green-text">
                  {loaded && !readError ? visible.reduce((sum, i) => sum + i.reports, 0) : '—'}
                </strong>
                <small>Community input</small>
              </div>
                    
            </div>
                
          </div>
            
        </section>
            
        {readError && <div className="notice error" role="alert">{readError} · Displayed data may be unavailable or outdated.</div>}
            
        {notice && <div className="notice" role="status">
          {notice}
          <button className="icon-button" aria-label="Dismiss message" onClick={() => setNotice('')}>
            <X size={15}/>
          </button>
        </div>}
            
        {nearby && <section className="panel alerts">
          <div className="panel-head">
            <div>
              <h2>Nearby alerts · 2 km</h2>
              <small>Uses your location if allowed; otherwise Nagpur city centre.</small>
            </div>
            <button className="icon-button" aria-label="Close alerts" onClick={() => setNearby(false)}>
              <X size={17}/>
            </button>
          </div>
          <IncidentList items={items.filter(i => distance(location, i.position) <= 2000)} onSelect={id => { setPage('map'); setFilter('All'); setArea('All'); setSeverity('All'); setQuery(''); setSelected(id); setNearby(false); }}/>
        </section>}
            
        {page !== 'route' && <div className="filterbar">
                
          <span className="section-index">
            {page === 'map' ? '01. GEOSPATIAL CANVAS' : page === 'city' ? '03. CITY INTELLIGENCE' : '04. COMMUNITY LEDGER'}
          </span>
                
          <div className="filter-scroll" role="group" aria-label="Hazard category">
            {['All', ...categories].map(c => <button key={c} className={filter === c ? 'filter-active' : ''} aria-pressed={filter === c} onClick={() => setFilter(c)}>
              {c}
            </button>)}
          </div>
                
          <div className="filter-secondary">
            <select aria-label="Severity" value={severity} onChange={e => setSeverity(e.target.value)}>
              {['All', 'High', 'Medium', 'Low'].map(s => <option key={s} value={s}>
                {s === 'All' ? 'All severities' : s}
              </option>)}
            </select>
            <select aria-label="Locality" value={area} onChange={e => setArea(e.target.value)}>
              <option value="All">All areas</option>
              {[...new Set(items.map(i => i.area))].sort().map(a => <option key={a}>
                {a}
              </option>)}
            </select>
            <div className="search-control">
              <Search size={16}/>
              <input aria-label="Search reports" placeholder="Search locality or hazard…" value={query} onChange={e => setQuery(e.target.value)}/>
            </div>
          </div>
            
        </div>}
            
        {page === 'map' && <>
          <div className="dashboard-grid map-page">
                
            <section className="panel map-panel">
              <div className="panel-head map-head">
                <div>
                  <div className="map-coordinate">NAGPUR METROSECTOR · 21.1458° N, 79.0882° E</div>
                  <small>{visible.length} visible incidents · {zones.length} hotspot{zones.length === 1 ? '' : 's'}</small>
                </div>
                <span className="map-key">
                  <span className="live-dot"/> 
                  {live ? 'Community' : 'Demo'}
                </span>
              </div>
              <HazardMap items={visible} onSelect={id => { setSelected(id); if (window.innerWidth <= 850)
            requestAnimationFrame(() => document.getElementById("incident-inspector")?.scrollIntoView({ behavior: "smooth", block: "start" })); }} selectedId={current?.id}/>
              <div className="map-footer">
                <span>Reported locations · not confirmed road closures</span>
                <div className="map-legend">
                  <span><i className="legend-dot high-dot"/>High</span>
                  <span><i className="legend-dot med-dot"/>Medium</span>
                  <span><i className="legend-dot low-dot"/>Low</span>
                </div>
              </div>
            </section>
                
            {inspector}
            
          </div>
          <div className="below-map">
            <section className="panel brief">
              <div className="eyebrow"><Compass size={15}/> CITY BRIEFING / REPORT INTELLIGENCE</div>
              <h2>Today's outlook</h2>
              <p>
                {!loaded ? 'Loading community reports…' : readError ? 'Latest city data is unavailable.' : briefing(visible)}
              </p>
              <button className="text-button" onClick={() => navigate('city')}>Explore city conditions <ArrowUpRight size={15}/></button>
            </section>
            <section className="panel feed">
              <div className="panel-head">
                <div>
                  <h2>Recent observations</h2>
                  <small>Citizen field reports</small>
                </div>
                <button className="text-button" onClick={() => navigate('feed')}>View feed <ArrowUpRight size={15}/></button>
              </div>
              <IncidentList items={visible.slice(0, 5)} onSelect={id => { setSelected(id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}/>
            </section>
          </div>
        </>}
            
        {page === 'city' && <CityConditions items={visible} zones={zones} loading={!loaded} readError={readError} onSelect={id => { setPage('map'); setSelected(id); }}/>}
            
        {page === 'feed' && <div className="dashboard-grid">
          <section className="panel feed">
            <div className="panel-head">
              <div>
                <h2>Community observations</h2>
                <small>{visible.length} active distinct incidents</small>
              </div>
            </div>
            <IncidentList items={visible} onSelect={setSelected}/>
          </section>
          {inspector}
        </div>}
            
        {page === 'route' && <>
          <div className="section-index route-index">02. HAZARD-AWARE ROUTE PLANNING</div>
          <RoutePlanner items={items}/>
        </>}
            
        <footer>
          <span>CivicPulse / Nagpur pilot · {live ? 'Community reports' : 'Synthetic demonstration'}</span>
          <span>Not an emergency service · no reports does not mean no risk.</span>
        </footer>
        
      </main>
        
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {navButtons(true)}
      </nav>
        
      {menuOpen && <div className="overlay drawer-overlay" onClick={() => setMenuOpen(false)}>
        <section className="panel drawer" role="dialog" aria-modal="true" aria-label="Navigation and account" onClick={e => e.stopPropagation()}>
          <div className="drawer-head">
            <div className="brand"><Activity size={22}/> CivicPulse<span className="brand-dot">.</span></div>
            <button className="icon-button" onClick={() => setMenuOpen(false)} aria-label="Close menu">
              <X size={21}/>
            </button>
          </div>
          <div className="drawer-account">
            <UserIcon size={24}/>
            <div>
              <strong>
                {user ? user.email : 'Guest citizen'}
              </strong>
              <p className="muted">
                {user ? 'Signed in with Supabase' : 'Explore public community reports'}
              </p>
            </div>
          </div>
          {live && (user ? <button className="secondary" onClick={() => void logout()}><LogOut size={16}/> Log out</button> : <div className="actions">
            <button className="secondary" onClick={() => openAuth()}>Log in</button>
            <button className="primary" onClick={() => openAuth(true)}>Sign up</button>
          </div>)}
          <div className="section-index">WORKSPACE</div>
          <nav className="drawer-nav">
            {navButtons()}
          </nav>
          <button className="secondary" onClick={() => { setMenuOpen(false); setNearby(false); if (window.isSecureContext && navigator.geolocation)
            navigator.geolocation.getCurrentPosition(p => setLocation([p.coords.latitude, p.coords.longitude]), () => { }); setNearby(true); }}> <Bell size={16}/> Nearby alerts</button>
          <button className="secondary" onClick={toggleTheme}>{theme === 'dark' ? <Sun size={16}/> : <Moon size={16}/>} Switch to {theme === 'dark' ? 'light' : 'dark'} mode</button>
          <button className="primary" onClick={openReport}><Plus size={16}/> Report hazard</button>
          <p className="muted">Community observations, not official emergency warnings.</p>
        </section>
      </div>}
        
      {reportOpen && <div className="overlay report-overlay" onClick={() => { if (!busy)
            setReportOpen(false); }}>
        <section className="panel report-dialog" role="dialog" aria-modal="true" aria-label="Report a hazard" onClick={e => e.stopPropagation()}>
          <div className="dialog-head">
            <div>
              <div className="eyebrow">CITIZEN FIELD REPORT</div>
              <h2>Tell us what happened.</h2>
            </div>
            <button className="icon-button" disabled={busy} aria-label="Close report" onClick={() => setReportOpen(false)}>
              <X size={22}/>
            </button>
          </div>
          {notice && <p className="notice" role="status">
            {notice}
          </p>}
          <ReportForm items={items} onSave={save} busy={busy}/>
        </section>
      </div>}
        
      {authOpen && <AuthPanel onClose={() => setAuthOpen(false)} initialSignup={authSignup}/>}
    
    </div>;
}
