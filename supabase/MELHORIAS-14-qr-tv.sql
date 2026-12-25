-- MELHORIAS-14: a TV (sem login) precisa consultar o código do QR. Corrige o login por QR code travado.
grant execute on function public.resgatar_vinculo(text) to anon, authenticated;
