export type ProductoTipo = 'MACHO' | 'HEMBRA';
export type ModalidadPollo = 'VIVO' | 'BENEFICIADO';
export type TipoBeneficiado = 'CARNE' | 'LIMPIO';
export type TipoPedido = 'PROGRAMADO' | 'ADICIONAL';
export type JornadaEstado = 'A' | 'C'; // A = Abierta, C = Cerrada
export type UserRole = 'admin' | 'pesador';

export interface AppConfig {
  empresa: string;
  correoDestinoExcel: string;
  taraPorJabaDefault: number; // ej. 7.0 kg (Vivo)
  taraBeneficiadoDefault: number; // ej. 2.5 kg (Jaba/tina beneficiado)
  aumentoBeneficiadoPorPolloKg: number; // ej. 0.200 kg (+200g por pollo entero beneficiado)
  avesPorJabaMacho: number; // ej. 7
  avesPorJabaHembra: number; // ej. 9
  jabasPorPesadaDefault: number; // ej. 5
}

export interface UserAccount {
  uid: string;
  nombre: string;
  email: string;
  rol: UserRole;
  sedeDefault: string;
  activo: boolean;
  creadoEn: string;
}

export interface Sede {
  id: string;
  nombre: string;
  activo: boolean;
}

export interface Cliente {
  id: string;
  nombre: string;
  telefono?: string;
  zona?: string;
  activo: boolean;
}

export interface OrigenCamion {
  id: string;
  placa: string; // ej. APH-879, API-760, BENEFICIADO-01
  descripcion?: string;
  activo: boolean;
}

export interface PedidoGlobal {
  totalJabasMacho: number; // ej. 300 jabas macho totales
  totalJabasHembra: number; // ej. 100 jabas hembra totales
  vivoJabasMacho: number; // ej. 100 jabas macho para despacho vivo
  vivoJabasHembra: number; // ej. 50 jabas hembra para despacho vivo
  avesPorJabaMacho: number; // ej. 7 aves/jaba macho -> (300-100)*7 = 1400 und beneficiado
  avesPorJabaHembra: number; // ej. 9 aves/jaba hembra -> (100-50)*9 = 450 und beneficiado
  actualizadoEn: string;
  actualizadoPor: string;
}

export interface Jornada {
  id: string;
  codigo: string; // ej. 20261125-073000
  fechaInicio: string; // YYYY/MM/DD HH:mm:ss
  fechaFin: string | null;
  fechaRegistro: string; // YYYY/MM/DD
  sedeId: string;
  sedeNombre: string;
  pesadorUid: string;
  pesadorNombre: string;
  estado: JornadaEstado;
  creadoMs: number;
  pedidoGlobal?: PedidoGlobal;
}

export interface StockIngreso {
  id: string;
  jornadaId: string;
  origenId: string;
  origenPlaca: string;
  modalidad?: ModalidadPollo; // default 'VIVO'
  producto: ProductoTipo;
  avesPorJaba: number;
  jabas: number;
  aves: number;
  pesoBruto: number;
  pesadorNombre: string;
  creadoEn: string;
  creadoMs: number;
}

export interface PedidoItem {
  id: string;
  jornadaId: string;
  clienteId: string;
  clienteNombre: string;
  modalidad?: ModalidadPollo; // default 'VIVO'
  tipoPedido?: TipoPedido; // 'PROGRAMADO' (enviado por jefe) | 'ADICIONAL' (venta extra en planta)
  producto: ProductoTipo;
  jabas: number;
  pesadorNombre: string;
  creadoEn: string;
  creadoMs: number;
}

