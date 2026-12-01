import { NextResponse } from 'next/server';
import { processarPlanilha } from '@/lib/processarExcel';

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const arquivo = form.get('arquivo');

    if (!(arquivo instanceof File)) {
      return NextResponse.json({ error: 'Nenhum arquivo enviado' }, { status: 400 });
    }
    if (!arquivo.name.toLowerCase().endsWith('.csv')) {
      return NextResponse.json({ error: 'Envie um arquivo .csv' }, { status: 400 });
    }

    const buffer = Buffer.from(await arquivo.arrayBuffer());
    const resultado = await processarPlanilha(buffer, arquivo.name);

    return NextResponse.json({ caminho: '/api/upload', resultado });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}