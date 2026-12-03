# Documento de Requisitos

## 1. Visão Geral da Aplicação

**Nome da Aplicação**: Sistema PDV Lanchonete e Lava-Jato

**Descrição**: Sistema web integrado de ponto de venda, gestão operacional e financeira para lanchonetes e lava-jatos. O sistema dispõe de controle de acesso estrito baseado em papéis (RBAC), garantindo que cada operador acesse exclusivamente os módulos do seu setor, proteção ativa de rotas, PDV unificado, personalização visual de temas e cores da interface, gestão de comandas, serviços de lava-jato, financeiro e relatórios.

## 2. Usuários e Cenários de Uso

### 2.1 Perfis de Usuário (Roles)
- **Administrador (`admin`)**: Acesso irrestrito a todos os módulos, configurações de usuários, configurações visuais e do sistema, autorizações e relatórios consolidados.
- **Operador de Lava-Jato (`lavajato`)**: Acesso exclusivo ao módulo de Lava-Jato (Fila de Veículos, Serviços de Lavagem, Agendamentos e Gestão de Convênios/Frotas) e preferências visuais próprias.
- **Atendente/Operador de Lanchonete (`lanchonete`)**: Acesso exclusivo ao módulo de Lanchonete (Mesas, Comandas Mobile, KDS Cozinha, Tele-Entrega e Catálogo de Produtos) e preferências visuais próprias.
- **Operador de Caixa (`caixa`)**: Acesso ao terminal de PDV unificado, abertura/fechamento de turno, suprimento, sangria e recebimento de vendas/faturas.
- **Financeiro (`financeiro`)**: Acesso aos módulos de Contas a Pagar, Contas a Receber, Fluxo de Caixa, Crediário e Relatórios Financeiros.

### 2.2 Cenários de Uso Principais
- Usuário efetua login e é autenticado com base no perfil (`role`), sendo redirecionado à tela inicial do seu setor com o tema visual e esquema de cores previamente salvos aplicados automaticamente.
- Usuário altera a paleta de cores ou alterna entre modo claro e escuro através do menu de perfil ou painel de configurações, observando a mudança visual instantânea em toda a interface sem necessidade de recarregar a página.
- Menu lateral (sidebar) e dashboard renderizam estritamente os itens correspondentes ao perfil do usuário ativo.
- Tentativas de acesso direto digitando URLs restritas no navegador são interceptadas com bloqueio imediato e redirecionamento para a página permitida.
- Operador de lava-jato gerencia a fila e lança serviços sem interferência de telas da lanchonete ou financeiro.
- Atendente de lanchonete lança comandas e acompanha pedidos na cozinha.
- Administrador gerencia usuários, atribui papéis de acesso e ajusta parâmetros do sistema.

## 3. Estrutura de Páginas e Funcionalidades

### 3.1 Estrutura de Páginas

```
├── Autenticação
│   └── Login
├── Dashboard (Visão Condicional por Perfil)
├── PDV Unificado (Frente de Caixa)
│   ├── Terminal de Vendas e Cobrança
│   ├── Abertura e Fechamento de Turno
│   └── Suprimento e Sangria
├── Módulo Lanchonete
│   ├── Mesas
│   ├── Comandas Mobile
│   ├── KDS Cozinha
│   ├── Tele-Entrega
│   └── Catálogo de Produtos
├── Módulo Lava-Jato
│   ├── Fila de Veículos
│   ├── Serviços de Lava-Jato
│   ├── Agendamentos
│   └── Convênios e Frotas
├── Módulo Crediário
│   ├── Vendas a Prazo
│   └── Baixa de Parcelas
├── Módulo Financeiro
│   ├── Contas a Pagar
│   ├── Contas a Receber
│   └── Fluxo de Caixa
├── Central de Relatórios
│   ├── Relatório de Vendas
│   ├── Relatório de Fechamento de Caixa
│   ├── Relatório de Cancelamentos
│   ├── Relatório de Lava-Jato
│   ├── Relatório de Crediário
│   └── Relatório Financeiro e DRE
└── Configurações
    ├── Gestão de Usuários e Perfis (RBAC)
    ├── Personalização de Temas e Aparência
    └── Configurações de Impressão Térmica
```

### 3.2 Funcionalidades por Página

#### 3.2.1 Autenticação e Proteção de Rotas
- Login com credenciais individuais.
- Recuperação do perfil (`role`) e das preferências visuais do usuário.
- Direcionamento automático pós-login para o módulo autorizado.
- Interceptação e bloqueio de navegação manual para URLs não autorizadas.

#### 3.2.2 Dashboard Condicional e Cabeçalho Global
- Exibição de métricas e atalhos restritos ao perfil do usuário ativo.
- Cabeçalho global com menu de usuário contendo atalho rápido para alternância de tema (modo claro/escuro e seletor rápido de paleta de cores).

#### 3.2.3 PDV Unificado (Frente de Caixa)
- Abertura de turno com fundo de troco inicial.
- Registro de suprimentos e sangrias com justificativa.
- Cobrança de itens de lanchonete, serviços de lava-jato e quitação de crediário.
- Fechamento de turno e emissão de comprovante térmico (80mm e 58mm).

#### 3.2.4 Módulo Lanchonete
- Mesas: controle de status e encerramento de conta.
- Comandas Mobile: lançamento rápido de itens por comanda.
- KDS Cozinha: monitoramento de pedidos em tempo real.
- Tele-Entrega: registro de pedidos com taxa de entrega e endereço.
- Catálogo de Produtos: manutenção de itens e categorias.

