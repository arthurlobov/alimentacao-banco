import Papa from 'papaparse';
import { supabase } from '@/lib/supabase';

// nome da coluna no banco -> cabeçalhos aceitos no CSV (já normalizados)
const ALIASES: Record<string, string[]> = {
  vigencia: ['vigencia', 'vigenciafin', 'vigenciafinal', 'fimvigencia', 'vigenciafim'],
  cliente: ['cliente', 'nome', 'segurado', 'nomecliente'],
  cpf: ['cpf', 'cpfcnpj'],
  seguradora: ['seguradora'],
  ramo: ['ramo'],
  item: ['item'],
  status: ['status'],
  obs: ['obs', 'observacao', 'observacoes'],
};

function normalizar(s: string) {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]res/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function colunaDoBanco(cabecalho: string): string | null {
  const n = normalizar(cabecalho);
  for (const [coluna, nomes] of Object.entries(ALIASES)) {
    if (nomes.includes(n)) return coluna;
  }
  return null;
}

function paraData(v: string): string | null {
  const s = v.trim();
  if (!s) return null;

  let ano: number, mes: number, dia: number;

  const br = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (br) {
    dia = Number(br[1]);
    mes = Number(br[2]);
    ano = Number(br[3]);
  } else if (iso) {
    ano = Number(iso[1]);
    mes = Number(iso[2]);
    dia = Number(iso[3]);
  } else {
    return null;
  }

  // descarta datas zeradas do Excel (00/01/1900) e anos absurdos
  if (ano < 1950 || ano > 2100) return null;

  // confere se a data existe de verdade (ex.: 31/02 é inválida)
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) {
    return null;
  }

  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

function paraCpf(v: string): string | null {
  let s = v.trim();
  if (!s) return null;
  if (/^\d{1,10}$/.test(s)) s = s.padStart(11, '0');
  return s;
}

// CSV salvo pelo Excel em português costuma vir em Windows-1252, não em UTF-8
function decodificar(buffer: Buffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer).replace(/^\uFEFF/, '');
  } catch {
    return new TextDecoder('windows-1252').decode(buffer);
  }
}

export async function processarPlanilha(buffer: Buffer, nomeArquivo: string) {
  const texto = decodificar(buffer);

  const parsed = Papa.parse<Record<string, string>>(texto, {
    header: true,
    delimiter: ';',
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });

  const campos = parsed.meta.fields ?? [];
  if (campos.length <= 1) {
    throw new Error('Não consegui separar as colunas. O CSV deve usar ponto e vírgula (;) como separador.');
  }

  const linhas = parsed.data;
  const ignoradas = new Set<string>();
  const avisos: string[] = [];

  const registros: Record<string, string | null>[] = [];
  let linhasSemData = 0;

  for (const linha of linhas) {
    const reg: Record<string, string | null> = {};
    let temDado = false;

    for (const [cab, valorBruto] of Object.entries(linha)) {
      const col = colunaDoBanco(cab);
      if (!col) {
        ignoradas.add(cab);
        continue;
      }
      const valor = (valorBruto ?? '').toString();

      let v: string | null;
      if (col === 'vigencia') {
        v = paraData(valor);
        if (v === null && valor.trim() !== '') linhasSemData++;
      } else if (col === 'cpf') {
        v = paraCpf(valor);
      } else {
        v = valor.trim() === '' ? null : valor.trim();
      }

      reg[col] = v;
      if (v !== null) temDado = true;
    }
    if (temDado) registros.push(reg);
  }

  if (linhasSemData > 0) {
    avisos.push(`${linhasSemData} linha(s) com data em formato não reconhecido (gravadas sem vigência).`);
  }

  let inseridos = 0;
  for (let i = 0; i < registros.length; i += 500) {
    const lote = registros.slice(i, i + 500);
    const { error } = await supabase.from('renovacoes').insert(lote);
    if (error) throw new Error(error.message);
    inseridos += lote.length;
  }

  const abas = [{ nome: 'CSV', total: linhas.length, inseridos, previa: registros.slice(0, 5) }];

  return { arquivo: nomeArquivo, abas, colunasIgnoradas: Array.from(ignoradas), avisos };
}