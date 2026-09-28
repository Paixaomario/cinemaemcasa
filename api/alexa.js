import { createClient } from '@supabase/supabase-js';

// URL do seu projeto Supabase
const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://ebbuobnltsrvqxayrulk.supabase.co';

// Chave pública/anon do Supabase
const supabaseKey = process.env.SUPABASE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

export default async function handler(req, res) {
  // Permite acesso externo (CORS)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');

  const { filme } = req.query;

  if (!filme) {
    return res.status(400).json({ erro: 'Por favor, informe o nome do filme ou série.' });
  }

  const busca = filme.trim();

  try {
    // 1. PRIMEIRA TENTATIVA: Buscar na tabela 'cinema' (Filmes)
    const { data: filmeEncontrado, error: erroFilme } = await supabase
      .from('cinema')
      .select('titulo, url')
      .ilike('titulo', `%${busca}%`)
      .limit(1)
      .maybeSingle();

    if (erroFilme) {
      console.error('Erro na busca de filmes:', erroFilme);
    }

    if (filmeEncontrado && filmeEncontrado.url) {
      return res.status(200).json({
        sucesso: true,
        tipo: 'filme',
        titulo: filmeEncontrado.titulo,
        videoUrl: filmeEncontrado.url
      });
    }

    // 2. SEGUNDA TENTATIVA: Buscar na tabela 'series' (Séries)
    const { data: serieEncontrada, error: erroSerie } = await supabase
      .from('series')
      .select('id_n, titulo')
      .ilike('titulo', `%${busca}%`)
      .limit(1)
      .maybeSingle();

    if (erroSerie) {
      console.error('Erro na busca de séries:', erroSerie);
    }

    if (serieEncontrada) {
      // Busca a primeira temporada dessa série
      const { data: tempEncontrada } = await supabase
        .from('temporadas')
        .select('id_n')
        .eq('serie_id', serieEncontrada.id_n)
        .order('numero_temporada', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (tempEncontrada) {
        // Busca o 1º episódio (Episódio 1, Temporada 1)
        const { data: epEncontrado } = await supabase
          .from('episodios')
          .select('titulo, arquivo, numero_episodio')
          .eq('temporada_id', tempEncontrada.id_n)
          .order('numero_episodio', { ascending: true })
          .limit(1)
          .maybeSingle();

        if (epEncontrado && epEncontrado.arquivo) {
          const tituloExibicao = `${serieEncontrada.titulo} - T01E${epEncontrado.numero_episodio || 1}`;
          return res.status(200).json({
            sucesso: true,
            tipo: 'serie',
            titulo: tituloExibicao,
            videoUrl: epEncontrado.arquivo
          });
        }
      }
    }

    // 3. Caso não encontre em nenhuma das duas tabelas
    return res.status(404).json({ 
      erro: `Nenhum conteúdo com link de vídeo foi encontrado para: ${busca}` 
    });

  } catch (err) {
    return res.status(500).json({ erro: 'Erro interno no servidor.', detalhe: err.message });
  }
}