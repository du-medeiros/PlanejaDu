export type Cat = 'automacao' | 'obras' | 'itens';
export type Area = 'Interna' | 'Externa';

export interface Item {
  id: string;
  cat: Cat;
  /** posição dentro da categoria (equivale à linha na planilha) */
  order: number;
  room: string;
  area: Area;
  name: string;
  /** automação: plataforma / protocolo */
  platform?: string;
  /** obras: tipo de serviço · itens: subcategoria */
  subtype?: string;
  qty: number | null;
  /** valor unitário (automação/itens) ou material por unidade (obras) */
  unit: number | null;
  /** só obras: mão de obra (R$) */
  labor?: number | null;
  status: string;
  priority: string;
  /** mês previsto da compra/obra ("Jan/27", "A Definir") */
  month: string;
  /** valor realmente pago (quando informado, substitui o previsto nos cálculos do que já foi feito) */
  paid?: number | null;
  /** data da compra (ISO: aaaa-mm-dd) */
  paidAt?: string;
  /** parcelas: 1 ou vazio = à vista. O cronograma distribui o valor a partir do mês previsto. */
  installments?: number | null;
  /** valor de cada parcela quando há juros (vazio = divide o valor sem juros) */
  installmentValue?: number | null;
  /** anexos: fotos e orçamentos em PDF */
  attachments?: Attachment[];
  notes: string;
  url?: string;
  photoId?: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface Attachment {
  id: string;
  name: string;
  type: string;
  size?: number;
}

export interface RoomDef {
  name: string;
  area: Area;
}

export interface Lists {
  rooms: RoomDef[];
  platforms: string[];
  priorities: string[];
  serviceTypes: string[];
  subcategories: string[];
}

export type Caps = Record<string, number>;

export type ThemeMode = 'system' | 'light' | 'dark';

export interface Settings {
  theme: ThemeMode;
  /** lembrete mensal do que está previsto (Android) */
  notifyMonthly: boolean;
  /** ano do planejamento em foco (o app não é preso a um ano) */
  year: number;
  driveClientId: string;
  driveConnected: boolean;
  driveEmail?: string;
  autoBackup: boolean;
  lastBackupAt?: number;
  lastBackupError?: string;
  lastLocalChangeAt?: number;
}

export interface PhotoRec {
  id: string;
  blob: Blob;
}

export interface BackupFile {
  app: 'PlanejaDu';
  schema: 1;
  exportedAt: string;
  items: Item[];
  lists: Lists;
  caps: Caps;
  settings: Partial<Settings>;
  photos: { id: string; dataUrl: string }[];
  /** histórico mensal — ausente em backups antigos */
  history?: HistoryPoint[];
}

/** Retrato mensal para o gráfico de evolução. */
export interface HistoryPoint {
  /** aaaa-mm */
  ym: string;
  planned: number;
  spent: number;
  pending: number;
  count: number;
  at: number;
}
