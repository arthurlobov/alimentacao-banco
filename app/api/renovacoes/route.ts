import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

const COLUNAS = ['cpf', 'cliente', 'vigencia', 'seguradora', 'ramo', 'item', 'status', 'obs'] as const;

function limpar(body: Record<string, unknown>) {
  const out: Record<string, string | null> = {};
  for (const c of COLUNAS) {
    const v = body[c];
    out[c] = v === undefined || v === null || String(v).trim() === '' ? null : String(v).trim();
  }
  return out;
}

export async function GET() {
  const { data, error } = await supabase
    .from('renovacoes')
    .select('*')
    .order('id', { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { data, error } = await supabase
      .from('renovacoes')
      .insert(limpar(body))
      .select()
      .single();

    if (error) {
      console.error('Erro Supabase:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json(data, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}