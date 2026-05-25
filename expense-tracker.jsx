import { useState, useEffect, useCallback } from "react";

// ── Palette & helpers ─────────────────────────────────────────────────────────
const COLORS = {
  bg: "#0d0f14",
  surface: "#161a23",
  surfaceHigh: "#1e2433",
  border: "#252d3d",
  accent: "#4f8ef7",
  accentSoft: "#2a3f6f",
  green: "#34d399",
  red: "#f87171",
  yellow: "#fbbf24",
  muted: "#64748b",
  text: "#e2e8f0",
  textSoft: "#94a3b8",
};

const CATEGORIES = [
  "Food & Dining",
  "Transport",
  "Shopping",
  "Entertainment",
  "Health",
  "Bills & Utilities",
  "Travel",
  "Education",
  "Other",
];

const CAT_COLORS = [
  "#4f8ef7","#34d399","#fbbf24","#f87171","#a78bfa",
  "#fb923c","#22d3ee","#f472b6","#84cc16",
];

// Simple JWT-like token (base64 encoded payload, no real crypto — demo only)
function makeToken(username) {
  const payload = btoa(JSON.stringify({ username, exp: Date.now() + 3600000 }));
  return `demo.${payload}.sig`;
}
function parseToken(token) {
  try {
    const [, payload] = token.split(".");
    const data = JSON.parse(atob(payload));
    if (data.exp < Date.now()) return null;
    return data;
  } catch { return null; }
}

// In-memory "DB" per session
const DB = { users: {}, expenses: {} };

