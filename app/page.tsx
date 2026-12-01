'use client';

import { useEffect, useState } from 'react';
import UploadExcel from './UploadExcel';

type Registro = {
  id: number;
  cpf: string | null;
  cliente: string | null;
  vigencia: string | null;
  seguradora: string | null;
  ramo: string | null;
  item: string | null;
  status: string | null;
  obs: string | null;
};

const VAZIO = { cpf: '', cliente: '', vigencia: '', seguradora: '', ramo: '', item: '', status: '', obs: '' };

function formatarData(d: string | null) {
  if (!d) return '';
  const [a, m, dia] = d.split('-');
  return `${dia}/${m}/${a}`;
}

export default function Home() {
  const [aba, setAba] = useState<'manual' | 'excel'>('manual');
  const [form, setForm] = useState(VAZIO);
  const [registros, setRegistros] = useState<Registro[]>([]);
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function carregar() {
    try {
      const res = await fetch('/api/renovacoes');
      const texto = await res.text();
      const json = texto ? JSON.parse(texto) : [];
      if (!res.ok) throw new Error(json.error || `Erro ${res.status}`);
      setRegistros(json);
    } catch (e) {
      setMsg({ tipo: 'erro', texto: (e as Error).message });
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  function mudar(campo: keyof typeof VAZIO, valor: string) {
    setForm((f) => ({ ...f, [campo]: valor }));
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);

    if (!Object.values(form).some((v) => v.trim())) {
      setMsg({ tipo: 'erro', texto: 'Preencha ao menos um campo.' });
      return;
    }

    setEnviando(true);
    try {
      const res = await fetch('/api/renovacoes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const texto = await res.text();
      const json = texto ? JSON.parse(texto) : {};
      if (!res.ok) throw new Error(json.error || `Erro ${res.status}`);

      setMsg({ tipo: 'ok', texto: 'Registro salvo com sucesso!' });
      setForm(VAZIO);
      carregar();
    } catch (e) {
      setMsg({ tipo: 'erro', texto: (e as Error).message });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main style={s.pagina}>
      <h1 style={{ marginBottom: 4, fontSize: 20, color: 'black'}}>Renovações</h1>
      <p style={{ color: '#666', marginTop: 0 }}>
        Cadastre manualmente ou importe planilhas Excel direto para o banco.
      </p>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button onClick={() => setAba('manual')} style={aba === 'manual' ? s.abaAtiva : s.aba}>
          Digitar dados
        </button>
        <button onClick={() => setAba('excel')} style={aba === 'excel' ? s.abaAtiva : s.aba}>
          Importar Excel
        </button>
      </div>

      {aba === 'manual' && (
        <form onSubmit={enviar} style={s.card}>
          <div style={s.grade}>
            <label style={s.label}>
              CPF
              <input value={form.cpf} onChange={(e) => mudar('cpf', e.target.value)} style={s.input} placeholder="000.000.000-00" />
            </label>
            <label style={s.label}>
              Cliente
              <input value={form.cliente} onChange={(e) => mudar('cliente', e.target.value)} style={s.input} />
            </label>
            <label style={s.label}>
              Vigência
              <input type="date" value={form.vigencia} onChange={(e) => mudar('vigencia', e.target.value)} style={s.input} />
            </label>
            <label style={s.label}>
              Ramo
              <input value={form.ramo} onChange={(e) => mudar('ramo', e.target.value)} style={s.input} placeholder="Ex: Automóvel" />
            </label>
            <label style={s.label}>
              Item
              <input value={form.item} onChange={(e) => mudar('item', e.target.value)} style={s.input} placeholder="Ex: Placa, apólice..." />
            </label>
            <label style={s.label}>
              Status
              <input value={form.status} onChange={(e) => mudar('status', e.target.value)} style={s.input} placeholder="Ex: Pendente" />
            </label>
            <label style={s.label}>
              Seguradora
              <input value={form.seguradora} onChange={(e) => mudar('seguradora', e.target.value)} style={s.input} />
            </label>
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <button type="submit" disabled={enviando} style={s.botao}>
              {enviando ? 'Enviando...' : 'Enviar para o banco'}
            </button>
            <button type="button" onClick={() => setForm(VAZIO)} style={s.botaoSec}>
              Limpar
            </button>
          </div>

          {msg && (
            <p style={{ color: msg.tipo === 'ok' ? '#15803d' : '#b91c1c', marginBottom: 0 }}>{msg.texto}</p>
          )}
        </form>
      )}

      {aba === 'excel' && <UploadExcel aoConcluir={carregar} />}

      <h2 style={{ marginTop: 32,color: 'black' }}>
        Registros no banco ({registros.length}){' '}
        <button onClick={carregar} style={{ ...s.botaoSec, fontSize: 12 }}>
          Atualizar
        </button>
      </h2>

      {registros.length === 0 ? (
        <p style={{ color: 'black' }}>Nenhum registro ainda.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={s.tabela}>
            <thead>
              <tr>
                {['ID', 'CPF', 'Cliente', 'Vigência', 'Ramo', 'Item', 'Status'].map((h) => (
                  <th key={h} style={s.th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {registros.map((r) => (
                <tr key={r.id}>
                  <td style={s.td}>{r.id}</td>
                  <td style={s.td}>{r.cpf}</td>
                  <td style={s.td}>{r.cliente}</td>
                  <td style={s.td}>{formatarData(r.vigencia)}</td>
                  <td style={s.td}>{r.ramo}</td>
                  <td style={s.td}>{r.item}</td>
                  <td style={s.td}>{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

const s: Record<string, React.CSSProperties> = {
  pagina: { margin: '0 ', padding: 24, fontFamily: 'system-ui, sans-serif',backgroundColor: 'white', flex: 1 },
  card: { border: '1px solid #ddd', borderRadius: 8, padding: 16 },
  grade: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 },
  label: { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, color: '#444' },
  input: { padding: 8, border: '1px solid #ccc', borderRadius: 6, fontSize: 14 },
  botao: { padding: '8px 16px', background: '#16a34a', color: '#fff', border: 0, borderRadius: 6, cursor: 'pointer' },
  botaoSec: { padding: '8px 12px', background: '#f3f4f6', border: '1px solid #ccc', borderRadius: 6, cursor: 'pointer',color: 'black' },
  aba: { padding: '8px 16px', background: '#f3f4f6', border: '1px solid #ccc', borderRadius: 6, cursor: 'pointer',color:'black' },
  abaAtiva: { padding: '8px 16px', background: '#16a34a', color: '#fff', border: '1px solid #16a34a', borderRadius: 6, cursor: 'pointer' },
  tabela: { borderCollapse: 'collapse', width: '100%', fontSize: 14 },
  th: { textAlign: 'left', borderBottom: '2px solid #ddd', padding: 8, background: '#fafafa',color:'black' },
  td: { borderBottom: '1px solid #eee', padding: 8, color: 'black'},
};