#### 3.2.5 Módulo Lava-Jato
- Fila de Veículos: controle de entrada, placa, modelo e status de lavagem.
- Serviços de Lava-Jato: cadastro de tipos de serviço e preços.
- Agendamentos: agendamento de horários para veículos.
- Convênios e Frotas: gestão de empresas parceiras e frotas.

#### 3.2.6 Módulo Crediário
- Registro de vendas a prazo para clientes cadastrados.
- Controle de parcelas e realização de baixas com recibo.

#### 3.2.7 Módulo Financeiro
- Contas a Pagar: registro e liquidação de despesas.
- Contas a Receber: controle de créditos e recebimentos pendentes.
- Fluxo de Caixa: visualização consolidada de entradas, saídas e saldo.

#### 3.2.8 Central de Relatórios
- Relatórios operacionais e financeiros filtrados por período:
  - Vendas;
  - Fechamento de Caixa;
  - Cancelamentos e Estornos com justificativa;
  - Lava-Jato;
  - Crediário;
  - Financeiro e DRE Gerencial.
- Exportação de dados para PDF e Excel (.xlsx).

#### 3.2.9 Configurações do Sistema
- **Gestão de Usuários e Perfis (RBAC)**: Cadastro e edição de usuários com perfil obrigatório (`admin`, `lavajato`, `lanchonete`, `caixa`, `financeiro`).
- **Personalização de Temas e Aparência**:
  - Seleção entre modo Claro e modo Escuro.
  - Escolha entre paletas de cores de destaque pré-definidas para a interface.
  - Pré-visualização e aplicação imediata na interface sem necessidade de recarregar a página.
  - Armazenamento persistente da preferência visual do usuário.
- **Configurações de Impressão Térmica**: Definição do formato padrão (80mm ou 58mm).

## 4. Regras de Negócio e Lógica

### 4.1 Controle de Acesso Baseado em Papéis (RBAC)
- Cada usuário possui um único perfil ativo (`admin`, `lavajato`, `lanchonete`, `caixa`, `financeiro`).
- Perfis visualizam estritamente os módulos autorizados no menu lateral e rotas protegidas.
- Tentativas de acesso direto a rotas não permitidas são bloqueadas imediatamente, redirecionando o usuário à sua área permitida.

### 4.2 Gestão e Persistência de Temas e Cores
- O sistema disponibiliza suporte completo aos modos Claro e Escuro, além de uma seleção de paletas de cores pré-configuradas.
- A alteração do tema ou da cor de destaque deve ser aplicada em tempo real em todos os componentes da interface, sem recarregamento da página (sem refresh).
- A preferência visual selecionada é gravada de forma persistente, permanecendo ativa entre trocas de página e entre diferentes sessões de login do usuário.

### 4.3 Autorização de Cancelamentos e Estornos
- O cancelamento de itens, comandas ou vendas fechadas exige validação de credencial de administrador e justificativa obrigatória, gerando registro para auditoria.

### 4.4 Impressão Térmica
- Recibos e cupons adaptam o layout conforme a largura configurada (80mm ou 58mm).

## 5. Situações Excepcionais e de Contorno

| Situação | Tratamento |
|---|---|
| Usuário do Lava-Jato tenta acessar rota restrita (ex: `/cozinha` ou `/relatorios`) via digitação de URL | O sistema intercepta o acesso, bloqueia a renderização da página, emite aviso de permissão negada e redireciona para a tela inicial do Lava-Jato |
| Usuário da Lanchonete tenta acessar rota restrita (ex: `/lava-jato` ou `/usuarios`) via URL | O sistema intercepta, bloqueia o acesso e redireciona para a tela inicial da Lanchonete com alerta amigável |
| Usuário altera o tema/cor e atualiza o navegador ou faz novo login | O sistema carrega e aplica automaticamente a última preferência visual salva sem reverter ao padrão |
| Usuário sem permissão tenta acionar operação de cancelamento no PDV | O sistema solicita autenticação de Administrador para liberação da ação |
| Tentativa de registrar venda no PDV com o caixa fechado | O sistema bloqueia a venda e solicita a abertura de turno com fundo de troco |
| Lançamento de sangria com valor superior ao disponível em dinheiro no caixa | O sistema impede a operação e exibe alerta de saldo físico insuficiente |

## 6. Critérios de Aceitação

1. O administrador cadastra usuários associando obrigatoriamente um perfil de acesso (`admin`, `lavajato`, `lanchonete`, `caixa`, `financeiro`).
2. Ao efetuar login com perfil `lavajato` ou `lanchonete`, o menu lateral e o dashboard exibem unicamente opções e métricas autorizadas para o setor correspondente, ocultando os demais módulos.
3. Ao digitar manualmente no navegador uma URL não autorizada para o seu perfil, o usuário é bloqueado e redirecionado para a página do seu setor com mensagem de restrição.
4. O usuário seleciona uma nova paleta de cores ou alterna entre modo claro e escuro nas Configurações ou no menu de usuário, e a interface atualiza visualmente de forma instantânea sem recarregar a página.
5. O tema e a paleta de cores escolhidos pelo usuário permanecem salvos e são aplicados automaticamente ao navegar entre páginas e em novos logins.
6. O operador de caixa realiza abertura/fechamento de turno, vendas e emissão de comprovantes térmicos no PDV Unificado.
7. Cancelamentos de itens ou comandas exigem autenticação de administrador com registro de justificativa na auditoria.

## 7. Funcionalidades Não Implementadas Nesta Versão

- Criação de paletas de cores personalizadas personalizadas via seletor hexadecimal livre (apenas paletas pré-definidas)
- Emissão fiscal direta integrada com SEFAZ (NFC-e / NF-e)
- Reconhecimento automático de placas por câmeras (OCR/LPR)
- Portal de autoatendimento online para clientes finais
- Conciliação bancária automatizada por arquivo OFX