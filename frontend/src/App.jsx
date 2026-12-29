import { useEffect, useState } from "react";
import {
  Activity, Archive, BarChart3, Bell, BookOpen, BrainCircuit,
  ChevronDown, CircleHelp, Clock3, Download, FileText, FolderOpen,
  Globe2, LayoutDashboard, Menu, Plus, Search, Settings, ShieldCheck,
  Sparkles, Upload, Zap, CheckCircle2, LoaderCircle, Eye
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  Tooltip, CartesianGrid, LineChart, Line, PieChart, Pie, Cell,
  Legend, RadialBarChart, RadialBar
} from "recharts";
import {
  checkBackendHealth, createResearch, getResearchList, getResearch,
  getActivity, getAnalytics, getDocuments, uploadDocument,
  getSettings, saveSettings, downloadReport
} from "./services/api";
import "./App.css";

const NAV = [
  ["Overview", LayoutDashboard],
  ["New Research", Plus],
  ["Research Workspace", FolderOpen],
  ["Agent Activity", Activity],
  ["Research History", Clock3],
  ["Saved Reports", FileText],
  ["Knowledge Library", BookOpen],
  ["Analytics", BarChart3],
  ["Settings", Settings],
];

const AGENTS = [
  ["Planner Agent", "Plans research tasks", BrainCircuit, "purple"],
  ["Research Agent", "Collects web evidence", Globe2, "blue"],
  ["Verification Agent", "Verifies sources", ShieldCheck, "green"],
  ["Analysis Agent", "Synthesizes findings", Activity, "orange"],
  ["Report Writer", "Generates reports", FileText, "pink"],
  ["Quality Control", "Checks accuracy", CheckCircle2, "cyan"],
];

