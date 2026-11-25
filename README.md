# MARROW — Analog Focus & Time Ledger

<div align="center">

```
  ███    ███   █████   ██████   ██████   ██████  ██     ██
  ████  ████  ██   ██  ██   ██  ██   ██  ██   ██ ██     ██
  ██ ████ ██  ███████  ██████   ██████   ██   ██ ██  █  ██
  ██  ██  ██  ██   ██  ██   ██  ██   ██  ██   ██ ██ ███ ██
  ██      ██  ██   ██  ██   ██  ██   ██  ██████   ███ ███
```

### *"Sua atenção é o osso. Não entregue aos algoritmos."*

**Gerenciador desktop de tempo consciente e anti-distração para criadores, programadores e pesquisadores.**  
Construído com a estética **Analog Brutalism**: caderno milimetrado, blocos de tinta floresta e terracota, sombras mecânicas duras e washi tapes táteis.

[![Tauri 2](https://img.shields.io/badge/Tauri-2.0-24C8DB?style=flat-square&logo=tauri&logoColor=white)](https://tauri.app)
[![Svelte 5](https://img.shields.io/badge/Svelte-5-FF3E00?style=flat-square&logo=svelte&logoColor=white)](https://svelte.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white)](https://tailwindcss.com)
[![SQLite](https://img.shields.io/badge/SQLite-Local_Storage-003B57?style=flat-square&logo=sqlite&logoColor=white)](https://sqlite.org)
[![Privacy 100% Local](https://img.shields.io/badge/Privacidade-100%25_Offline-0d3721?style=flat-square)](#)

</div>

---

## 📸 Demonstração do Design

### 1. Painel de Concentração (Expanded Bento Hub)
Visão expandida monumental para planejamento de ciclo, disparo de blocos deliberados e acompanhamento do saldo de energia diária.

No Hub desktop, a lista de metas e marcos e a coluna central rolam separadamente quando necessário, mantendo as ações principais acessíveis em viewports como 1366×768.

![Painel de Concentração Analog Brutalism](marrow_design/stitch_design_system_foundation/marrow_painel_de_concentra_o_analog_brutalism/screen.png)

### 2. Concentração em janela única

O Hub e a tela de concentração compartilham a mesma sessão. Voltar ao Hub preserva o foco acumulado e permite controlar o bloco pela janela principal.

---

## ⚡ Pilares & Funcionalidades

### 🎯 1. Sistema de Metas por Ciclo
- **Fixas Diárias:** Hábitos recorrentes que renovam seu progresso todo dia às 00:00 (ex: 1h 30m de código).
- **Só Hoje (Pontuais):** Metas focadas para entregas do dia corrente.
- **Ciclo Semanal / Longo Prazo:** Entregas acumulativas acompanhadas em blocos maiores.
- **Vínculo Estrito por Sessão:** Cada bloco de foco alimenta a meta correspondente em tempo real.

### 🗂️ 2. Categorias de Trabalho & Sub-atividades
- **Categorias Padrão:** `JOURNAL`, `CÓDIGO & DEV`, `ESCRITA & ZINE` e `ESTUDO & LEITURA`.
- **Sub-atividades Dinâmicas:** Adicione sub-tarefas inline durante o próprio disparo (ex: *Refatoração*, *Brain Dump*, *Edição de Zine*).
- **Novas Categorias Customizáveis:** Crie novos territórios com ícones expressivos e cores terrosas.

### 🛡️ 3. Escudo do Ganso & Feedback Sonoro [HONK!]
- **Barreira Mental Anti-Feed:** Bloqueio simbólico de distrações superficiais (Reels, feeds infinitos, algoritmos preditivos).
- **Síntese Web Audio API:** Efeitos sonoros mecânicos gerados via sintetizador nativo sem arquivos de áudio pesados.

### 📐 4. Design System: Analog Brutalism
- **Tipografia Universal:** Todo o sistema de tipos (títulos, corpo, botões e telemetria) utiliza **Clash Display**.
- **Tato Analógico:** Textura de papel milimetrado 24x24px (`.grid-paper`), bordas stamp pretas de 1.5px e 2px, sombras duras sem desfoque (`.brutal-shadow`) e clipes de washi tape com micro-rotações.
- **Sensação Mecânica:** Botões que rebaixam fisicamente ao clique (`.btn-press`), simulando chaves de linotipo e teclas industriais.

### 🔒 5. Privacidade Absoluta & Particionamento Local
- **100% Local & Offline:** Nenhum dado sai do seu computador. Os registros são guardados em banco SQLite estruturado nativo via plugin Tauri.
- **Particionamento por Fuso Horário Local:** O dia vira estritamente às 00:00 do fuso horário da máquina, evitando bugs de virada antecipada presentes em ferramentas com UTC puro.

---

## 🛠️ Stack Tecnológica

| Camada | Tecnologia | Propósito |
| :--- | :--- | :--- |
| **Shell Desktop** | [Tauri 2](https://tauri.app) (Rust) | Runtime nativo Windows leve e seguro |
| **UI Framework** | [Svelte 5](https://svelte.dev) | Reatividade cirúrgica sem overhead de Virtual DOM |
| **Tooling & Build** | [Vite](https://vitejs.dev) + [TypeScript](https://www.typescriptlang.org) | Compilação ultrarrápida e tipagem estrita |
| **Estilos** | [Tailwind CSS](https://tailwindcss.com) | Design tokens do Analog Brutalism |
| **Tipografia** | [Clash Display](https://www.fontshare.com/fonts/clash-display) | Identidade modernist zine editorial |
| **Ícones** | [Material Symbols Outlined](https://fonts.google.com/icons) | Iconografia limpa com peso configurável |
| **Banco Local** | SQLite (`@tauri-apps/plugin-sql`) | Armazenamento relacional estruturado e resiliente |
| **Testes** | [Vitest](https://vitest.dev) | TDD rigoroso para domínio, repositórios e stores |

---

## 🚀 Como Executar

### Pré-requisitos
- **Node.js** (v18+) e **pnpm** instalados.
- **Rust & Cargo** instalados (para compilar com Tauri). Veja o guia de setup em [tauri.app/start](https://tauri.app/start).

### Instalação

```bash
# Clone o repositório
git clone https://github.com/seu-usuario/marrow.git
cd marrow

# Instale as dependências
pnpm install
```

### Desenvolvimento

```bash
# Executar o frontend + Tauri Desktop em modo de desenvolvimento
pnpm tauri dev

# Ou apenas o servidor Vite (navegador)
pnpm dev
```

### Exploração de sessões, Hub e planejamento

Com Ubuntu no WSL configurado, rode `pnpm test:bombadil` para validar o ambiente. As suítes de domínio exercitam ações na interface, conferem o estado salvo no navegador e falham quando uma transição obrigatória fica pendente. Os comandos das sete execuções, a instalação do Chrome e as instruções para investigar um trace estão no [guia do Bombadil](bombadil/README.md).

### Testes & Qualidade de Código

```bash
# Rodar todos os testes unitários (TDD)
pnpm test

# Executar checagem de tipos estrita (Svelte + TypeScript)
pnpm check

# Rodar testes de navegador do Hub
pnpm test:e2e

# Build de produção do frontend
pnpm build

# Build do executável instalador Windows (.msi / .exe)
pnpm tauri build
```

Para executar os testes de navegador em um worktree separado, defina `MARROW_E2E_PORT` para uma porta livre. Por exemplo, no PowerShell: `$env:MARROW_E2E_PORT = '1441'; pnpm test:e2e`.

---

## 📚 Documentação Técnica

- [Arquitetura do Sistema](docs/architecture.md)
- [Especificação: Hub](docs/specs/hub.md)
- [Especificação: Domínio de Sessões & SQLite](docs/specs/sessions.md)
- [Especificação: Categorias de Trabalho](docs/specs/categories.md)
- [Especificação: Sistema de Metas](docs/specs/goals.md)
- [ADRs (Registros de Decisões Arquiteturais)](docs/adr/)
- [Diretrizes de Agentes e Workflow](AGENTS.md)

---

<div align="center">
  <sub>Marrow • Feito para quem protege o próprio foco • 100% Local</sub>
</div>
