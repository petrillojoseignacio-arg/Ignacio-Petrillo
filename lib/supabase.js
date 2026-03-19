import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// ─── AUTH ─────────────────────────────────────────────────────────────────────
export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function signOut() {
  await supabase.auth.signOut()
}

export async function getPerfil(userId) {
  const { data } = await supabase.from('perfiles').select('*').eq('id', userId).single()
  return data
}

// ─── OBRAS ────────────────────────────────────────────────────────────────────
export async function getObras() {
  const { data, error } = await supabase.from('obras').select('*').order('created_at')
  if (error) throw error
  return data
}

export async function createObra(obra) {
  const { data, error } = await supabase.from('obras').insert([obra]).select().single()
  if (error) throw error
  return data
}

export async function updateObra(id, updates) {
  const { data, error } = await supabase.from('obras').update({ ...updates, updated_at: new Date().toISOString() }).eq('id', id).select().single()
  if (error) throw error
  return data
}

// ─── AVANCES ──────────────────────────────────────────────────────────────────
export async function getAvances(obraId) {
  const { data, error } = await supabase.from('avances').select('*').eq('obra_id', obraId).order('fecha')
  if (error) throw error
  return data
}

export async function insertAvance(avance) {
  const { data, error } = await supabase.from('avances').insert([avance]).select().single()
  if (error) throw error
  return data
}

// ─── CERTIFICACIONES ──────────────────────────────────────────────────────────
export async function getCertificaciones(obraId) {
  const { data, error } = await supabase.from('certificaciones').select('*').eq('obra_id', obraId).order('fecha')
  if (error) throw error
  return data
}

export async function insertCertificacion(cert) {
  const { data, error } = await supabase.from('certificaciones').insert([cert]).select().single()
  if (error) throw error
  return data
}

export async function updateCertificacion(id, updates) {
  const { data, error } = await supabase.from('certificaciones').update(updates).eq('id', id).select().single()
  if (error) throw error
  return data
}

