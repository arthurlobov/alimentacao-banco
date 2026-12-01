'use client';

import { useState } from 'react';

type Resposta = {
  caminho: string;
  resultado: {
    arquivo: string;
    colunasIgnoradas: string[];
    abas: { nome: string; total: number; inseridos: number; previa: Record<string, unknown>[] }[];
  };
};

const COLUNAS_ESPERADAS = ['cpf', 'cliente', 'vigencia', 'ramo', 'item', 'status'];

async function validarCsv(arquivo: File): Promise<string | null> {
  if (!arquivo.name.toLowerCase().endsWith('.csv')) {
    return 'o arquivo precisa ser .csv';
  }

  // lê só o começo do arquivo para conferir o cabeçalho
  const inicio = await arquivo.slice(0, 2048).text();
  const primeiraLinha = inicio.replace(/^\uFEFF/, '').split(/\r?\n/)[0] ?? '';

  if (!primeiraLinha.trim()) return 'arquivo vazio';

  if (!primeiraLinha.includes(';')) {
    return primeiraLinha.includes(',')
      ? 'o CSV está separado por vírgula (,). Use ponto e vírgula (;) como separador'
      : 'não encontrei ponto e vírgula no cabeçalho. O CSV deve ser separado por ponto e vírgula (;)';
  }

  const cabecalho = primeiraLinha
    .split(';')
    .map((c) => c.trim().replace(/^"|"$/g, '').toLowerCase());
  const faltando = COLUNAS_ESPERADAS.filter((c) => !cabecalho.includes(c));
  if (faltando.length > 0) {
    return `faltam as colunas: ${faltando.join(', ')}`;
  }

  return null;
}

export default function UploadCsv({ aoConcluir }: { aoConcluir?: () => void }) {
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [respostas, setRespostas] = useState<Resposta[]>([]);
  const [erros, setErros] = useState<string[]>([]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (arquivos.length === 0) return;

    setEnviando(true);
    setRespostas([]);
    setErros([]);

    for (const arquivo of arquivos) {
      try {
        const problema = await validarCsv(arquivo);
        if (problema) throw new Error(problema);

        const fd = new FormData();
        fd.append('arquivo', arquivo);
        const res = await fetch('/api/upload', { method: 'POST', body: fd });
        const texto = await res.text();
        let json: any = {};
        try {
          json = texto ? JSON.parse(texto) : {};
        } catch {
          json = { error: texto.slice(0, 200) };
        }
        if (!res.ok) throw new Error(json.error || `Erro ${res.status} no envio`);
        setRespostas((prev) => [...prev, json]);
      } catch (err) {
        setErros((prev) => [...prev, `${arquivo.name}: ${(err as Error).message}`]);
      }
    }

    setArquivos([]);
    setEnviando(false);
    aoConcluir?.();
  }

  return (
    <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
      <p style={{ marginTop: 0, color: '#666' }}>
        Envie um arquivo <b>.csv separado por ponto e vírgula (;)</b> com os cabeçalhos na primeira linha:{' '}
        <b>cpf; cliente; vigencia; ramo; item; status</b>. Datas em dd/mm/aaaa.
      </p>

      <form onSubmit={enviar}>
        <input
          type="file"
          multiple
          accept=".csv,text/csv"
          onChange={(e) => setArquivos(Array.from(e.target.files ?? []))}
        />
        <button
          type="submit"
          disabled={enviando || arquivos.length === 0}
          style={{
            marginLeft: 12,
            padding: '8px 16px',
            background: '#16a34a',
            color: '#fff',
            border: 0,
            borderRadius: 6,
            cursor: 'pointer',
          }}
        >
          {enviando ? 'Enviando...' : 'Enviar e gravar no banco'}
        </button>
      </form>

      {erros.map((m, i) => (
        <p key={i} style={{ color: '#b91c1c' }}>{m}</p>
      ))}

      {respostas.map((r, i) => (
        <div key={i} style={{ marginTop: 16, background: '#f9fafb', padding: 12, borderRadius: 6 }}>
          <b>✔ {r.resultado.arquivo}</b>
          {r.resultado.abas.map((aba) => (
            <div key={aba.nome} style={{ marginTop: 8 }}>
              <b>{aba.nome}</b>: {aba.inseridos} de {aba.total} linhas gravadas
            </div>
          ))}
          {r.resultado.colunasIgnoradas.length > 0 && (
            <p style={{ color: '#b45309', fontSize: 13 }}>
              Colunas ignoradas (não existem na tabela): {r.resultado.colunasIgnoradas.join(', ')}
            </p>
          )}
        </div>
      ))}
    </section>
  );
}