export interface PesadaItem {
  id: string;
  jornadaId: string;
  clienteId: string;
  clienteNombre: string;
  origenId: string;
  origenPlaca: string;
  modalidad?: ModalidadPollo; // default 'VIVO'
  tipoBeneficiado?: TipoBeneficiado; // 'CARNE' (+200g/pollo) | 'LIMPIO' (sin aumento 0g)
  esAdicional?: boolean; // marcado cuando se pesa sobre venta adicional
  producto: ProductoTipo;
  jabas: number;
  aves: number; // en beneficiado representa unidades de pollo entero
  taraJaba: number;
  taraTotal: number;
  pesoBruto: number;
  pesoNetoBase?: number; // pesoBruto - taraTotal (antes del aumento de beneficiado)
  aumentoPorPolloKg?: number; // ej. 0.200 kg en beneficiado, 0 en vivo
  aumentoTotalKg?: number; // aves * aumentoPorPolloKg
  pesoNeto: number; // peso final cobrable: en VIVO = Bruto-Tara; en BENEFICIADO = (Bruto-Tara) + Aumento
  pesoPromedio: number;
  pesadorUid: string;
  pesadorNombre: string;
  fechaHora: string; // DD/MM HH:mm:ss
  creadoMs: number;
}

export interface DevolucionItem {
  id: string;
  jornadaId: string;
  clienteId: string;
  clienteNombre: string;
  origenId: string;
  origenPlaca: string;
  modalidad?: ModalidadPollo; // default 'VIVO'
  producto: ProductoTipo;
  jabas: number; // puede ser 0 si devuelven solo 1-2 pollos o kg de pechos/presas
  aves: number; // unidades devueltas (puede ser 0 si es devolución por kg de presas/pechos)
  taraJaba: number;
  taraTotal: number;
  pesoBruto: number;
  pesoNeto: number; // kg exactos a descontar al cliente
  motivo: string;
  detalle?: string; // ej. "2 kg de pechos", "2 pollos golpeados"
  pesadorNombre: string;
  fechaHora: string;
  creadoMs: number;
}

export interface EliminacionAuditItem {
  id: string;
  jornadaId: string;
  jornadaCodigo: string;
  tipoRegistro: 'PESADA' | 'DEVOLUCION';
  registroOriginalId: string;
  clienteNombre: string;
  origenPlaca: string;
  modalidad: ModalidadPollo;
  tipoBeneficiado?: TipoBeneficiado;
  esAdicional?: boolean;
  producto: ProductoTipo;
  jabas: number;
  aves: number;
  pesoBruto: number;
  taraTotal: number;
  pesoNeto: number;
  motivo?: string;
  detalle?: string;
  fechaHoraOriginal: string;
  registradoPor: string;
  eliminadoPorUid: string;
  eliminadoPorNombre: string;
  eliminadoPorRol: UserRole;
  eliminadoFechaHora: string;
  eliminadoMs: number;
}

export interface JabaMovimiento {
  id: string;
  jornadaId: string;
  clienteId: string;
  clienteNombre: string;
  tipo: 'ENTREGADA' | 'DEVUELTA';
  cantidad: number;
  observacion?: string;
  pesadorNombre: string;
  fechaHora: string;
  creadoMs: number;
}

export const MOTIVOS_DEVOLUCION_VIVO = [
  'Pollo Muerto',
  'Pollo Ahogado',
  'Bajo Peso',
  'Rechazo Cliente',
  'Mal Estado / Golpeado',
  'Sobrante Retornado',
];

export const MOTIVOS_DEVOLUCION_BENEFICIADO = [
  'Pollo Beneficiado Devuelto (Unidades)',
  'Parte Malograda (Pechos / Presas)',
  'Merma / Mal Estado',
  'Bajo Peso',
  'Rechazo Cliente',
  'Sobrante Retornado',
];

export const MOTIVOS_DEVOLUCION = [
  ...MOTIVOS_DEVOLUCION_VIVO,
  'Pollo Beneficiado Devuelto (Unidades)',
  'Parte Malograda (Pechos / Presas)',
];

export const DEFAULT_CONFIG: AppConfig = {
  empresa: 'Grupo Enriquez · Distribución de Aves',
  correoDestinoExcel: '',
  taraPorJabaDefault: 7,
  taraBeneficiadoDefault: 2.5,
  aumentoBeneficiadoPorPolloKg: 0.2,
  avesPorJabaMacho: 7,
  avesPorJabaHembra: 9,
  jabasPorPesadaDefault: 5,
};
