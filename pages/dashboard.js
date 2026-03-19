import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/router'
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ComposedChart, ReferenceLine,
} from 'recharts'
import {
  supabase, signOut, getPerfil,
  getObras, getAvances, getCertificaciones, getCompras, getManoDeObra,
  insertAvance, insertCertificacion, insertCompra, insertManoDeObra,
  updateCertificacion, updateCompra, getBitacora, insertBitacora,
  suscribirObra, calcularObra, createObra,
} from '../lib/supabase'

// ─── TEMA ─────────────────────────────────────────────────────────────────────
const T = {
  bg: '#08080f', surface: '#0f0f1a', card: '#13131e',
  border: '#1e1e2e', borderUp: '#2a2a3e',
  accent: '#7c6dfa', lime: '#a3ff47',
  text: '#e8e8f0', muted: '#6e6e90', dim: '#3a3a55',
  danger: '#ff4466', dangerDim: '#2a0f1a',
  warning: '#ffbb00', warningDim: '#2a2000',
  success: '#00e5a0', successDim: '#001f16',
  blue: '#38b6ff', blueDim: '#0a1f35',
}

const currency = n => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n)
const pct = v => `${v > 0 ? '+' : ''}${Number(v).toFixed(1)}%`
const signColor = v => v > 0 ? T.danger : v < 0 ? T.success : T.muted

// ─── COMPONENTES BASE ─────────────────────────────────────────────────────────
const Card = ({ children, style = {} }) => (
  <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 18, padding: 22, ...style }}>{children}</div>
)

const Label = ({ children }) => (
  <div style={{ fontSize: 10, fontWeight: 700, color: T.muted, textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 8 }}>{children}</div>
)

const Mono = ({ children, color, size = 13 }) => (
  <span style={{ fontFamily: 'monospace', fontSize: size, color: color || T.text, fontWeight: 600 }}>{children}</span>
)

const KpiBox = ({ label, value, sub, color, small }) => (
  <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 16, padding: small ? '14px 16px' : '18px 20px' }}>
    <Label>{label}</Label>
    <div style={{ fontSize: small ? 20 : 26, fontWeight: 800, color: color || T.text, letterSpacing: -.5 }}>{value}</div>
    {sub && <div style={{ fontSize: 11, color: T.muted, marginTop: 6 }}>{sub}</div>}
  </div>
)

const StatusPill = ({ s }) => {
  const map = { Cobrado: T.success, Pendiente: T.warning, Presentado: T.blue, 'En disputa': T.danger, Entregado: T.success, 'En tránsito': T.blue, Demorado: T.danger, 'Pendiente OC': T.warning, Aprobado: T.accent }
  const c = map[s] || T.muted
  return <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 999, background: `${c}18`, color: c, border: `1px solid ${c}33`, whiteSpace: 'nowrap' }}>{s}</span>
}

const ALERT_COLORS = { CRÍTICO: [T.danger, T.dangerDim], ALERTA: [T.warning, T.warningDim], INFO: [T.blue, T.blueDim], OK: [T.success, T.successDim] }

const AlertaBadge = ({ a }) => {
  const [color, bg] = ALERT_COLORS[a.tipo] || [T.muted, T.border]
  return (
    <div style={{ background: bg, border: `1px solid ${color}33`, borderRadius: 12, padding: '11px 14px', marginBottom: 10 }}>
      <div style={{ fontSize: 10, fontWeight: 700, color, letterSpacing: 1, marginBottom: 4 }}>{a.tipo}</div>
      <div style={{ fontSize: 13, lineHeight: 1.5 }}>{a.icono} {a.texto}</div>
    </div>
  )
}

const TH = ({ children }) => <th style={{ textAlign: 'left', padding: '9px 14px', borderBottom: `1px solid ${T.border}`, color: T.muted, fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, whiteSpace: 'nowrap' }}>{children}</th>
const TD = ({ children, style = {} }) => <td style={{ padding: '12px 14px', borderBottom: `1px solid ${T.border}`, verticalAlign: 'middle', fontSize: 13, ...style }}>{children}</td>

const inp = { width: '100%', background: '#0d0d1a', border: `1px solid ${T.border}`, borderRadius: 10, padding: '10px 14px', color: T.text, fontSize: 13, outline: 'none', boxSizing: 'border-box' }
const btn = (color = T.accent) => ({ background: color, border: 'none', borderRadius: 10, padding: '10px 20px', fontWeight: 700, color: color === T.lime ? '#000' : '#fff', cursor: 'pointer', fontSize: 13 })

