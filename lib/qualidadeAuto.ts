// Decide a qualidade de vídeo pela velocidade medida (Mbps). Os originais têm de ~4 a ~12 Mbps de vídeo, então só vale a pena
// o original com muita folga. Cada versão econômica precisa de: 720p ~2,5 Mbps, 480p ~1,2 Mbps, leve ~0,6 Mbps.
export type NivelAuto = '' | 'media' | 'economica' | 'minima';

export function nivelPorVelocidade(mbps: number, opcoes?: { economiaDados?: boolean; tipo?: string }): NivelAuto {
  let n: NivelAuto = mbps >= 20 ? '' : mbps >= 5 ? 'media' : mbps >= 2.5 ? 'economica' : 'minima';
  const ordem: NivelAuto[] = ['', 'media', 'economica', 'minima'];
  const limitar = (teto: NivelAuto) => { if (ordem.indexOf(n) < ordem.indexOf(teto)) n = teto; };
  if (opcoes?.economiaDados) limitar('economica'); // "Economia de dados" do aparelho ligada: nunca o original
  if (opcoes?.tipo === 'slow-2g' || opcoes?.tipo === '2g') limitar('minima');
  else if (opcoes?.tipo === '3g') limitar('economica');
  return n;
}
