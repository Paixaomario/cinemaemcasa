// @ts-nocheck
// Rota NOVA e isolada: /api/alexa-tv
//
// A Skill da Alexa chama esta rota com o nome do filme/série. Ela
// procura no Supabase (tabelas cinema / series -> temporadas ->
// episodios, a mesma lógica já usada em api/alexa.js) e GRAVA o
// comando na tabela `alexa_tv_comandos`. A TV, que está escutando essa
// tabela via Realtime (ver components/useAlexaTvListener.js), abre o
// player sozinha.
//
// Uso:  GET  /api/alexa-tv?titulo=Matrix&token=SEU_TOKEN
//       POST /api/alexa-tv   { "titulo": "Matrix", "tipo": "filme" }
//       (token também aceito no header  x-alexa-token)
//
// Variáveis de ambiente (Vercel):
//   NEXT_PUBLIC_SUPABASE_URL           (já existe)
//   NEXT_PUBLIC_SUPABASE_ANON_KEY      (já existe) - leitura do catálogo
//   SUPABASE_SERVICE_ROLE_KEY          (nova)      - só no servidor, grava o comando
//   ALEXA_TV_TOKEN                     (nova)      - senha simples que a Skill envia
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-alexa-token'
};

function responder(corpo, status = 200) {
  return NextResponse.json(corpo, { status, headers: CORS });
}

function normalizar(t) {
  return String(t || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

// Escolhe o melhor resultado: título exato > começa com > o mais curto.
function melhorResultado(lista, busca) {
  const alvo = normalizar(busca);
  return [...lista].sort((a, b) => {
    const pontos = (x) => {
      const t = normalizar(x.titulo);
      if (t === alvo) return 0;
      if (t.startsWith(alvo)) return 1;
      return 2;
    };
    return pontos(a) - pontos(b) || String(a.titulo).length - String(b.titulo).length;
  })[0];
}

async function buscarConteudo(supabase, busca, tipo) {
  const termo = busca.replace(/[%,]/g, ' ').trim();

  if (tipo !== 'serie') {
    const { data: filmes } = await supabase
      .from('cinema')
      .select('id, titulo, url')
      .ilike('titulo', `%${termo}%`)
      .not('url', 'is', null)
      .limit(10);

    if (filmes && filmes.length > 0) {
      const f = melhorResultado(filmes, termo);
      return { tipo: 'filme', titulo: f.titulo, url: f.url, href: `/filmes/${f.id}/assistir` };
    }
  }

  if (tipo !== 'filme') {
    const { data: series } = await supabase
      .from('series')
      .select('id_n, titulo')
      .ilike('titulo', `%${termo}%`)
      .limit(10);

    if (series && series.length > 0) {
      const s = melhorResultado(series, termo);

      const { data: temporada } = await supabase
        .from('temporadas')
        .select('id_n')
        .eq('serie_id', s.id_n)
        .order('numero_temporada', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (temporada) {
        const { data: ep } = await supabase
          .from('episodios')
          .select('id_n, titulo, arquivo, numero_episodio')
          .eq('temporada_id', temporada.id_n)
          .order('numero_episodio', { ascending: true })
          .limit(1)
          .maybeSingle();

        if (ep && ep.arquivo) {
          return {
            tipo: 'serie',
            titulo: `${s.titulo} - T01E${ep.numero_episodio || 1}`,
            url: ep.arquivo,
            href: `/series/${s.id_n}/assistir/${ep.id_n}`
          };
        }
      }
    }
  }

  return null;
}

async function tratar(req, parametros) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const anon =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const servico = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !anon) {
    return responder({ sucesso: false, erro: 'Supabase não configurado no servidor.' }, 500);
  }

  // Senha simples: se ALEXA_TV_TOKEN estiver definida, é obrigatória.
  const tokenEsperado = process.env.ALEXA_TV_TOKEN;
  if (tokenEsperado) {
    const recebido = req.headers.get('x-alexa-token') || parametros.token;
    if (recebido !== tokenEsperado) {
      return responder({ sucesso: false, erro: 'Não autorizado.' }, 401);
    }
  }

  const busca = String(parametros.titulo || parametros.filme || '').trim();
  const tipo = parametros.tipo === 'serie' || parametros.tipo === 'filme' ? parametros.tipo : null;
  if (!busca) {
    return responder({ sucesso: false, erro: 'Informe o nome do filme ou série (titulo).' }, 400);
  }

  const leitura = createClient(url, servico || anon, { auth: { persistSession: false } });

  try {
    const achado = await buscarConteudo(leitura, busca, tipo);
    if (!achado) {
      return responder(
        { sucesso: false, erro: `Nenhum conteúdo com link de vídeo encontrado para: ${busca}` },
        404
      );
    }

    // Grava o comando. Usa a service_role se existir (recomendado);
    // senão tenta com a anon (exige a policy de insert opcional do SQL).
    const escrita = createClient(url, servico || anon, { auth: { persistSession: false } });

    let { error } = await escrita.from('alexa_tv_comandos').insert({
      titulo: achado.titulo,
      url: achado.url,
      href: achado.href,
      tipo: achado.tipo
    });

    // Tabela já existia só com titulo/url? Tenta de novo só com o básico.
    if (error && (error.code === '42703' || error.code === 'PGRST204')) {
      ({ error } = await escrita
        .from('alexa_tv_comandos')
        .insert({ titulo: achado.titulo, url: achado.url }));
    }

    if (error) {
      return responder(
        { sucesso: false, erro: 'Não foi possível gravar o comando.', detalhe: error.message },
        500
      );
    }

    return responder({ sucesso: true, tipo: achado.tipo, titulo: achado.titulo, videoUrl: achado.url });
  } catch (err) {
    return responder({ sucesso: false, erro: 'Erro interno no servidor.', detalhe: err.message }, 500);
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET(req) {
  return tratar(req, Object.fromEntries(new URL(req.url).searchParams));
}

export async function POST(req) {
  let corpo = {};
  try {
    corpo = await req.json();
  } catch {
    // corpo vazio — usa só a query string
  }
  const query = Object.fromEntries(new URL(req.url).searchParams);
  return tratar(req, { ...query, ...corpo });
}