// ─── PANEL AVANCE ─────────────────────────────────────────────────────────────
function PanelAvance({ obraId, avances, calc, onGuardar }) {
  const [avanceFisico, setAvanceFisico] = useState(calc.avanceFisico)
  const [avancePlan, setAvancePlan] = useState(calc.avancePlan)
  const [nota, setNota] = useState('')
  const [saving, setSaving] = useState(false)

  const guardar = async () => {
    setSaving(true)
    await onGuardar({ obra_id: obraId, fecha: new Date().toISOString().slice(0, 10), avance_fisico: avanceFisico, avance_plan: avancePlan, nota })
    setNota('')
    setSaving(false)
  }

  const chartData = avances.map(a => ({ fecha: a.fecha?.slice(5) || '', real: Number(a.avance_fisico), plan: Number(a.avance_plan), desvio: Number(a.avance_fisico) - Number(a.avance_plan) }))

  return (
    <div>
      <Card style={{ marginBottom: 16 }}>
        <Label>Cargar nuevo avance</Label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 14 }}>
          <div>
            <Label>Avance físico real (%)</Label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <input type="range" min={0} max={100} value={avanceFisico} onChange={e => setAvanceFisico(Number(e.target.value))} style={{ flex: 1, accentColor: T.accent }} />
              <Mono color={T.accent} size={20}>{avanceFisico}%</Mono>
            </div>
          </div>
          <div>
            <Label>Avance planificado (%)</Label>
            <input style={inp} type="number" min={0} max={100} value={avancePlan} onChange={e => setAvancePlan(Number(e.target.value))} />
          </div>
        </div>
        <div style={{ marginBottom: 14 }}>
          <Label>Nota / justificación</Label>
          <input style={inp} value={nota} onChange={e => setNota(e.target.value)} placeholder="Ej: retraso por lluvia, adelanto por turno extra..." />
        </div>
        <button style={btn()} onClick={guardar} disabled={saving}>{saving ? 'Guardando...' : 'Guardar avance'}</button>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 }}>
        <Card>
          <Label>Curva de avance — real vs planificado</Label>
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
              <XAxis dataKey="fecha" tick={{ fill: T.muted, fontSize: 11 }} />
              <YAxis tick={{ fill: T.muted, fontSize: 11 }} unit="%" />
              <Tooltip contentStyle={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 12, color: T.text }} />
              <Legend formatter={v => <span style={{ color: T.muted, fontSize: 12 }}>{v}</span>} />
              <Area type="monotone" dataKey="plan" name="Planificado" stroke={T.muted} fill={`${T.muted}11`} strokeDasharray="5 3" strokeWidth={2} />
              <Area type="monotone" dataKey="real" name="Real" stroke={T.accent} fill={`${T.accent}18`} strokeWidth={2.5} />
              <Bar dataKey="desvio" name="Desvío (pts)" fill={T.lime} opacity={0.7} radius={[4, 4, 0, 0]} />
            </ComposedChart>
          </ResponsiveContainer>
        </Card>

        <Card>
          <Label>Historial</Label>
          {avances.length === 0 && <div style={{ color: T.muted, fontSize: 13, padding: '20px 0', textAlign: 'center' }}>Sin registros aún</div>}
          {[...avances].reverse().slice(0, 8).map((a, i) => (
            <div key={i} style={{ padding: '10px 0', borderBottom: `1px solid ${T.border}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                <Mono color={T.muted}>{a.fecha}</Mono>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Mono color={T.accent}>{a.avance_fisico}%</Mono>
                  <Mono color={T.muted}>/ {a.avance_plan}%</Mono>
                </div>
              </div>
              {a.nota && <div style={{ fontSize: 11, color: T.muted }}>{a.nota}</div>}
            </div>
          ))}
        </Card>
      </div>
    </div>
  )
}

// ─── PANEL CERTIFICACIONES ────────────────────────────────────────────────────
function PanelCertificaciones({ obraId, certificaciones, calc, onGuardar, onActualizar }) {
  const [form, setForm] = useState({ numero: '', monto: '', concepto: '', vencimiento: '' })
  const [saving, setSaving] = useState(false)
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const guardar = async () => {
    if (!form.numero || !form.monto) return
    setSaving(true)
    await onGuardar({ obra_id: obraId, ...form, monto: Number(form.monto), fecha: new Date().toISOString().slice(0, 10), estado: 'Pendiente' })
    setForm({ numero: '', monto: '', concepto: '', vencimiento: '' })
    setSaving(false)
  }

  return (
    <div>
      <Card style={{ marginBottom: 16 }}>
        <Label>Nueva certificación</Label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12, marginBottom: 14 }}>
          <div><Label>N° Certificado</Label><input style={inp} value={form.numero} onChange={e => set('numero', e.target.value)} placeholder="CERT-04" /></div>
          <div><Label>Monto ($)</Label><input style={inp} type="number" value={form.monto} onChange={e => set('monto', e.target.value)} placeholder="350000000" /></div>
          <div><Label>Vence</Label><input style={{ ...inp, colorScheme: 'dark' }} type="date" value={form.vencimiento} onChange={e => set('vencimiento', e.target.value)} /></div>
          <div><Label>Concepto</Label><input style={inp} value={form.concepto} onChange={e => set('concepto', e.target.value)} placeholder="Trabajos del período..." /></div>
        </div>
        <button style={btn(T.lime)} onClick={guardar} disabled={saving}>{saving ? 'Guardando...' : 'Registrar certificación'}</button>
      </Card>

      <Card>
        <Label>Registro de certificaciones</Label>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><TH>N°</TH><TH>Fecha</TH><TH>Monto</TH><TH>Vencimiento</TH><TH>Concepto</TH><TH>Estado</TH><TH>Acción</TH></tr></thead>
            <tbody>
              {certificaciones.length === 0 && (
                <tr><TD colSpan={7} style={{ textAlign: 'center', color: T.muted }}>Sin certificaciones registradas</TD></tr>
              )}
              {certificaciones.map((c, i) => (
                <tr key={i}>
                  <TD><Mono color={T.muted}>{c.numero}</Mono></TD>
                  <TD><Mono color={T.muted}>{c.fecha}</Mono></TD>
                  <TD><Mono color={T.lime}>{currency(c.monto)}</Mono></TD>
                  <TD><Mono color={c.estado !== 'Cobrado' ? T.warning : T.muted}>{c.vencimiento || '—'}</Mono></TD>
                  <TD style={{ color: T.muted }}>{c.concepto}</TD>
                  <TD><StatusPill s={c.estado} /></TD>
                  <TD>
                    {c.estado !== 'Cobrado' && (
                      <button onClick={() => onActualizar(c.id, { estado: 'Cobrado' })} style={{ background: `${T.success}22`, border: `1px solid ${T.success}44`, borderRadius: 8, padding: '4px 10px', color: T.success, cursor: 'pointer', fontSize: 12 }}>
                        Marcar cobrado
                      </button>
                    )}
                  </TD>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginTop: 16 }}>
          <KpiBox label="Total certificado" value={currency(calc.totalCertificado)} small />
          <KpiBox label="Cobrado" value={currency(calc.totalCobrado)} color={T.lime} small />
          <KpiBox label="Pendiente cobro" value={currency(calc.certPendientesCobro)} color={T.warning} small />
        </div>
      </Card>
    </div>
  )
}

// ─── PANEL COMPRAS ────────────────────────────────────────────────────────────
function PanelCompras({ obraId, compras, calc, onGuardar, onActualizar }) {
  const [form, setForm] = useState({ numero_oc: '', material: '', proveedor: '', monto_plan: '', monto_real: '', fecha_entrega: '', estado: 'Aprobado' })
  const [saving, setSaving] = useState(false)
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const guardar = async () => {
    if (!form.material || !form.monto_plan) return
    setSaving(true)
    await onGuardar({ obra_id: obraId, ...form, monto_plan: Number(form.monto_plan), monto_real: form.monto_real ? Number(form.monto_real) : null })
    setForm({ numero_oc: '', material: '', proveedor: '', monto_plan: '', monto_real: '', fecha_entrega: '', estado: 'Aprobado' })
    setSaving(false)
  }

  return (
    <div>
      <Card style={{ marginBottom: 16 }}>
        <Label>Nueva orden de compra</Label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12, marginBottom: 14 }}>
          <div><Label>N° OC</Label><input style={inp} value={form.numero_oc} onChange={e => set('numero_oc', e.target.value)} placeholder="OC-048" /></div>
          <div><Label>Material</Label><input style={inp} value={form.material} onChange={e => set('material', e.target.value)} placeholder="Hierro Ø8 – 5.000 kg" /></div>
          <div><Label>Proveedor</Label><input style={inp} value={form.proveedor} onChange={e => set('proveedor', e.target.value)} /></div>
          <div><Label>Monto presupuestado ($)</Label><input style={inp} type="number" value={form.monto_plan} onChange={e => set('monto_plan', e.target.value)} /></div>
          <div><Label>Monto real / cotizado ($)</Label><input style={inp} type="number" value={form.monto_real} onChange={e => set('monto_real', e.target.value)} /></div>
          <div><Label>Fecha entrega</Label><input style={{ ...inp, colorScheme: 'dark' }} type="date" value={form.fecha_entrega} onChange={e => set('fecha_entrega', e.target.value)} /></div>
          <div>
            <Label>Estado</Label>
            <select style={inp} value={form.estado} onChange={e => set('estado', e.target.value)}>
              {['Aprobado', 'En tránsito', 'Entregado', 'Demorado', 'Pendiente OC'].map(s => <option key={s}>{s}</option>)}
            </select>
          </div>
        </div>
        <button style={btn()} onClick={guardar} disabled={saving}>{saving ? 'Guardando...' : 'Agregar compra'}</button>
      </Card>

      <Card>
        <Label>Órdenes de compra</Label>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><TH>OC</TH><TH>Material</TH><TH>Proveedor</TH><TH>Plan</TH><TH>Real</TH><TH>Δ</TH><TH>Entrega</TH><TH>Estado</TH><TH>Acción</TH></tr></thead>
            <tbody>
              {compras.length === 0 && <tr><TD colSpan={9} style={{ textAlign: 'center', color: T.muted }}>Sin compras registradas</TD></tr>}
              {compras.map((c, i) => {
                const delta = (c.monto_real || c.monto_plan) - c.monto_plan
                return (
                  <tr key={i}>
                    <TD><Mono color={T.muted}>{c.numero_oc || '—'}</Mono></TD>
                    <TD style={{ fontWeight: 600 }}>{c.material}</TD>
                    <TD style={{ color: T.muted }}>{c.proveedor}</TD>
                    <TD><Mono>{currency(c.monto_plan)}</Mono></TD>
                    <TD><Mono color={c.monto_real ? T.text : T.dim}>{c.monto_real ? currency(c.monto_real) : '—'}</Mono></TD>
                    <TD><Mono color={delta > 0 ? T.danger : delta < 0 ? T.success : T.muted}>{delta !== 0 ? (delta > 0 ? '+' : '') + currency(delta) : '—'}</Mono></TD>
                    <TD><Mono color={T.muted}>{c.fecha_entrega || '—'}</Mono></TD>
                    <TD><StatusPill s={c.estado} /></TD>
                    <TD>
                      <select value={c.estado} onChange={e => onActualizar(c.id, { estado: e.target.value })} style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: 8, padding: '4px 8px', color: T.text, fontSize: 12, cursor: 'pointer' }}>
                        {['Aprobado', 'En tránsito', 'Entregado', 'Demorado', 'Pendiente OC'].map(s => <option key={s}>{s}</option>)}
                      </select>
                    </TD>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginTop: 16 }}>
          <KpiBox label="Total presupuestado" value={currency(calc.totalComprasPlan)} small />
          <KpiBox label="Total real" value={currency(calc.totalComprasReal)} small />
          <KpiBox label="Sobrecoste" value={pct(calc.sobrecosteComprasPct)} color={calc.sobrecosteComprasPct > 3 ? T.danger : T.success} small />
        </div>
      </Card>
    </div>
  )
}

// ─── PANEL MANO DE OBRA ───────────────────────────────────────────────────────
function PanelMO({ obraId, manoDeObra, calc, onGuardar }) {
  const [form, setForm] = useState({ semana: '', horas_plan: '', horas_real: '', costo_hora_plan: '', costo_hora_real: '', ausencias: '' })
  const [saving, setSaving] = useState(false)
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const guardar = async () => {
    if (!form.semana || !form.horas_real) return
    setSaving(true)
    await onGuardar({
      obra_id: obraId, ...form,
      horas_plan: Number(form.horas_plan),
      horas_real: Number(form.horas_real),
      costo_hora_plan: Number(form.costo_hora_plan) || 3000,
      costo_hora_real: Number(form.costo_hora_real) || 3000,
      ausencias: Number(form.ausencias) || 0,
      categoria: 'Oficial',
      fecha_semana: new Date().toISOString().slice(0, 10),
    })
    setForm({ semana: '', horas_plan: '', horas_real: '', costo_hora_plan: '', costo_hora_real: '', ausencias: '' })
    setSaving(false)
  }

  const chartData = manoDeObra.map(m => ({
    semana: m.semana,
    plan: m.horas_plan,
    real: m.horas_real,
    costoReal: (m.horas_real * m.costo_hora_real) / 1e6,
  }))

  return (
    <div>
      <Card style={{ marginBottom: 16 }}>
        <Label>Cargar semana de mano de obra</Label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 12, marginBottom: 14 }}>
          <div><Label>Semana (dd/mm)</Label><input style={inp} value={form.semana} onChange={e => set('semana', e.target.value)} placeholder="24/03" /></div>
          <div><Label>Horas plan</Label><input style={inp} type="number" value={form.horas_plan} onChange={e => set('horas_plan', e.target.value)} /></div>
          <div><Label>Horas reales</Label><input style={inp} type="number" value={form.horas_real} onChange={e => set('horas_real', e.target.value)} /></div>
          <div><Label>Costo/hora plan ($)</Label><input style={inp} type="number" value={form.costo_hora_plan} onChange={e => set('costo_hora_plan', e.target.value)} placeholder="3000" /></div>
          <div><Label>Costo/hora real ($)</Label><input style={inp} type="number" value={form.costo_hora_real} onChange={e => set('costo_hora_real', e.target.value)} placeholder="3200" /></div>
          <div><Label>Ausencias</Label><input style={inp} type="number" value={form.ausencias} onChange={e => set('ausencias', e.target.value)} placeholder="0" /></div>
        </div>
        <button style={btn(T.lime)} onClick={guardar} disabled={saving}>{saving ? 'Guardando...' : 'Cargar semana'}</button>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 }}>
        <Card>
          <Label>Registro semanal</Label>
          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 16 }}>
            <thead><tr><TH>Semana</TH><TH>H. plan</TH><TH>H. real</TH><TH>Productividad</TH><TH>Costo real</TH><TH>Δ costo</TH><TH>Ausencias</TH></tr></thead>
            <tbody>
              {manoDeObra.length === 0 && <tr><TD colSpan={7} style={{ textAlign: 'center', color: T.muted }}>Sin registros</TD></tr>}
              {manoDeObra.map((m, i) => {
                const prod = m.horas_plan ? (m.horas_real / m.horas_plan) * 100 : 100
                const delta = (m.horas_real * m.costo_hora_real) - (m.horas_plan * m.costo_hora_plan)
                return (
                  <tr key={i}>
                    <TD><Mono color={T.muted}>{m.semana}</Mono></TD>
                    <TD><Mono>{m.horas_plan}h</Mono></TD>
                    <TD><Mono color={prod >= 100 ? T.success : prod >= 90 ? T.warning : T.danger}>{m.horas_real}h</Mono></TD>
                    <TD><Mono color={prod >= 100 ? T.success : T.warning}>{prod.toFixed(0)}%</Mono></TD>
                    <TD><Mono>{currency(m.horas_real * m.costo_hora_real)}</Mono></TD>
                    <TD><Mono color={delta > 0 ? T.danger : T.success}>{delta > 0 ? '+' : ''}{currency(delta)}</Mono></TD>
                    <TD><Mono color={m.ausencias > 3 ? T.danger : T.muted}>{m.ausencias}</Mono></TD>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            <KpiBox label="Productividad prom." value={`${calc.productividadMO.toFixed(0)}%`} color={calc.productividadMO > 95 ? T.success : T.warning} small />
            <KpiBox label="Costo MO real" value={currency(calc.costoMOReal)} small />
            <KpiBox label="Δ Costo MO" value={currency(calc.sobrecosteMO)} color={calc.sobrecosteMO > 0 ? T.danger : T.success} small />
          </div>
        </Card>

        <Card>
          <Label>Horas por semana</Label>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
              <XAxis dataKey="semana" tick={{ fill: T.muted, fontSize: 11 }} />
              <YAxis tick={{ fill: T.muted, fontSize: 10 }} />
              <Tooltip contentStyle={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 12, color: T.text }} />
              <Bar dataKey="plan" name="Plan" fill={T.muted} opacity={0.4} radius={[3, 3, 0, 0]} />
              <Bar dataKey="real" name="Real" fill={T.accent} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  )
}

// ─── PANEL RESUMEN ────────────────────────────────────────────────────────────
function PanelResumen({ calc, obra }) {
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12, marginBottom: 16 }}>
        <KpiBox label="Avance físico" value={`${calc.avanceFisico}%`} sub={`Plan: ${calc.avancePlan}%`} color={calc.desvioAvance >= 0 ? T.success : T.danger} />
        <KpiBox label="Desvío de costo" value={pct(calc.desvioCostoPct)} sub="vs presupuesto" color={signColor(calc.desvioCostoPct)} />
        <KpiBox label="Desvío de plazo" value={`${calc.desvioPlazo > 0 ? '+' : ''}${calc.desvioPlazo} días`} sub={calc.desvioPlazo > 0 ? 'Retraso' : calc.desvioPlazo < 0 ? 'Adelanto' : 'En plazo'} color={signColor(calc.desvioPlazo)} />
        <KpiBox label="Margen proyectado" value={`${calc.margenProyectado.toFixed(1)}%`} sub="Sobre precio venta" color={calc.margenProyectado > 10 ? T.success : calc.margenProyectado > 6 ? T.warning : T.danger} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12, marginBottom: 16 }}>
        <KpiBox label="Certificado total" value={currency(calc.totalCertificado)} sub="Emitido" small />
        <KpiBox label="Cobrado efectivo" value={currency(calc.totalCobrado)} color={T.lime} small />
        <KpiBox label="Sobrecoste compras" value={pct(calc.sobrecosteComprasPct)} color={calc.sobrecosteComprasPct > 3 ? T.danger : T.success} small />
        <KpiBox label="Productividad MO" value={`${calc.productividadMO.toFixed(0)}%`} color={calc.productividadMO > 95 ? T.success : T.warning} small />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 16 }}>
        <Card>
          <Label>Valor ganado (EVM)</Label>
          {[
            ['PV – Valor planificado', currency(calc.evm.pv), null],
            ['EV – Valor ganado', currency(calc.evm.ev), null],
            ['AC – Costo real est.', currency(calc.evm.ac), null],
            ['SPI – Índice cronograma', calc.evm.spi.toFixed(2), calc.evm.spi >= 1 ? T.success : T.danger],
            ['CPI – Índice de costo', calc.evm.cpi.toFixed(2), calc.evm.cpi >= 1 ? T.success : T.danger],
          ].map(([l, v, c]) => (
            <div key={l} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: `1px solid ${T.border}` }}>
              <span style={{ fontSize: 12, color: T.muted }}>{l}</span>
              <Mono color={c}>{v}</Mono>
            </div>
          ))}
        </Card>
        <Card>
          <Label>Alertas automáticas</Label>
          {calc.alertas.map((a, i) => <AlertaBadge key={i} a={a} />)}
        </Card>
      </div>
    </div>
  )
}

// ─── NUEVA OBRA MODAL ─────────────────────────────────────────────────────────
function ModalNuevaObra({ onGuardar, onCerrar }) {
  const [form, setForm] = useState({ nombre: '', cliente: '', ubicacion: '', fecha_inicio: '', fecha_fin_plan: '', presupuesto_materiales: '', presupuesto_mano_obra: '', presupuesto_subcontratos: '', presupuesto_gastos_generales: '', presupuesto_contingencia: '' })
  const [saving, setSaving] = useState(false)
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const guardar = async () => {
    if (!form.nombre) return
    setSaving(true)
    await onGuardar({
      ...form,
      presupuesto_materiales: Number(form.presupuesto_materiales) || 0,
      presupuesto_mano_obra: Number(form.presupuesto_mano_obra) || 0,
      presupuesto_subcontratos: Number(form.presupuesto_subcontratos) || 0,
      presupuesto_gastos_generales: Number(form.presupuesto_gastos_generales) || 0,
      presupuesto_contingencia: Number(form.presupuesto_contingencia) || 0,
      estado: 'En ejecución', riesgo: 'Medio',
    })
    setSaving(false)
    onCerrar()
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000000aa', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 20, padding: 28, width: '100%', maxWidth: 640, maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <h2 style={{ fontSize: 20, fontWeight: 800 }}>Nueva obra</h2>
          <button onClick={onCerrar} style={{ background: 'none', border: 'none', color: T.muted, fontSize: 22, cursor: 'pointer' }}>×</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
          <div style={{ gridColumn: '1/-1' }}><Label>Nombre de la obra *</Label><input style={inp} value={form.nombre} onChange={e => set('nombre', e.target.value)} placeholder="Ej: Edificio Torres Norte" /></div>
          <div><Label>Cliente</Label><input style={inp} value={form.cliente} onChange={e => set('cliente', e.target.value)} /></div>
          <div><Label>Ubicación</Label><input style={inp} value={form.ubicacion} onChange={e => set('ubicacion', e.target.value)} /></div>
          <div><Label>Fecha inicio</Label><input style={{ ...inp, colorScheme: 'dark' }} type="date" value={form.fecha_inicio} onChange={e => set('fecha_inicio', e.target.value)} /></div>
          <div><Label>Fecha fin planificada</Label><input style={{ ...inp, colorScheme: 'dark' }} type="date" value={form.fecha_fin_plan} onChange={e => set('fecha_fin_plan', e.target.value)} /></div>
        </div>
        <div style={{ marginBottom: 20 }}>
          <Label>Presupuesto por rubro ($)</Label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[['presupuesto_materiales', 'Materiales'], ['presupuesto_mano_obra', 'Mano de obra'], ['presupuesto_subcontratos', 'Subcontratos'], ['presupuesto_gastos_generales', 'Gastos generales'], ['presupuesto_contingencia', 'Contingencia']].map(([k, l]) => (
              <div key={k}><Label>{l}</Label><input style={inp} type="number" value={form[k]} onChange={e => set(k, e.target.value)} placeholder="0" /></div>
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button onClick={onCerrar} style={{ background: 'none', border: `1px solid ${T.border}`, borderRadius: 10, padding: '10px 20px', color: T.muted, cursor: 'pointer' }}>Cancelar</button>
          <button style={btn()} onClick={guardar} disabled={saving}>{saving ? 'Guardando...' : 'Crear obra'}</button>
        </div>
      </div>
    </div>
  )
}

// ─── DASHBOARD PRINCIPAL ──────────────────────────────────────────────────────
export default function Dashboard() {
  const router = useRouter()
  const [perfil, setPerfil] = useState(null)
  const [obras, setObras] = useState([])
  const [obraActiva, setObraActiva] = useState(null)
  const [datos, setDatos] = useState({})
  const [calcs, setCalcs] = useState({})
  const [loading, setLoading] = useState(true)
  const [seccion, setSeccion] = useState('resumen')
  const [modalNuevaObra, setModalNuevaObra] = useState(false)

  // ─── INICIALIZACIÓN ────────────────────────────────────────────────────────
  useEffect(() => {
    async function init() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { router.push('/'); return }

      const p = await getPerfil(session.user.id)
      setPerfil(p)

      const obrasData = await getObras()
      setObras(obrasData)

      const d = {}, c = {}
      for (const obra of obrasData) {
        const [avances, certs, compras, mo] = await Promise.all([
          getAvances(obra.id), getCertificaciones(obra.id), getCompras(obra.id), getManoDeObra(obra.id)
        ])
        d[obra.id] = { avances, certificaciones: certs, compras, manoDeObra: mo }
        c[obra.id] = calcularObra(obra, avances, certs, compras, mo)
      }
      setDatos(d)
      setCalcs(c)

      const primerObra = p?.rol === 'jefe' ? p.obra_id : obrasData[0]?.id
      if (primerObra) setObraActiva(primerObra)
      setLoading(false)
    }
    init()
  }, [])

  // ─── REALTIME ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!obraActiva) return
    const obra = obras.find(o => o.id === obraActiva)
    if (!obra) return
    const unsub = suscribirObra(obraActiva, async () => {
      const [avances, certs, compras, mo] = await Promise.all([
        getAvances(obra.id), getCertificaciones(obra.id), getCompras(obra.id), getManoDeObra(obra.id)
      ])
      setDatos(prev => ({ ...prev, [obra.id]: { avances, certificaciones: certs, compras, manoDeObra: mo } }))
      setCalcs(prev => ({ ...prev, [obra.id]: calcularObra(obra, avances, certs, compras, mo) }))
    })
    return unsub
  }, [obraActiva, obras])

  // ─── HELPERS ───────────────────────────────────────────────────────────────
  const recalcular = (obraId, nuevoDatos) => {
    const obra = obras.find(o => o.id === obraId)
    setDatos(prev => ({ ...prev, [obraId]: nuevoDatos }))
    setCalcs(prev => ({ ...prev, [obraId]: calcularObra(obra, nuevoDatos.avances, nuevoDatos.certificaciones, nuevoDatos.compras, nuevoDatos.manoDeObra) }))
  }

  const guardarAvance = async (avance) => {
    const nuevo = await insertAvance(avance)
    const d = datos[obraActiva]
    recalcular(obraActiva, { ...d, avances: [...d.avances, nuevo] })
  }

  const guardarCert = async (cert) => {
    const nueva = await insertCertificacion(cert)
    const d = datos[obraActiva]
    recalcular(obraActiva, { ...d, certificaciones: [...d.certificaciones, nueva] })
  }

  const actualizarCert = async (id, updates) => {
    const actualizada = await updateCertificacion(id, updates)
    const d = datos[obraActiva]
    recalcular(obraActiva, { ...d, certificaciones: d.certificaciones.map(c => c.id === id ? actualizada : c) })
  }

  const guardarCompra = async (compra) => {
    const nueva = await insertCompra(compra)
    const d = datos[obraActiva]
    recalcular(obraActiva, { ...d, compras: [...d.compras, nueva] })
  }

  const actualizarCompra = async (id, updates) => {
    const actualizada = await updateCompra(id, updates)
    const d = datos[obraActiva]
    recalcular(obraActiva, { ...d, compras: d.compras.map(c => c.id === id ? actualizada : c) })
  }

  const guardarMO = async (mo) => {
    const nueva = await insertManoDeObra(mo)
    const d = datos[obraActiva]
    recalcular(obraActiva, { ...d, manoDeObra: [...d.manoDeObra, nueva] })
  }

  const crearObra = async (obra) => {
    const nueva = await createObra(obra)
    setObras(prev => [...prev, nueva])
    setDatos(prev => ({ ...prev, [nueva.id]: { avances: [], certificaciones: [], compras: [], manoDeObra: [] } }))
    setCalcs(prev => ({ ...prev, [nueva.id]: calcularObra(nueva, [], [], [], []) }))
    setObraActiva(nueva.id)
  }

  const obra = obras.find(o => o.id === obraActiva)
  const calc = obraActiva ? calcs[obraActiva] : null
  const d = obraActiva ? datos[obraActiva] : null
  const esDirector = perfil?.rol === 'director'

  const SECCIONES = [
    ['resumen', 'Resumen ejecutivo'],
    ['avance', 'Avance físico'],
    ['certificaciones', 'Certificaciones'],
    ['compras', 'Compras'],
    ['mo', 'Mano de obra'],
  ]

  if (loading) return (
    <div style={{ minHeight: '100vh', background: T.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ color: T.muted, fontSize: 14 }}>Cargando datos…</div>
    </div>
  )

  return (
    <div style={{ minHeight: '100vh', background: T.bg }}>
      {modalNuevaObra && <ModalNuevaObra onGuardar={crearObra} onCerrar={() => setModalNuevaObra(false)} />}

      {/* TOPBAR */}
      <nav style={{ background: T.card, borderBottom: `1px solid ${T.border}`, padding: '0 24px', height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 100 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginRight: 16 }}>
            <div style={{ width: 30, height: 30, background: T.accent, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15 }}>🏗</div>
            <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: -.3 }}>ObraControl</span>
          </div>
          <div style={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            {obras.map(o => {
              const c = calcs[o.id]
              const hasCrit = c?.alertas?.some(a => a.tipo === 'CRÍTICO')
              return (
                <button key={o.id} onClick={() => { setObraActiva(o.id); setSeccion('resumen') }} style={{ background: obraActiva === o.id ? T.accent : 'transparent', color: obraActiva === o.id ? '#fff' : T.muted, border: 'none', borderRadius: 8, padding: '6px 14px', fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                  {o.nombre.split('–')[0].trim().split(' ').slice(0, 2).join(' ')}
                  {hasCrit && <span style={{ width: 6, height: 6, borderRadius: '50%', background: T.danger, flexShrink: 0 }} />}
                </button>
              )
            })}
            {esDirector && (
              <button onClick={() => setModalNuevaObra(true)} style={{ background: `${T.lime}22`, color: T.lime, border: `1px solid ${T.lime}44`, borderRadius: 8, padding: '6px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                + Nueva obra
              </button>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {calc && (
            <div style={{ display: 'flex', gap: 16, fontSize: 12 }}>
              <span style={{ color: T.muted }}>Avance: <span style={{ color: calc.desvioAvance >= 0 ? T.success : T.danger, fontWeight: 700 }}>{calc.avanceFisico}%</span></span>
              <span style={{ color: T.muted }}>Margen: <span style={{ color: calc.margenProyectado > 8 ? T.lime : T.danger, fontWeight: 700 }}>{calc.margenProyectado.toFixed(1)}%</span></span>
              <span style={{ color: T.muted }}>Plazo: <span style={{ color: signColor(calc.desvioPlazo), fontWeight: 700 }}>{calc.desvioPlazo > 0 ? '+' : ''}{calc.desvioPlazo}d</span></span>
            </div>
          )}
          <div style={{ fontSize: 12, color: T.muted }}>{perfil?.nombre || ''}</div>
          <button onClick={async () => { await signOut(); router.push('/') }} style={{ background: 'none', border: `1px solid ${T.border}`, borderRadius: 8, padding: '6px 12px', color: T.muted, fontSize: 12, cursor: 'pointer' }}>Salir</button>
        </div>
      </nav>

      {/* CONTENT */}
      <main style={{ maxWidth: 1400, margin: '0 auto', padding: '28px 24px' }}>
        {!obra || !calc || !d ? (
          <div style={{ textAlign: 'center', color: T.muted, padding: 60 }}>
            {obras.length === 0 ? 'No hay obras creadas. Creá la primera con el botón + Nueva obra.' : 'Seleccioná una obra arriba.'}
          </div>
        ) : (
          <>
            {/* Header de obra */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
              <div>
                <div style={{ fontSize: 11, color: T.muted, marginBottom: 4 }}>OBRA ACTIVA</div>
                <h1 style={{ fontSize: 26, fontWeight: 800, letterSpacing: -.5 }}>{obra.nombre}</h1>
                <div style={{ fontSize: 13, color: T.muted, marginTop: 4 }}>{obra.cliente} · {obra.ubicacion} · {obra.fecha_inicio} → {obra.fecha_fin_plan}</div>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                {[
                  ['DESVÍO PLAZO', `${calc.desvioPlazo > 0 ? '+' : ''}${calc.desvioPlazo}d`, signColor(calc.desvioPlazo)],
                  ['DESVÍO COSTO', pct(calc.desvioCostoPct), signColor(calc.desvioCostoPct)],
                  ['MARGEN PROY.', `${calc.margenProyectado.toFixed(1)}%`, calc.margenProyectado > 8 ? T.lime : T.danger],
                ].map(([l, v, c]) => (
                  <div key={l} style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 12, padding: '10px 16px', textAlign: 'center' }}>
                    <div style={{ fontSize: 9, color: T.muted, fontWeight: 700, letterSpacing: 1, marginBottom: 4 }}>{l}</div>
                    <div style={{ fontFamily: 'monospace', fontSize: 20, fontWeight: 700, color: c }}>{v}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Tabs de sección */}
            <div style={{ display: 'flex', gap: 6, marginBottom: 20, flexWrap: 'wrap' }}>
              {SECCIONES.map(([key, label]) => (
                <button key={key} onClick={() => setSeccion(key)} style={{ background: seccion === key ? T.accent : 'transparent', color: seccion === key ? '#fff' : T.muted, border: `1px solid ${seccion === key ? T.accent : T.border}`, borderRadius: 9, padding: '7px 16px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                  {label}
                </button>
              ))}
            </div>

            {/* Secciones */}
            {seccion === 'resumen' && <PanelResumen calc={calc} obra={obra} />}
            {seccion === 'avance' && <PanelAvance obraId={obraActiva} avances={d.avances} calc={calc} onGuardar={guardarAvance} />}
            {seccion === 'certificaciones' && <PanelCertificaciones obraId={obraActiva} certificaciones={d.certificaciones} calc={calc} onGuardar={guardarCert} onActualizar={actualizarCert} />}
            {seccion === 'compras' && <PanelCompras obraId={obraActiva} compras={d.compras} calc={calc} onGuardar={guardarCompra} onActualizar={actualizarCompra} />}
            {seccion === 'mo' && <PanelMO obraId={obraActiva} manoDeObra={d.manoDeObra} calc={calc} onGuardar={guardarMO} />}
          </>
        )}
      </main>
    </div>
  )
}