function dbRegister(username, password) {
  if (DB.users[username]) return { error: "Username already exists" };
  DB.users[username] = password;
  DB.expenses[username] = [];
  return { token: makeToken(username) };
}
function dbLogin(username, password) {
  if (!DB.users[username] || DB.users[username] !== password)
    return { error: "Invalid credentials" };
  return { token: makeToken(username) };
}
function dbGetExpenses(username) {
  return (DB.expenses[username] || []).slice().sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );
}
function dbAddExpense(username, { category, amount, comments }) {
  const expense = {
    id: crypto.randomUUID(),
    category, amount: parseFloat(amount), comments,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  DB.expenses[username].push(expense);
  return expense;
}
function dbEditExpense(username, id, updates) {
  const list = DB.expenses[username] || [];
  const idx = list.findIndex(e => e.id === id);
  if (idx === -1) return null;
  list[idx] = { ...list[idx], ...updates, updatedAt: new Date().toISOString() };
  return list[idx];
}
function dbDeleteExpense(username, id) {
  DB.expenses[username] = (DB.expenses[username] || []).filter(e => e.id !== id);
}

// ── Shared UI components ──────────────────────────────────────────────────────
const css = `
  @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Sans:ital,wght@0,300;0,400;0,500;1,400&display=swap');
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: ${COLORS.bg}; color: ${COLORS.text}; font-family: 'DM Sans', sans-serif; min-height: 100vh; }
  :root { color-scheme: dark; }
  input, select, textarea { outline: none; font-family: inherit; }
  button { cursor: pointer; font-family: inherit; }
  ::-webkit-scrollbar { width: 5px; height: 5px; }
  ::-webkit-scrollbar-track { background: ${COLORS.surface}; }
  ::-webkit-scrollbar-thumb { background: ${COLORS.border}; border-radius: 4px; }

  @keyframes fadeIn { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:translateY(0); } }
  @keyframes slideIn { from { opacity:0; transform:translateX(-12px); } to { opacity:1; transform:translateX(0); } }
  @keyframes pulse { 0%,100%{opacity:1;} 50%{opacity:.5;} }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes popIn { 0%{transform:scale(0.85);opacity:0;} 100%{transform:scale(1);opacity:1;} }
`;

function Spinner() {
  return (
    <span style={{
      display:"inline-block", width:16, height:16,
      border:`2px solid ${COLORS.border}`,
      borderTop:`2px solid ${COLORS.accent}`,
      borderRadius:"50%",
      animation:"spin 0.7s linear infinite",
    }}/>
  );
}

function Input({ label, ...props }) {
  return (
    <label style={{ display:"flex", flexDirection:"column", gap:6 }}>
      <span style={{ fontSize:12, fontWeight:500, color:COLORS.textSoft, letterSpacing:"0.05em", textTransform:"uppercase" }}>{label}</span>
      <input
        {...props}
        style={{
          background: COLORS.surfaceHigh, border:`1.5px solid ${COLORS.border}`,
          borderRadius:10, padding:"10px 14px", color:COLORS.text, fontSize:14,
          transition:"border-color 0.2s",
          ...(props.style||{}),
        }}
        onFocus={e => e.target.style.borderColor = COLORS.accent}
        onBlur={e => e.target.style.borderColor = COLORS.border}
      />
    </label>
  );
}

function Select({ label, children, ...props }) {
  return (
    <label style={{ display:"flex", flexDirection:"column", gap:6 }}>
      <span style={{ fontSize:12, fontWeight:500, color:COLORS.textSoft, letterSpacing:"0.05em", textTransform:"uppercase" }}>{label}</span>
      <select
        {...props}
        style={{
          background: COLORS.surfaceHigh, border:`1.5px solid ${COLORS.border}`,
          borderRadius:10, padding:"10px 14px", color:COLORS.text, fontSize:14,
          appearance:"none", cursor:"pointer",
          transition:"border-color 0.2s",
        }}
        onFocus={e => e.target.style.borderColor = COLORS.accent}
        onBlur={e => e.target.style.borderColor = COLORS.border}
      >
        {children}
      </select>
    </label>
  );
}

function Btn({ children, variant="primary", loading, ...props }) {
  const styles = {
    primary: { background:`linear-gradient(135deg,${COLORS.accent},#3b6fd4)`, color:"#fff", border:"none" },
    ghost: { background:"transparent", color:COLORS.textSoft, border:`1.5px solid ${COLORS.border}` },
    danger: { background:"transparent", color:COLORS.red, border:`1.5px solid ${COLORS.red}33` },
    success: { background:`${COLORS.green}22`, color:COLORS.green, border:`1.5px solid ${COLORS.green}44` },
  };
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      style={{
        padding:"9px 20px", borderRadius:10, fontSize:13, fontWeight:600,
        display:"inline-flex", alignItems:"center", gap:7,
        transition:"all 0.18s", letterSpacing:"0.02em",
        opacity: (props.disabled || loading) ? 0.6 : 1,
        ...styles[variant],
        ...(props.style||{}),
      }}
      onMouseEnter={e => { if (!props.disabled && !loading) e.currentTarget.style.filter="brightness(1.15)"; }}
      onMouseLeave={e => { e.currentTarget.style.filter=""; }}
    >
      {loading ? <Spinner/> : children}
    </button>
  );
}

