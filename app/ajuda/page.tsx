// Guia de uso para a família: instalar e usar em cada aparelho.
const GUIAS: { titulo: string; icone: string; passos: string[] }[] = [
  { titulo: 'iPhone / iPad (Safari)', icone: '📱', passos: ['Abra o endereço do Cinema em Casa no Safari (não no Chrome).', 'Toque no botão Compartilhar (quadrado com seta para cima).', 'Escolha “Adicionar à Tela de Início” e toque em Adicionar.', 'Abra pelo ícone novo. Para receber avisos de novidades, ative em Perfis → “Avisar neste aparelho”.'] },
  { titulo: 'Android (Chrome)', icone: '🤖', passos: ['Abra o endereço no Chrome e entre na sua conta.', 'Toque em “Instalar” no aviso que aparece (ou menu ⋮ → Instalar aplicativo).', 'Abra pelo ícone na tela inicial.', 'Permita as notificações quando o celular perguntar, para saber o que chegou de novo.'] },
  { titulo: 'Computador (Chrome ou Edge)', icone: '💻', passos: ['Abra o site e entre na conta.', 'Clique no ícone de instalar na barra de endereço (ou ⋮ → Instalar Cinema em Casa).', 'O app abre em janela própria, como um programa.', 'Firefox no computador não instala apps; use Chrome ou Edge.'] },
  { titulo: 'TV LG (webOS)', icone: '📺', passos: ['Abra o aplicativo Cinema em Casa instalado na TV.', 'Entre com e-mail e senha, ou use a opção de vincular a TV pelo celular.', 'Navegue com as setas e OK do controle; “Voltar” sai do menu ou do vídeo.', 'Dica: abra /controle no celular para usá-lo como controle remoto.'] },
  { titulo: 'Dicas para todos', icone: '⭐', passos: ['“Minha lista” guarda o que você quer ver; dá para compartilhá-la por link.', '“Continuar assistindo” fica igual em todos os seus aparelhos.', 'Vídeo travou? Menu ⚙ do player → “Meu vídeo travou”.', 'Texto pequeno? Perfis → “Tamanho do texto neste aparelho”.'] }
];

export default function AjudaPage() {
  return (
    <div className="px-5 md:px-10 pt-10 pb-28 max-w-3xl">
      <h1 className="text-[clamp(1.5rem,2.4vw,3rem)] font-heading font-bold mb-1">Como instalar e usar</h1>
      <p className="text-white/60 mb-6">Passo a passo para cada aparelho da casa.</p>
      <div className="flex flex-col gap-4">
        {GUIAS.map((g) => (
          <section key={g.titulo} className="bg-panel rounded-card p-4 border border-white/10">
            <h2 className="text-[1.125rem] font-bold mb-2"><span aria-hidden="true">{g.icone} </span>{g.titulo}</h2>
            <ol className="list-decimal pl-5 space-y-1 text-white/85 text-[0.9375rem]">
              {g.passos.map((p) => <li key={p}>{p}</li>)}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}
