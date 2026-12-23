-- MELHORIAS-13: o player consulta a fila video_revisao para avisar "indisponível/formato incompatível"
-- em vez de mostrar tela preta. Só leitura, só itens não ignorados, só usuários logados.
drop policy if exists "video_revisao: logados leem" on public.video_revisao;
create policy "video_revisao: logados leem" on public.video_revisao
  for select to authenticated using (not ignorado);
grant select on public.video_revisao to authenticated;
-- Para liberar um título depois de consertar o arquivo:
--   update video_revisao set ignorado = true where tipo = 'episodio' and ref_id = '5635';