function Modal({ open, onClose, title, children }) {
  if (!open) return null;
  return (
    <div onClick={onClose} style={{
      position:"fixed", inset:0, background:"rgba(0,0,0,0.65)", backdropFilter:"blur(4px)",
      display:"flex", alignItems:"center", justifyContent:"center", zIndex:100, padding:20,
    }}>
      <div onClick={e=>e.stopPropagation()} style={{
        background:COLORS.surface, border:`1.5px solid ${COLORS.border}`,
        borderRadius:18, padding:28, width:"100%", maxWidth:440,
        animation:"popIn 0.22s ease-out",
        boxShadow:"0 24px 64px rgba(0,0,0,0.5)",
      }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:22 }}>
          <h3 style={{ fontFamily:"Syne,sans-serif", fontWeight:700, fontSize:18 }}>{title}</h3>
          <button onClick={onClose} style={{
            background:"none", border:"none", color:COLORS.muted, fontSize:20, lineHeight:1,
            cursor:"pointer", padding:"2px 6px", borderRadius:6,
          }}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Toast({ msg, type="success", onDone }) {
  useEffect(() => { const t = setTimeout(onDone, 2800); return () => clearTimeout(t); }, []);
  const color = type === "error" ? COLORS.red : COLORS.green;
  return (
    <div style={{
      position:"fixed", bottom:24, right:24, zIndex:200,
      background:COLORS.surfaceHigh, border:`1.5px solid ${color}44`,
      borderLeft:`4px solid ${color}`, borderRadius:12, padding:"12px 18px",
      color:COLORS.text, fontSize:13, maxWidth:300,
      animation:"slideIn 0.25s ease-out",
      boxShadow:"0 8px 32px rgba(0,0,0,0.4)",
    }}>
      <span style={{ color, marginRight:8 }}>{type==="error" ? "✕" : "✓"}</span>
      {msg}
    </div>
  );
}

// ── Pie Chart ─────────────────────────────────────────────────────────────────
function PieChart({ expenses }) {
  const [hovered, setHovered] = useState(null);
  const totals = {};
  expenses.forEach(e => { totals[e.category] = (totals[e.category]||0) + e.amount; });
  const total = Object.values(totals).reduce((a,b)=>a+b,0);
  const data = Object.entries(totals).map(([cat, amt], i) => ({
    cat, amt, pct: amt/total, color: CAT_COLORS[CATEGORIES.indexOf(cat) % CAT_COLORS.length],
  }));

  if (!data.length) return (
    <div style={{ textAlign:"center", color:COLORS.muted, padding:60, fontSize:14 }}>
      No expense data to visualize.
    </div>
  );

  // Build SVG pie
  const cx=160, cy=160, r=120, ir=60;
  let angle = -Math.PI/2;
  const slices = data.map(d => {
    const start = angle;
    const sweep = d.pct * 2 * Math.PI;
    angle += sweep;
    const end = angle;
    const x1=cx+r*Math.cos(start), y1=cy+r*Math.sin(start);
    const x2=cx+r*Math.cos(end), y2=cy+r*Math.sin(end);
    const ix1=cx+ir*Math.cos(start), iy1=cy+ir*Math.sin(start);
    const ix2=cx+ir*Math.cos(end), iy2=cy+ir*Math.sin(end);
    const large = sweep > Math.PI ? 1 : 0;
    const path = `M${ix1},${iy1} L${x1},${y1} A${r},${r} 0 ${large} 1 ${x2},${y2} L${ix2},${iy2} A${ir},${ir} 0 ${large} 0 ${ix1},${iy1} Z`;
    const mid = start + sweep/2;
    return { ...d, path, mid };
  });

  return (
    <div style={{ display:"flex", gap:32, flexWrap:"wrap", alignItems:"center", justifyContent:"center" }}>
      <div style={{ position:"relative" }}>
        <svg width={320} height={320} viewBox="0 0 320 320">
          {slices.map((s,i) => {
            const isHov = hovered===i;
            const scale = isHov ? 1.04 : 1;
            const ox = isHov ? Math.cos(s.mid)*8 : 0;
            const oy = isHov ? Math.sin(s.mid)*8 : 0;
            return (
              <path key={s.cat} d={s.path}
                fill={s.color}
                transform={`translate(${ox},${oy}) scale(${scale})`}
                style={{ transformOrigin:`${cx}px ${cy}px`, transition:"all 0.2s", cursor:"pointer", filter: isHov ? `drop-shadow(0 0 8px ${s.color}88)` : "none" }}
                onMouseEnter={()=>setHovered(i)}
                onMouseLeave={()=>setHovered(null)}
              />
            );
          })}
          <circle cx={cx} cy={cy} r={ir-2} fill={COLORS.surface}/>
          <text x={cx} y={cy-8} textAnchor="middle" fill={COLORS.text} fontSize={13} fontFamily="DM Sans">Total</text>
          <text x={cx} y={cy+12} textAnchor="middle" fill={COLORS.accent} fontSize={18} fontFamily="Syne" fontWeight={700}>
            ₹{total.toLocaleString("en-IN", {maximumFractionDigits:0})}
          </text>
        </svg>
        {hovered !== null && (
          <div style={{
            position:"absolute", top:"50%", left:"50%", transform:"translate(-50%,-50%)",
            pointerEvents:"none",
          }}/>
        )}
      </div>
      <div style={{ display:"flex", flexDirection:"column", gap:10, minWidth:200 }}>
        {slices.map((s,i) => (
          <div key={s.cat} onMouseEnter={()=>setHovered(i)} onMouseLeave={()=>setHovered(null)}
            style={{
              display:"flex", alignItems:"center", gap:10, cursor:"pointer",
              padding:"8px 12px", borderRadius:10,
              background: hovered===i ? `${s.color}15` : "transparent",
              border:`1.5px solid ${hovered===i ? s.color+"44" : "transparent"}`,
              transition:"all 0.18s",
            }}>
            <span style={{ width:12, height:12, borderRadius:"50%", background:s.color, flexShrink:0 }}/>
            <span style={{ flex:1, fontSize:13, color:COLORS.text }}>{s.cat}</span>
            <span style={{ fontSize:13, fontWeight:600, color:s.color }}>
              ₹{s.amt.toLocaleString("en-IN",{maximumFractionDigits:0})}
            </span>
            <span style={{ fontSize:11, color:COLORS.muted }}>{(s.pct*100).toFixed(1)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Expense Form ──────────────────────────────────────────────────────────────
function ExpenseForm({ initial={}, onSubmit, onCancel, loading }) {
  const [form, setForm] = useState({
    category: initial.category || CATEGORIES[0],
    amount: initial.amount || "",
    comments: initial.comments || "",
  });
  const set = k => e => setForm(p => ({ ...p, [k]: e.target.value }));

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
      <Select label="Category" value={form.category} onChange={set("category")}>
        {CATEGORIES.map(c => <option key={c}>{c}</option>)}
      </Select>
      <Input label="Amount (₹)" type="number" min="0" step="0.01"
        placeholder="0.00" value={form.amount} onChange={set("amount")}/>
      <label style={{ display:"flex", flexDirection:"column", gap:6 }}>
        <span style={{ fontSize:12, fontWeight:500, color:COLORS.textSoft, letterSpacing:"0.05em", textTransform:"uppercase" }}>Comments (optional)</span>
        <textarea value={form.comments} onChange={set("comments")} rows={3}
          placeholder="Add a note…"
          style={{
            background:COLORS.surfaceHigh, border:`1.5px solid ${COLORS.border}`,
            borderRadius:10, padding:"10px 14px", color:COLORS.text, fontSize:14,
            resize:"vertical", fontFamily:"inherit",
          }}
          onFocus={e=>e.target.style.borderColor=COLORS.accent}
          onBlur={e=>e.target.style.borderColor=COLORS.border}
        />
      </label>
      <div style={{ display:"flex", gap:10, justifyContent:"flex-end", marginTop:4 }}>
        <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
        <Btn loading={loading} onClick={()=>onSubmit(form)}
          disabled={!form.amount || parseFloat(form.amount)<=0}>
          {initial.id ? "Save Changes" : "Add Expense"}
        </Btn>
      </div>
    </div>
  );
}

// ── Auth Page ─────────────────────────────────────────────────────────────────
function AuthPage({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ username:"", password:"", confirm:"" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const set = k => e => setForm(p=>({...p,[k]:e.target.value}));

  const submit = async () => {
    setError(""); setLoading(true);
    await new Promise(r=>setTimeout(r,400));
    if (mode==="signup") {
      if (form.password !== form.confirm) { setError("Passwords don't match"); setLoading(false); return; }
      if (form.password.length < 4) { setError("Password too short (min 4 chars)"); setLoading(false); return; }
      const res = dbRegister(form.username.trim(), form.password);
      if (res.error) { setError(res.error); setLoading(false); return; }
      onAuth(res.token, form.username.trim());
    } else {
      const res = dbLogin(form.username.trim(), form.password);
      if (res.error) { setError(res.error); setLoading(false); return; }
      onAuth(res.token, form.username.trim());
    }
    setLoading(false);
  };

  return (
    <div style={{
      minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center",
      background:`radial-gradient(ellipse at 30% 20%, ${COLORS.accentSoft}55 0%, transparent 60%),
                  radial-gradient(ellipse at 80% 80%, #2a1f4f55 0%, transparent 55%), ${COLORS.bg}`,
      padding:20,
    }}>
      <div style={{ width:"100%", maxWidth:400, animation:"fadeIn 0.4s ease-out" }}>
        <div style={{ textAlign:"center", marginBottom:36 }}>
          <div style={{
            width:56, height:56, borderRadius:16,
            background:`linear-gradient(135deg,${COLORS.accent},#7c3aed)`,
            display:"flex", alignItems:"center", justifyContent:"center",
            margin:"0 auto 16px", fontSize:26,
          }}>💸</div>
          <h1 style={{ fontFamily:"Syne,sans-serif", fontWeight:800, fontSize:28, letterSpacing:"-0.02em" }}>
            Spendwise
          </h1>
          <p style={{ color:COLORS.muted, fontSize:13, marginTop:6 }}>Smart expense tracking, simplified.</p>
        </div>

        <div style={{
          background:COLORS.surface, border:`1.5px solid ${COLORS.border}`,
          borderRadius:20, padding:28,
          boxShadow:"0 20px 60px rgba(0,0,0,0.4)",
        }}>
          <div style={{
            display:"flex", background:COLORS.surfaceHigh, borderRadius:12,
            padding:4, marginBottom:24,
          }}>
            {["login","signup"].map(m=>(
              <button key={m} onClick={()=>{setMode(m);setError("");}}
                style={{
                  flex:1, padding:"8px 0", borderRadius:9, border:"none", fontSize:13, fontWeight:600,
                  cursor:"pointer", transition:"all 0.2s",
                  background: mode===m ? COLORS.surface : "transparent",
                  color: mode===m ? COLORS.text : COLORS.muted,
                  boxShadow: mode===m ? "0 2px 8px rgba(0,0,0,0.3)" : "none",
                }}>{m==="login"?"Log In":"Sign Up"}</button>
            ))}
          </div>

          <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
            <Input label="Username" type="text" placeholder="you@example.com"
              value={form.username} onChange={set("username")}
              onKeyDown={e=>e.key==="Enter"&&submit()}/>
            <Input label="Password" type="password" placeholder="••••••••"
              value={form.password} onChange={set("password")}
              onKeyDown={e=>e.key==="Enter"&&submit()}/>
            {mode==="signup" && (
              <Input label="Confirm Password" type="password" placeholder="••••••••"
                value={form.confirm} onChange={set("confirm")}
                onKeyDown={e=>e.key==="Enter"&&submit()}/>
            )}

            {error && (
              <div style={{
                background:`${COLORS.red}15`, border:`1.5px solid ${COLORS.red}33`,
                borderRadius:10, padding:"10px 14px", color:COLORS.red, fontSize:13,
              }}>⚠ {error}</div>
            )}

            <Btn loading={loading} onClick={submit} style={{ width:"100%", justifyContent:"center", marginTop:4, padding:"11px 20px" }}>
              {mode==="login" ? "Log In" : "Create Account"}
            </Btn>
          </div>

          {mode==="login" && (
            <p style={{ textAlign:"center", marginTop:16, fontSize:12, color:COLORS.muted }}>
              Demo: register then log in with the same credentials.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [token, setToken] = useState(null);
  const [username, setUsername] = useState("");
  const [expenses, setExpenses] = useState([]);
  const [tab, setTab] = useState("expenses");
  const [showAdd, setShowAdd] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("All");

  const notify = (msg, type="success") => setToast({msg,type});

  const refresh = useCallback(() => {
    if (username) setExpenses(dbGetExpenses(username));
  }, [username]);

  const handleAuth = (tok, user) => {
    setToken(tok); setUsername(user);
    DB.expenses[user] = DB.expenses[user] || [];
    setExpenses(dbGetExpenses(user));
  };

  const handleLogout = () => {
    setToken(null); setUsername(""); setExpenses([]);
    setTab("expenses"); setShowAdd(false); setEditTarget(null);
  };

  const handleAdd = async (form) => {
    setFormLoading(true);
    await new Promise(r=>setTimeout(r,300));
    dbAddExpense(username, form);
    refresh(); setShowAdd(false); setFormLoading(false);
    notify("Expense added successfully!");
  };

  const handleEdit = async (form) => {
    setFormLoading(true);
    await new Promise(r=>setTimeout(r,300));
    dbEditExpense(username, editTarget.id, form);
    refresh(); setEditTarget(null); setFormLoading(false);
    notify("Expense updated!");
  };

  const handleDelete = async () => {
    dbDeleteExpense(username, deleteTarget.id);
    refresh(); setDeleteTarget(null);
    notify("Expense deleted.", "error");
  };

  if (!token) return (
    <>
      <style>{css}</style>
      <AuthPage onAuth={handleAuth}/>
    </>
  );

  const filtered = expenses.filter(e => {
    const matchCat = filterCat==="All" || e.category===filterCat;
    const matchSearch = !search ||
      e.category.toLowerCase().includes(search.toLowerCase()) ||
      (e.comments||"").toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const totalSpend = expenses.reduce((a,e)=>a+e.amount,0);
  const thisMonth = expenses.filter(e=>new Date(e.createdAt).getMonth()===new Date().getMonth())
    .reduce((a,e)=>a+e.amount,0);

  const fmt = (n) => "₹" + n.toLocaleString("en-IN",{maximumFractionDigits:2});
  const fmtDate = (d) => new Date(d).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});

  return (
    <>
      <style>{css}</style>

      {/* Header */}
      <header style={{
        background:`${COLORS.surface}ee`, backdropFilter:"blur(12px)",
        borderBottom:`1.5px solid ${COLORS.border}`, position:"sticky", top:0, zIndex:50,
        padding:"0 24px",
      }}>
        <div style={{ maxWidth:1100, margin:"0 auto", display:"flex", alignItems:"center", justifyContent:"space-between", height:60 }}>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <span style={{ fontSize:22 }}>💸</span>
            <span style={{ fontFamily:"Syne,sans-serif", fontWeight:800, fontSize:20, letterSpacing:"-0.02em" }}>Spendwise</span>
          </div>
          <nav style={{ display:"flex", gap:4 }}>
            {[["expenses","📋 Expenses"],["analytics","📊 Analytics"]].map(([key,label])=>(
              <button key={key} onClick={()=>setTab(key)} style={{
                background: tab===key ? `${COLORS.accent}22` : "transparent",
                border: tab===key ? `1.5px solid ${COLORS.accent}55` : "1.5px solid transparent",
                borderRadius:10, padding:"6px 14px", color: tab===key ? COLORS.accent : COLORS.muted,
                fontWeight:600, fontSize:13, cursor:"pointer", transition:"all 0.18s",
              }}>{label}</button>
            ))}
          </nav>
          <div style={{ display:"flex", alignItems:"center", gap:12 }}>
            <span style={{ fontSize:13, color:COLORS.muted }}>
              👤 <span style={{ color:COLORS.text, fontWeight:500 }}>{username}</span>
            </span>
            <Btn variant="ghost" onClick={handleLogout} style={{ padding:"6px 14px", fontSize:12 }}>Log Out</Btn>
          </div>
        </div>
      </header>

      <main style={{ maxWidth:1100, margin:"0 auto", padding:"28px 24px" }}>
        {/* Stats */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))", gap:16, marginBottom:28 }}>
          {[
            { label:"Total Expenses", value:fmt(totalSpend), icon:"💰", color:COLORS.accent },
            { label:"This Month", value:fmt(thisMonth), icon:"📅", color:COLORS.green },
            { label:"Transactions", value:expenses.length, icon:"🧾", color:COLORS.yellow },
            { label:"Categories", value:new Set(expenses.map(e=>e.category)).size, icon:"🗂", color:"#a78bfa" },
          ].map(s=>(
            <div key={s.label} style={{
              background:COLORS.surface, border:`1.5px solid ${COLORS.border}`,
              borderRadius:16, padding:"18px 20px",
              animation:"fadeIn 0.4s ease-out",
            }}>
              <div style={{ fontSize:22, marginBottom:8 }}>{s.icon}</div>
              <div style={{ fontSize:22, fontFamily:"Syne,sans-serif", fontWeight:700, color:s.color }}>{s.value}</div>
              <div style={{ fontSize:12, color:COLORS.muted, marginTop:3 }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Expenses Tab */}
        {tab==="expenses" && (
          <div style={{ animation:"fadeIn 0.3s ease-out" }}>
            {/* Controls */}
            <div style={{ display:"flex", gap:12, alignItems:"center", marginBottom:20, flexWrap:"wrap" }}>
              <input
                placeholder="🔍 Search expenses…" value={search}
                onChange={e=>setSearch(e.target.value)}
                style={{
                  flex:1, minWidth:200, background:COLORS.surface, border:`1.5px solid ${COLORS.border}`,
                  borderRadius:10, padding:"9px 14px", color:COLORS.text, fontSize:13,
                }}
                onFocus={e=>e.target.style.borderColor=COLORS.accent}
                onBlur={e=>e.target.style.borderColor=COLORS.border}
              />
              <select value={filterCat} onChange={e=>setFilterCat(e.target.value)} style={{
                background:COLORS.surface, border:`1.5px solid ${COLORS.border}`,
                borderRadius:10, padding:"9px 14px", color:COLORS.text, fontSize:13, cursor:"pointer",
              }}>
                <option>All</option>
                {CATEGORIES.map(c=><option key={c}>{c}</option>)}
              </select>
              <Btn onClick={()=>setShowAdd(true)}>+ Add Expense</Btn>
            </div>

            {/* Table */}
            <div style={{
              background:COLORS.surface, border:`1.5px solid ${COLORS.border}`,
              borderRadius:18, overflow:"hidden",
            }}>
              {filtered.length===0 ? (
                <div style={{ textAlign:"center", padding:"64px 0", color:COLORS.muted }}>
                  <div style={{ fontSize:40, marginBottom:12 }}>🧾</div>
                  <div style={{ fontSize:15, marginBottom:6 }}>No expenses found</div>
                  <div style={{ fontSize:13 }}>
                    {expenses.length===0 ? "Add your first expense to get started." : "Try changing your search or filter."}
                  </div>
                </div>
              ) : (
                <div style={{ overflowX:"auto" }}>
                  <table style={{ width:"100%", borderCollapse:"collapse" }}>
                    <thead>
                      <tr style={{ borderBottom:`1.5px solid ${COLORS.border}` }}>
                        {["Category","Amount","Comments","Created At","Updated At","Actions"].map(h=>(
                          <th key={h} style={{
                            padding:"13px 16px", textAlign:"left", fontSize:11,
                            fontWeight:600, color:COLORS.muted, letterSpacing:"0.06em",
                            textTransform:"uppercase", whiteSpace:"nowrap",
                          }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((e,i)=>{
                        const catColor = CAT_COLORS[CATEGORIES.indexOf(e.category) % CAT_COLORS.length];
                        return (
                          <tr key={e.id} style={{
                            borderBottom:`1px solid ${COLORS.border}55`,
                            animation:`fadeIn 0.3s ease-out ${i*0.04}s both`,
                            transition:"background 0.15s",
                          }}
                          onMouseEnter={ev=>ev.currentTarget.style.background=COLORS.surfaceHigh}
                          onMouseLeave={ev=>ev.currentTarget.style.background="transparent"}>
                            <td style={{ padding:"13px 16px" }}>
                              <span style={{
                                display:"inline-flex", alignItems:"center", gap:7,
                                background:`${catColor}18`, border:`1.5px solid ${catColor}44`,
                                borderRadius:8, padding:"4px 10px", fontSize:12, fontWeight:600, color:catColor,
                              }}>
                                <span style={{ width:6, height:6, borderRadius:"50%", background:catColor }}/>
                                {e.category}
                              </span>
                            </td>
                            <td style={{ padding:"13px 16px", fontFamily:"Syne,sans-serif", fontWeight:700, color:COLORS.green, fontSize:15 }}>
                              {fmt(e.amount)}
                            </td>
                            <td style={{ padding:"13px 16px", color:COLORS.textSoft, fontSize:13, maxWidth:180 }}>
                              <span title={e.comments||""} style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", display:"block" }}>
                                {e.comments || <span style={{color:COLORS.border}}>—</span>}
                              </span>
                            </td>
                            <td style={{ padding:"13px 16px", color:COLORS.muted, fontSize:12, whiteSpace:"nowrap" }}>{fmtDate(e.createdAt)}</td>
                            <td style={{ padding:"13px 16px", color:COLORS.muted, fontSize:12, whiteSpace:"nowrap" }}>{fmtDate(e.updatedAt)}</td>
                            <td style={{ padding:"13px 16px" }}>
                              <div style={{ display:"flex", gap:6 }}>
                                <Btn variant="ghost" onClick={()=>setEditTarget(e)} style={{ padding:"5px 12px", fontSize:12 }}>✏ Edit</Btn>
                                <Btn variant="danger" onClick={()=>setDeleteTarget(e)} style={{ padding:"5px 12px", fontSize:12 }}>🗑</Btn>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <p style={{ marginTop:10, fontSize:12, color:COLORS.muted }}>
              Showing {filtered.length} of {expenses.length} expense{expenses.length!==1?"s":""}
            </p>
          </div>
        )}

        {/* Analytics Tab */}
        {tab==="analytics" && (
          <div style={{ animation:"fadeIn 0.3s ease-out" }}>
            <div style={{
              background:COLORS.surface, border:`1.5px solid ${COLORS.border}`,
              borderRadius:18, padding:32,
            }}>
              <h2 style={{ fontFamily:"Syne,sans-serif", fontWeight:700, fontSize:20, marginBottom:4 }}>
                Category Distribution
              </h2>
              <p style={{ color:COLORS.muted, fontSize:13, marginBottom:32 }}>
                Visual breakdown of your spending by category.
              </p>
              <PieChart expenses={expenses}/>
            </div>

            {/* Monthly breakdown */}
            {expenses.length > 0 && (
              <div style={{
                background:COLORS.surface, border:`1.5px solid ${COLORS.border}`,
                borderRadius:18, padding:28, marginTop:20,
              }}>
                <h3 style={{ fontFamily:"Syne,sans-serif", fontWeight:700, fontSize:17, marginBottom:20 }}>
                  Top Spending Categories
                </h3>
                {(() => {
                  const totals = {};
                  expenses.forEach(e=>{ totals[e.category]=(totals[e.category]||0)+e.amount; });
                  const sorted = Object.entries(totals).sort((a,b)=>b[1]-a[1]);
                  const max = sorted[0]?.[1] || 1;
                  return sorted.map(([cat,amt])=>{
                    const color = CAT_COLORS[CATEGORIES.indexOf(cat)%CAT_COLORS.length];
                    return (
                      <div key={cat} style={{ marginBottom:14 }}>
                        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6, fontSize:13 }}>
                          <span style={{ color:COLORS.text }}>{cat}</span>
                          <span style={{ color, fontWeight:600 }}>{fmt(amt)}</span>
                        </div>
                        <div style={{ background:COLORS.surfaceHigh, borderRadius:6, height:8 }}>
                          <div style={{
                            background:`linear-gradient(90deg,${color},${color}88)`,
                            width:`${(amt/max)*100}%`, height:8, borderRadius:6,
                            transition:"width 0.6s ease-out",
                          }}/>
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modals */}
      <Modal open={showAdd} onClose={()=>setShowAdd(false)} title="Add New Expense">
        <ExpenseForm loading={formLoading} onSubmit={handleAdd} onCancel={()=>setShowAdd(false)}/>
      </Modal>

      <Modal open={!!editTarget} onClose={()=>setEditTarget(null)} title="Edit Expense">
        {editTarget && <ExpenseForm initial={editTarget} loading={formLoading} onSubmit={handleEdit} onCancel={()=>setEditTarget(null)}/>}
      </Modal>

      <Modal open={!!deleteTarget} onClose={()=>setDeleteTarget(null)} title="Delete Expense">
        {deleteTarget && (
          <div>
            <p style={{ color:COLORS.textSoft, fontSize:14, marginBottom:20, lineHeight:1.6 }}>
              Are you sure you want to delete this expense?
              <br/>
              <span style={{ fontWeight:600, color:COLORS.text }}>
                {deleteTarget.category} — {fmt(deleteTarget.amount)}
              </span>
            </p>
            <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
              <Btn variant="ghost" onClick={()=>setDeleteTarget(null)}>Cancel</Btn>
              <Btn variant="danger" onClick={handleDelete} style={{ background:`${COLORS.red}22`, padding:"9px 20px" }}>
                🗑 Delete
              </Btn>
            </div>
          </div>
        )}
      </Modal>

      {toast && <Toast msg={toast.msg} type={toast.type} onDone={()=>setToast(null)}/>}
    </>
  );
}
