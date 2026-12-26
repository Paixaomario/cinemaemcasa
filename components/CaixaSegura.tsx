'use client';

import { Component, type ReactNode } from 'react';
import { registrarErroCliente } from '@/lib/erroCliente';

// Caixa de segurança: se um componente "de enfeite" do layout (menu, sino, avisos...) falhar,
// ele some em silêncio e o resto do site continua funcionando — em vez da tela "Algo deu errado".
// O erro é registrado (tabela erros_cliente) para ser corrigido depois.
export class CaixaSegura extends Component<{ nome: string; children: ReactNode }, { falhou: boolean }> {
  state = { falhou: false };
  static getDerivedStateFromError() { return { falhou: true }; }
  componentDidCatch(erro: unknown) { registrarErroCliente('layout:' + this.props.nome, erro); }
  render() { return this.state.falhou ? null : this.props.children; }
}