function App() {
  const [activeNav, setActiveNav] = useState("Overview");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [backendStatus, setBackendStatus] = useState("checking");
  const [sessions, setSessions] = useState([]);
  const [activity, setActivity] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [notice, setNotice] = useState("");

  async function refreshAll() {
    const [history, events, stats, docs] = await Promise.allSettled([
      getResearchList(), getActivity(), getAnalytics(), getDocuments()
    ]);
    if (history.status === "fulfilled") setSessions(history.value.data.items || []);
    if (events.status === "fulfilled") setActivity(events.value.data.items || []);
    if (stats.status === "fulfilled") setAnalytics(stats.value.data);
    if (docs.status === "fulfilled") setDocuments(docs.value.data.items || []);
  }

  useEffect(() => {
    let mounted = true;
    checkBackendHealth().then(() => mounted && setBackendStatus("online")).catch(() => mounted && setBackendStatus("offline"));
    const initial = setTimeout(() => {
      if (mounted) refreshAll().catch(() => {});
    }, 0);
    const timer = setInterval(refreshAll, 5000);
    return () => { mounted = false; clearTimeout(initial); clearInterval(timer); };
  }, []);

  function openResearch(session) {
    setSelectedSession(session);
    setActiveNav("Research Workspace");
  }

  async function viewReport(session) {
    if (!session) return;
    try {
      const response = await getResearch(session.id);
      setSelectedSession(response.data.session);
      setActiveNav("Saved Reports");
    } catch {
      setNotice("Unable to open the report.");
    }
  }

  async function handleDownload(session) {
    const response = await downloadReport(session.id);
    const url = URL.createObjectURL(response.data);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `nexus-report-${session.id}.pdf`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const pageProps = {
    sessions, activity, analytics, documents, selectedSession,
    refreshAll, openResearch, viewReport, handleDownload,
    setActiveNav, notice, setNotice
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "" : "sidebar-hidden"}`}>
        <div className="brand">
          <div className="brand-mark"><BrainCircuit size={22}/></div>
          <div><h2>NEXUS AI</h2><span>RESEARCH INTELLIGENCE</span></div>
        </div>
        <button className="workspace-switcher" onClick={() => setActiveNav("Overview")}>
          <div className="workspace-avatar">N</div>
          <div><strong>Nexus Workspace</strong><span>Pro plan</span></div>
          <ChevronDown size={14}/>
        </button>
        <p className="nav-label">WORKSPACE</p>
        <nav className="navigation">
          {NAV.map(([label, Icon]) => (
            <button key={label} className={`nav-item ${activeNav === label ? "active" : ""}`} onClick={() => setActiveNav(label)}>
              <Icon size={18}/><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button className="nav-item" onClick={() => setActiveNav("Settings")}><CircleHelp size={18}/><span>Help & Support</span></button>
          <div className="sidebar-profile"><div className="profile-avatar">AR</div><div><strong>Alex Researcher</strong><span>AI operator</span></div></div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button" aria-label="Toggle sidebar" onClick={() => setSidebarOpen(!sidebarOpen)}><Menu size={20}/></button>
            <div className="breadcrumb">Workspace <span>/</span> <strong>{activeNav}</strong></div>
          </div>
          <div className="topbar-right">
            <div className="connection-status"><span className={`status-dot ${backendStatus}`}/>{backendStatus === "online" ? "System operational" : "Backend offline"}</div>
            <button className="icon-button" aria-label="Notifications" onClick={() => setActiveNav("Agent Activity")}><Bell size={18}/></button>
            <button className="top-avatar" onClick={() => setActiveNav("Settings")} aria-label="Open settings">AR</button>
          </div>
        </header>

        <div className="dashboard">
          {activeNav === "Overview" && <Overview {...pageProps}/>}
          {activeNav === "New Research" && <NewResearch {...pageProps}/>}
          {activeNav === "Research Workspace" && <Workspace {...pageProps}/>}
          {activeNav === "Agent Activity" && <AgentActivity {...pageProps}/>}
          {activeNav === "Research History" && <History {...pageProps}/>}
          {activeNav === "Saved Reports" && <Reports {...pageProps}/>}
          {activeNav === "Knowledge Library" && <Knowledge {...pageProps}/>}
          {activeNav === "Analytics" && <Analytics {...pageProps}/>}
          {activeNav === "Settings" && <SettingsPage {...pageProps}/>}
        </div>
      </main>
    </div>
  );
}

function PageTitle({ eyebrow, title, description, action }) {
  return <div className="page-title"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>;
}

function StatCard({ title, value, detail, icon: Icon, tone }) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={20}/></div><div className="stat-content"><span>{title}</span><h2>{value}</h2><p>{detail}</p></div></div>;
}

function Overview({ sessions, analytics, setActiveNav, openResearch }) {
  const totals = analytics?.totals || {};
  const chartData = (analytics?.recent || []).slice().reverse().map((item) => ({ name: item.topic.slice(0, 12), sources: item.sources_count, verified: item.verified_count }));
  const completeCount = sessions.filter((session) => session.status === "complete").length;
  const runningCount = sessions.filter((session) => session.status === "running" || session.status === "queued").length;
  return <>
    <div className="command-hero">
      <div className="hero-copy">
        <span className="hero-eyebrow"><Sparkles size={13}/>NEXUS INTELLIGENCE</span>
        <h1>One question.<br/><span>Infinite intelligence.</span></h1>
        <p>Orchestrate autonomous agents, verify global evidence, and turn complex questions into professional reports.</p>
        <div className="hero-actions">
          <button className="primary-button" onClick={() => setActiveNav("New Research")}><Plus size={17}/>Start New Research</button>
          <button className="hero-secondary" onClick={() => setActiveNav("Research History")}><Clock3 size={16}/>View history</button>
        </div>
      </div>
      <div className="ai-core" aria-label="Nexus AI intelligence core">
        <div className="core-grid"/>
        <div className="core-ring ring-one"/>
        <div className="core-ring ring-two"/>
        <div className="core-ring ring-three"/>
        <div className="core-orb"><BrainCircuit size={46}/><strong>AI</strong></div>
        <div className="core-float float-one"><span/>12 agents ready</div>
        <div className="core-float float-two"><ShieldCheck size={13}/><span>Verified</span></div>
      </div>
    </div>
    <section className="stats-grid">
      <StatCard title="Research Sessions" value={totals.sessions ?? 0} detail={`${completeCount} completed · ${runningCount} active`} icon={Activity} tone="purple"/>
      <StatCard title="Sources Collected" value={totals.sources ?? 0} detail="Across all investigations" icon={Globe2} tone="blue"/>
      <StatCard title="Verified Evidence" value={totals.verified ?? 0} detail="Evidence summaries" icon={ShieldCheck} tone="green"/>
      <StatCard title="Saved Reports" value={completeCount} detail="Ready to export" icon={FileText} tone="pink"/>
    </section>
    <section className="content-grid">
      <div className="panel chart-panel">
        <div className="panel-header"><div><h2>Research intelligence</h2><p>Sources and verification trends</p></div><span className="live-badge"><span/>Live</span></div>
        <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData}>
            <defs><linearGradient id="sourceFill" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#9d78ff" stopOpacity={0.45}/><stop offset="95%" stopColor="#9d78ff" stopOpacity={0}/></linearGradient></defs>
            <CartesianGrid stroke="#292942" strokeDasharray="4 4"/><XAxis dataKey="name" stroke="#77778e" fontSize={10}/><YAxis stroke="#77778e" fontSize={10}/>
            <Tooltip contentStyle={{background:"#171827",border:"1px solid #39374e",borderRadius:"8px"}}/>
            <Area type="monotone" dataKey="sources" stroke="#a98aff" fill="url(#sourceFill)" strokeWidth={2}/>
            <Area type="monotone" dataKey="verified" stroke="#4cc7e8" fill="transparent" strokeWidth={2}/>
          </AreaChart>
        </ResponsiveContainer></div>
      </div>
      <div className="panel">
        <div className="panel-header"><div><h2>Recent research</h2><p>Latest autonomous sessions</p></div></div>
        <div className="compact-list">{sessions.slice(0,5).map(session => <button className="compact-row" key={session.id} onClick={() => openResearch(session)}><div className={`mini-status ${session.status}`}/><div><strong>{session.topic}</strong><span>{new Date(session.created_at).toLocaleDateString()}</span></div><ChevronDown size={14}/></button>)}
        {!sessions.length && <div className="empty-state"><BrainCircuit/><p>No research sessions yet</p></div>}</div>
      </div>
    </section>
  </>;
}

function NewResearch({ refreshAll, openResearch, setNotice, notice }) {
  const [topic, setTopic] = useState("");
  const [running, setRunning] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (!topic.trim()) { setNotice("Please enter a research topic."); return; }
    setRunning(true); setNotice("");
    try {
      const response = await createResearch(topic.trim());
      await refreshAll();
      openResearch({ id: response.data.id, topic: topic.trim(), status: "queued" });
    } catch (error) {
      setNotice(error?.response?.data?.detail || "Research could not be started.");
    } finally { setRunning(false); }
  }
  return <>
    <PageTitle eyebrow="AUTONOMOUS RESEARCH" title="Start new research" description="Configure a multi-agent investigation and collect verified evidence."/>
    <form className="research-card" onSubmit={submit}>
      <div className="research-heading"><div className="heading-icon"><Sparkles size={20}/></div><div><h2>Research objective</h2><p>Be specific for stronger evidence and clearer conclusions.</p></div></div>
      <div className="research-input"><Search size={20}/><input value={topic} onChange={e => {setTopic(e.target.value);setNotice("");}} placeholder="What would you like Nexus AI to investigate?"/></div>
      <div className="research-options"><button type="button" className="option-chip active"><Globe2 size={15}/>Live web sources</button><button type="button" className="option-chip"><ShieldCheck size={15}/>Source verification</button><button type="button" className="option-chip"><FileText size={15}/>PDF report</button></div>
      <div className="research-actions"><div className="research-hint"><Zap size={15}/>6-agent workflow</div><button className="primary-button" disabled={running}>{running ? <LoaderCircle className="spin" size={17}/> : <Sparkles size={17}/>} {running ? "Starting..." : "Launch research"}</button></div>
      {notice && <div className="notice">{notice}</div>}
    </form>
  </>;
}

function Workspace({ selectedSession, handleDownload }) {
  const [detail, setDetail] = useState(null);
  useEffect(() => {
    if (!selectedSession) return;
    let alive = true;
    async function load() {
      try { const response = await getResearch(selectedSession.id); if (alive) setDetail(response.data); } catch { /* retry on next poll */ }
    }
    load();
    const timer = setInterval(load, 3000);
    return () => { alive=false; clearInterval(timer); };
  }, [selectedSession]);
  if (!selectedSession) return <><PageTitle eyebrow="WORKSPACE" title="Research Workspace" description="Select a research session from history or launch a new investigation."/><div className="empty-panel"><FolderOpen/><h2>No active research</h2><p>Your live multi-agent session will appear here.</p></div></>;
  const session = detail?.session || selectedSession;
  const events = detail?.events || [];
  return <>
    <PageTitle eyebrow="ACTIVE WORKFLOW" title={session.topic} description={`Session #${session.id} · ${session.status}`} action={session.status==="complete" && <button className="secondary-button" onClick={() => handleDownload(session)}><Download size={16}/>PDF report</button>}/>
    <section className="workspace-grid"><div className="panel workflow-panel"><div className="panel-header"><div><h2>Agent workflow</h2><p>Real-time execution pipeline</p></div><span className={`workflow-status ${session.status}`}>{session.status}</span></div><div className="workflow-list">{AGENTS.map(([name, desc, Icon, tone]) => { const event=events.find(e=>e.agent_name===name); const done=event?.status==="complete"; const running=event?.status==="running"; return <div className="workflow-row" key={name}><div className={`agent-icon ${tone}`}><Icon size={19}/></div><div><strong>{name}</strong><span>{event?.detail || desc}</span></div><div className={`agent-state ${done?"done":running?"running":"waiting"}`}>{done?<CheckCircle2 size={14}/>:running?<LoaderCircle className="spin" size={14}/>:<span className="waiting-dot"/>}{done?"Complete":running?"Running":"Waiting"}</div></div>;})}</div></div>
    <div className="panel findings-panel"><div className="panel-header"><div><h2>Execution summary</h2><p>Live session details</p></div></div><div className="metric-row"><span>Sources collected</span><strong>{session.sources_count ?? 0}</strong></div><div className="metric-row"><span>Verified evidence</span><strong>{session.verified_count ?? 0}</strong></div><div className="summary-box">{session.summary || "The workflow is preparing the research objective."}</div></div></section>
  </>;
}

function AgentActivity({ activity, refreshAll }) {
  return <><PageTitle eyebrow="SYSTEM MONITOR" title="Agent Activity" description="Live events from the autonomous research pipeline." action={<button className="secondary-button" onClick={refreshAll}><Activity size={16}/>Refresh</button>}/><div className="panel"><div className="activity-list">{activity.map(event => <div className="activity-row" key={event.id}><div className={`activity-icon ${event.status}`}><BrainCircuit size={18}/></div><div><strong>{event.agent_name}</strong><p>{event.detail || "Agent event"}</p></div><span className={`event-status ${event.status}`}>{event.status}</span><time>{new Date(event.created_at).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</time></div>)}{!activity.length && <div className="empty-state"><Activity/><p>No agent activity yet</p></div>}</div></div></>;
}

function History({ sessions, openResearch, setActiveNav }) {
  return <><PageTitle eyebrow="SESSION ARCHIVE" title="Research History" description={`${sessions.length} saved research sessions`} action={<button className="primary-button" onClick={() => setActiveNav("New Research")}><Plus size={16}/>New Research</button>}/><div className="history-grid">{sessions.map(session => <button className="history-card" key={session.id} onClick={() => openResearch(session)}><div className="history-card-top"><div className={`document-icon ${session.status}`}><FileText size={20}/></div><span className={`status-pill ${session.status}`}>{session.status}</span></div><h3>{session.topic}</h3><p>{session.summary || "This session is still being processed."}</p><div className="history-meta"><span>{session.sources_count} sources</span><span>{new Date(session.created_at).toLocaleDateString()}</span></div></button>)}</div>{!sessions.length && <div className="empty-panel"><Clock3/><h2>No research history</h2><p>Start a new investigation to create your first session.</p></div>}</>;
}

function Reports({ sessions, selectedSession, viewReport, handleDownload }) {
  const completed = sessions.filter(s => s.status === "complete");
  return <><PageTitle eyebrow="GENERATED OUTPUTS" title="Saved Reports" description="View and download completed research reports."/><div className="report-layout"><div className="panel report-list"><div className="panel-header"><div><h2>All reports</h2><p>{completed.length} completed</p></div></div>{completed.map(session => <button key={session.id} className={`report-row ${selectedSession?.id===session.id?"selected":""}`} onClick={() => viewReport(session)}><div className="document-icon complete"><FileText size={18}/></div><div><strong>{session.topic}</strong><span>{new Date(session.created_at).toLocaleDateString()} · PDF</span></div><Eye size={16}/></button>)}</div><div className="panel report-preview">{selectedSession?.report_markdown ? <><div className="preview-toolbar"><strong>{selectedSession.topic}</strong><button className="icon-button" onClick={() => handleDownload(selectedSession)}><Download size={17}/></button></div><article className="report-markdown">{selectedSession.report_markdown.split("\n").map((line,i)=>line.startsWith("# ")?<h1 key={i}>{line.slice(2)}</h1>:line.startsWith("## ")?<h2 key={i}>{line.slice(3)}</h2>:line?<p key={i}>{line.replace(/\*\*/g,"")}</p>:<br key={i}/>)}</article></>:<div className="empty-state"><FileText/><p>Select a completed report to preview it.</p></div>}</div></div></>;
}

function Knowledge({ documents, refreshAll }) {
  const [query,setQuery]=useState("");
  const [uploading,setUploading]=useState(false);
  const [results,setResults]=useState(null);
  async function search(e){
    e.preventDefault();
    try {
      const response = await getDocuments(query);
      setResults(response.data.items || []);
    } catch { /* keep previous results on search error */ }
  }
  async function upload(e){const file=e.target.files?.[0];if(!file)return;setUploading(true);try{await uploadDocument(file);await refreshAll();}finally{setUploading(false);e.target.value="";}}
  const visibleDocuments = results === null ? documents : results;
  return <><PageTitle eyebrow="DOCUMENT INTELLIGENCE" title="Knowledge Library" description="Upload, index and search your research documents." action={<label className="primary-button file-button"><Upload size={16}/>{uploading?"Uploading...":"Upload document"}<input type="file" onChange={upload} accept=".txt,.md,.pdf,.doc,.docx,.csv"/></label>}/><form className="library-search" onSubmit={search}><Search size={18}/><input value={query} onChange={e=>{setQuery(e.target.value); if(!e.target.value) setResults(null);}} placeholder="Search document names and content..."/></form><div className="document-grid">{visibleDocuments.map(doc=><div className="document-card" key={doc.id}><div className="document-icon"><FileText size={22}/></div><h3>{doc.name}</h3><p>{(doc.size_bytes/1024).toFixed(1)} KB</p><div className="document-meta"><span>Indexed</span><span>{new Date(doc.created_at).toLocaleDateString()}</span></div></div>)}</div>{!visibleDocuments.length&&<div className="empty-panel"><Archive/><h2>{query?"No documents found":"Your library is empty"}</h2><p>{query?"Try a different search term.":"Upload documents to make them searchable."}</p></div>}</>;
}

function Analytics({ analytics, refreshAll }) {
  const recent = (analytics?.recent || []).slice().reverse();
  const statusData = (analytics?.statuses || []).map((row) => ({
    name: row.status,
    value: row.count,
  }));
  const trendData = recent.map((row, index) => ({
    name: row.topic?.slice(0, 16) || `Session ${index + 1}`,
    sources: row.sources_count || 0,
    verified: row.verified_count || 0,
  }));
  const sourceTotal = analytics?.totals?.sources || 0;
  const verifiedTotal = analytics?.totals?.verified || 0;
  const verificationRate = sourceTotal
    ? Math.round((verifiedTotal / sourceTotal) * 100)
    : 0;
  const qualityData = [{ name: "Verification", value: verificationRate }];
  const statusColors = { complete: "#61D6A9", failed: "#F16C78", running: "#72A9F4", queued: "#C49B62" };

  return <>
    <PageTitle eyebrow="PERFORMANCE" title="Analytics" description="Measure research output and evidence quality." action={<button className="secondary-button" onClick={refreshAll}><Activity size={16}/>Refresh data</button>}/>
    <section className="stats-grid">
      <StatCard title="Total sessions" value={analytics?.totals?.sessions||0} detail="Lifetime research" icon={Activity} tone="purple"/>
      <StatCard title="Sources" value={sourceTotal} detail="Collected candidates" icon={Globe2} tone="blue"/>
      <StatCard title="Verified" value={verifiedTotal} detail={`${verificationRate}% verification rate`} icon={ShieldCheck} tone="green"/>
      <StatCard title="Documents" value={analytics?.documents||0} detail="Knowledge assets" icon={BookOpen} tone="pink"/>
    </section>

    <div className="analytics-grid">
      <div className="panel chart-panel analytics-wide">
        <div className="panel-header"><div><h2>Evidence trend</h2><p>Sources collected and verified across recent sessions</p></div><span className="live-badge"><span/>Live</span></div>
        <div className="analytics-chart"><ResponsiveContainer width="100%" height="100%">
          <LineChart data={trendData}>
            <defs>
              <linearGradient id="analyticsLine" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#9B78FF"/><stop offset="100%" stopColor="#67B7F4"/></linearGradient>
            </defs>
            <CartesianGrid stroke="#292942" strokeDasharray="4 4"/>
            <XAxis dataKey="name" stroke="#77778e" fontSize={9}/>
            <YAxis stroke="#77778e" fontSize={10} allowDecimals={false}/>
            <Tooltip contentStyle={{background:"#171827",border:"1px solid #39374e",borderRadius:"8px"}}/>
            <Legend wrapperStyle={{fontSize:"9px",paddingTop:"8px"}}/>
            <Line type="monotone" dataKey="sources" name="Sources" stroke="url(#analyticsLine)" strokeWidth={3} dot={{r:4,fill:"#A78AFF",stroke:"#201A36",strokeWidth:2}}/>
            <Line type="monotone" dataKey="verified" name="Verified" stroke="#61D6A9" strokeWidth={2} dot={{r:3,fill:"#61D6A9"}}/>
          </LineChart>
        </ResponsiveContainer></div>
      </div>

      <div className="panel chart-panel">
        <div className="panel-header"><div><h2>Source performance</h2><p>Recent session evidence</p></div></div>
        <div className="analytics-chart"><ResponsiveContainer width="100%" height="100%">
          <BarChart data={trendData}>
            <CartesianGrid stroke="#292942" strokeDasharray="4 4"/>
            <XAxis dataKey="name" stroke="#77778e" fontSize={8}/>
            <YAxis stroke="#77778e" fontSize={10} allowDecimals={false}/>
            <Tooltip contentStyle={{background:"#171827",border:"1px solid #39374e",borderRadius:"8px"}}/>
            <Legend wrapperStyle={{fontSize:"9px",paddingTop:"8px"}}/>
            <Bar dataKey="sources" name="Sources" fill="#8B70E8" radius={[5,5,0,0]} barSize={18}/>
            <Bar dataKey="verified" name="Verified" fill="#55BBD7" radius={[5,5,0,0]} barSize={18}/>
          </BarChart>
        </ResponsiveContainer></div>
      </div>

      <div className="panel chart-panel">
        <div className="panel-header"><div><h2>Session status</h2><p>Workflow distribution</p></div></div>
        <div className="analytics-donut"><ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={statusData} dataKey="value" nameKey="name" cx="50%" cy="46%" innerRadius={58} outerRadius={88} paddingAngle={4} stroke="none">
              {statusData.map((row) => <Cell key={row.name} fill={statusColors[row.name] || "#8B70E8"} />)}
            </Pie>
            <Tooltip contentStyle={{background:"#171827",border:"1px solid #39374e",borderRadius:"8px"}}/>
            <Legend wrapperStyle={{fontSize:"9px"}}/>
          </PieChart>
        </ResponsiveContainer></div>
      </div>

      <div className="panel chart-panel">
        <div className="panel-header"><div><h2>Evidence quality</h2><p>Verified source ratio</p></div></div>
        <div className="quality-layout">
          <div className="quality-chart"><ResponsiveContainer width="100%" height="100%">
            <RadialBarChart cx="50%" cy="50%" innerRadius="72%" outerRadius="100%" barSize={14} data={qualityData} startAngle={90} endAngle={-270}>
              <RadialBar dataKey="value" cornerRadius={8} fill="#67B7F4" background={{fill:"#292A40"}}/>
              <Tooltip contentStyle={{background:"#171827",border:"1px solid #39374e",borderRadius:"8px"}}/>
            </RadialBarChart>
          </ResponsiveContainer><strong>{verificationRate}%</strong></div>
          <div className="quality-metrics">
            <div><span>Sources</span><strong>{sourceTotal}</strong></div>
            <div><span>Verified</span><strong>{verifiedTotal}</strong></div>
            <div><span>Quality</span><strong>{verificationRate >= 75 ? "Strong" : verificationRate >= 40 ? "Moderate" : "Building"}</strong></div>
          </div>
        </div>
      </div>
    </div>
  </>;
}

function SettingsPage({ notice, setNotice }) {
  const [prefs,setPrefs]=useState({theme:"Dark",notifications:true,autoPdf:true,defaultSources:6});
  useEffect(()=>{getSettings().then(r=>{if(Object.keys(r.data.preferences).length)setPrefs(p=>({...p,...r.data.preferences}))}).catch(()=>{});},[]);
  async function submit(e){e.preventDefault();try{await saveSettings(prefs);setNotice("Preferences saved successfully.");}catch{setNotice("Could not save preferences.");}}
  return <><PageTitle eyebrow="PREFERENCES" title="Settings" description="Manage workspace behavior and research defaults."/><form className="settings-layout" onSubmit={submit}><div className="panel settings-panel"><h2>Workspace preferences</h2><label>Theme<select value={prefs.theme} onChange={e=>setPrefs({...prefs,theme:e.target.value})}><option>Dark</option><option>Midnight</option></select></label><label>Default source count<input type="number" min="1" max="20" value={prefs.defaultSources} onChange={e=>setPrefs({...prefs,defaultSources:Number(e.target.value)})}/></label><label className="toggle-row"><span><strong>Real-time notifications</strong><small>Show live agent status updates</small></span><input type="checkbox" checked={prefs.notifications} onChange={e=>setPrefs({...prefs,notifications:e.target.checked})}/></label><label className="toggle-row"><span><strong>Generate PDF automatically</strong><small>Create report when research completes</small></span><input type="checkbox" checked={prefs.autoPdf} onChange={e=>setPrefs({...prefs,autoPdf:e.target.checked})}/></label><button className="primary-button" type="submit"><CheckCircle2 size={16}/>Save preferences</button>{notice&&<div className="notice">{notice}</div>}</div></form></>;
}

export default App;