// ─── COMPRAS ──────────────────────────────────────────────────────────────────
export async function getCompras(obraId) {
  const { data, error } = await supabase.from('compras').select('*').eq('obra_id', obraId).order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export async function insertCompra(compra) {
  const { data, error } = await supabase.from('compras').insert([compra]).select().single()
  if (error) throw error
  return data
}

export async function updateCompra(id, updates) {
  const { data, error } = await supabase.from('compras').update(updates).eq('id', id).select().single()
  if (error) throw error
  return data
}

// ─── MANO DE OBRA ─────────────────────────────────────────────────────────────
export async function getManoDeObra(obraId) {
  const { data, error } = await supabase.from('mano_de_obra').select('*').eq('obra_id', obraId).order('fecha_semana')
  if (error) throw error
  return data
}

export async function insertManoDeObra(mo) {
  const { data, error } = await supabase.from('mano_de_obra').insert([mo]).select().single()
  if (error) throw error
  return data
}

// ─── BITÁCORA ─────────────────────────────────────────────────────────────────
export async function getBitacora(obraId) {
  const { data, error } = await supabase.from('bitacora').select('*').eq('obra_id', obraId).order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export async function insertBitacora(entrada) {
  const { data, error } = await supabase.from('bitacora').insert([entrada]).select().single()
  if (error) throw error
  return data
}

// ─── REALTIME ─────────────────────────────────────────────────────────────────
export function suscribirObra(obraId, onCambio) {
  const channel = supabase
    .channel(`obra-${obraId}`)
    .on('postgres_changes', { event: '*', schema: 'public', filter: `obra_id=eq.${obraId}` }, onCambio)
    .subscribe()
  return () => supabase.removeChannel(channel)
}

// ─── MOTOR DE CÁLCULO ─────────────────────────────────────────────────────────
export function calcularObra(obra, avances = [], certificaciones = [], compras = [], manoDeObra = []) {
  const presupuestoTotal =
    (obra.presupuesto_materiales || 0) +
    (obra.presupuesto_mano_obra || 0) +
    (obra.presupuesto_subcontratos || 0) +
    (obra.presupuesto_gastos_generales || 0) +
    (obra.presupuesto_contingencia || 0)

  const ultimoAvance = avances[avances.length - 1] || { avance_fisico: 0, avance_plan: 0 }
  const avanceFisico = Number(ultimoAvance.avance_fisico) || 0
  const avancePlan = Number(ultimoAvance.avance_plan) || 0
  const desvioAvance = avanceFisico - avancePlan

  const totalCertificado = certificaciones.reduce((a, c) => a + (c.monto || 0), 0)
  const totalCobrado = certificaciones.filter(c => c.estado === 'Cobrado').reduce((a, c) => a + (c.monto || 0), 0)
  const certPendientesCobro = totalCertificado - totalCobrado

  const totalComprasPlan = compras.reduce((a, c) => a + (c.monto_plan || 0), 0)
  const totalComprasReal = compras.reduce((a, c) => a + (c.monto_real || c.monto_plan || 0), 0)
  const sobrecosteCompras = totalComprasReal - totalComprasPlan
  const sobrecosteComprasPct = totalComprasPlan ? (sobrecosteCompras / totalComprasPlan) * 100 : 0

  const totalHorasPlan = manoDeObra.reduce((a, m) => a + (m.horas_plan || 0), 0)
  const totalHorasReal = manoDeObra.reduce((a, m) => a + (m.horas_real || 0), 0)
  const costoMOReal = manoDeObra.reduce((a, m) => a + (m.horas_real || 0) * (m.costo_hora_real || 0), 0)
  const costoMOPlan = manoDeObra.reduce((a, m) => a + (m.horas_plan || 0) * (m.costo_hora_plan || 0), 0)
  const sobrecosteMO = costoMOReal - costoMOPlan
  const productividadMO = totalHorasPlan ? (totalHorasReal / totalHorasPlan) * 100 : 100

  const costoEjecutado = presupuestoTotal ? (avanceFisico / 100) * presupuestoTotal : 0
  const costoDeberiaHaber = presupuestoTotal ? (avancePlan / 100) * presupuestoTotal : 0
  const desvioCostoPct = costoDeberiaHaber ? ((costoEjecutado - costoDeberiaHaber) / costoDeberiaHaber) * 100 : 0

  const diasTotales = obra.fecha_fin_plan && obra.fecha_inicio
    ? Math.round((new Date(obra.fecha_fin_plan) - new Date(obra.fecha_inicio)) / 86400000)
    : 365
  const desvioPlazo = desvioAvance < 0
    ? Math.round(Math.abs(desvioAvance) / 100 * diasTotales)
    : -Math.round(desvioAvance / 100 * diasTotales)

  const ingresoProyectado = presupuestoTotal * 1.12
  const costoProyectado = presupuestoTotal * (1 + Math.max(0, desvioCostoPct / 100) * 0.5)
  const margenProyectado = ingresoProyectado ? ((ingresoProyectado - costoProyectado) / ingresoProyectado) * 100 : 0

  const evm = {
    pv: costoDeberiaHaber,
    ev: (avanceFisico / 100) * ingresoProyectado,
    ac: costoEjecutado,
    spi: avancePlan ? avanceFisico / avancePlan : 1,
    cpi: costoEjecutado ? ((avanceFisico / 100) * ingresoProyectado) / costoEjecutado : 1,
  }

  const alertas = []
  if (desvioAvance <= -10) alertas.push({ tipo: 'CRÍTICO', icono: '🔴', texto: `Desvío de avance crítico: ${Math.abs(desvioAvance).toFixed(0)} pts bajo el plan.` })
  else if (desvioAvance < -5) alertas.push({ tipo: 'ALERTA', icono: '🟡', texto: `Avance ${Math.abs(desvioAvance).toFixed(0)} pts bajo el plan.` })
  if (sobrecosteComprasPct > 5) alertas.push({ tipo: 'ALERTA', icono: '🟡', texto: `Sobrecoste en compras: ${sobrecosteComprasPct.toFixed(1)}%.` })
  if (compras.some(c => c.estado === 'Demorado')) alertas.push({ tipo: 'CRÍTICO', icono: '🔴', texto: `${compras.filter(c => c.estado === 'Demorado').length} compra(s) demorada(s).` })
  if (productividadMO < 90 && totalHorasPlan > 0) alertas.push({ tipo: 'ALERTA', icono: '🟡', texto: `Productividad MO al ${productividadMO.toFixed(0)}%.` })
  if (certPendientesCobro > presupuestoTotal * 0.1 && presupuestoTotal > 0) alertas.push({ tipo: 'INFO', icono: '🔵', texto: `Certificaciones pendientes de cobro por $${(certPendientesCobro / 1e6).toFixed(0)}M.` })
  if (margenProyectado < 8 && presupuestoTotal > 0) alertas.push({ tipo: 'CRÍTICO', icono: '🔴', texto: `Margen proyectado (${margenProyectado.toFixed(1)}%) bajo el umbral del 8%.` })
  if (alertas.length === 0) alertas.push({ tipo: 'OK', icono: '🟢', texto: 'Sin alertas activas.' })

  return {
    presupuestoTotal, avanceFisico, avancePlan, desvioAvance,
    totalCertificado, totalCobrado, certPendientesCobro,
    totalComprasPlan, totalComprasReal, sobrecosteCompras, sobrecosteComprasPct,
    costoMOPlan, costoMOReal, sobrecosteMO, productividadMO,
    totalHorasPlan, totalHorasReal,
    desvioCostoPct, desvioPlazo, margenProyectado, evm, alertas,
  }
}
