# Documento de Requisitos

## 1. Visão Geral da Aplicação

**Nome da Aplicação**: Sistema PDV Lanchonete e Lava-Jato

**Descrição**: Sistema web integrado de ponto de venda, gestão operacional e financeira para lanchonetes e lava-jatos. O sistema dispõe de controle de acesso estrito baseado em papéis (RBAC), garantindo que cada operador acesse exclusivamente os módulos, menus e indicadores do seu respectivo setor, com proteção ativa de rotas, PDV unificado, gestão de comandas e mesas, controle de serviços e frotas de lava-jato, financeiro e relatórios.

## 2. Usuários e Cenários de Uso

### 2.1 Perfis de Usuário (Roles)
- **Administrador (`admin`)**: Acesso irrestrito a todos os módulos, configurações de usuários e perfis, autorizações de cancelamentos e relatórios consolidados.
- **Operador de Lava-Jato (`lavajato`)**: Acesso exclusivo ao módulo de Lava-Jato (Fila de Veículos, Serviços de Lavagem, Agendamentos e Gestão de Convênios/Frotas), sem visibilidade de lanchonete, crediário, relatórios gerais ou administração.
- **Atendente/Operador de Lanchonete (`lanchonete`)**: Acesso exclusivo ao módulo de Lanchonete (Mesas, Comandas Mobile, KDS Cozinha, Tele-Entrega e Catálogo de Produtos), sem visibilidade de lava-jato ou administração.
- **Operador de Caixa (`caixa`)**: Acesso ao terminal de PDV unificado, abertura/fechamento de turno, suprimento, sangria e recebimento de vendas/faturas.
- **Financeiro (`financeiro`)**: Acesso aos módulos de Contas a Pagar, Contas a Receber, Fluxo de Caixa, Crediário e Relatórios Financeiros.

### 2.2 Cenários de Uso Principais
- Usuário efetua login e é autenticado com base no perfil (`role`) gravado em seu cadastro, sendo redirecionado diretamente à tela inicial do seu setor.
- Menu lateral (sidebar) e dashboard renderizam estritamente os itens, atalhos e indicadores correspondentes ao perfil do usuário ativo, ocultando integralmente opções de setores não autorizados.
- Tentativas de acesso direto digitando a URL de telas restritas no navegador são interceptadas com bloqueio imediato, exibição de mensagem informativa e redirecionamento para a página permitida do perfil.
- Operador de lava-jato visualiza a fila e lança serviços executados sem interferência de telas da lanchonete ou financeiro.
- Atendente de lanchonete lança comandas e acompanha pedidos na cozinha sem acesso a ferramentas de lava-jato.
- Administrador gerencia usuários, atribui papéis de acesso e consulta visões consolidadas do negócio.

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
    └── Configurações de Impressão Térmica
```

### 3.2 Funcionalidades por Página

#### 3.2.1 Autenticação e Proteção de Rotas
- Login corporativo com credenciais individuais.
- Recuperação do papel (`role`) associado ao usuário na base de dados.
- Direcionamento automático pós-login para o módulo autorizado.
- Guarda de rotas no front-end e validação nas requisições, impedindo navegação manual para URLs não autorizadas.

#### 3.2.2 Dashboard Condicional
- Exibição de métricas e cartões de atalho restritos ao setor do usuário logado:
  - Perfil `admin`: visão geral de vendas, movimentação do lava-jato, financeiro e atalhos globais.
  - Perfil `lavajato`: fila atual de veículos, serviços em andamento e lavagens concluídas no dia.
  - Perfil `lanchonete`: mesas ocupadas, comandas abertas, pedidos pendentes no KDS e entregas.
  - Perfil `caixa`: status do turno, total recebido e pendências de fechamento.
  - Perfil `financeiro`: totais a pagar e a receber do dia/mês e saldo consolidado.

#### 3.2.3 PDV Unificado (Frente de Caixa)
- Abertura de turno com valor inicial de fundo de troco.
- Registro de entradas (suprimento) e retiradas (sangria) com justificativa.
- Cobrança de itens de lanchonete, serviços avulsos de lava-jato e liquidação de convênios/crediário.
- Fechamento de turno com apuração de formas de pagamento e emissão de comprovante térmico (80mm e 58mm).

#### 3.2.4 Módulo Lanchonete
- Mesas: visualização e alteração de status (livre, ocupada, reservada) e fechamento de conta.
- Comandas Mobile: inclusão ágil de produtos por comanda com envio para preparo.
- KDS Cozinha: monitoramento visual de pedidos pendentes, em preparo e finalizados.
- Tele-Entrega: lançamento de pedidos para entrega com taxa e dados do destinatário.
- Catálogo de Produtos: consulta e manutenção de itens e categorias da lanchonete.

#### 3.2.5 Módulo Lava-Jato
- Fila de Veículos: registro de entrada (placa, modelo, tipo de lavagem) e atualização de status operacional.
- Serviços de Lava-Jato: cadastro de serviços e precificação.
- Agendamentos: marcação e controle de horários de atendimento de veículos.
- Convênios e Frotas: cadastro de empresas e veículos conveniados, lançamento de lavagens vinculadas e exportação/importação de planilhas.

#### 3.2.6 Módulo Crediário
- Registro de vendas a prazo para clientes cadastrados.
- Controle de vencimento de parcelas e realização de baixas com recibo.

#### 3.2.7 Módulo Financeiro
- Contas a Pagar: registro e liquidação de despesas e compras de fornecedores.
- Contas a Receber: controle de créditos previstos e recebimentos pendentes.
- Fluxo de Caixa: visualização consolidada de entradas, saídas e resultado operacional.

#### 3.2.8 Central de Relatórios
- Relatórios especializados com filtros por período e status:
  - Vendas (por operador e modalidade);
  - Fechamento de Caixa;
  - Cancelamentos e Estornos com auditoria de justificativas;
  - Lava-Jato (produtividade e veículos atendidos);
  - Crediário (inadimplência e recebíveis);
  - Financeiro e DRE Gerencial.
- Exportação de dados para PDF e Excel (.xlsx).

#### 3.2.9 Configurações do Sistema e Gestão de Usuários (RBAC)
- Cadastro e edição de usuários com definição de perfil obrigatório (`admin`, `lavajato`, `lanchonete`, `caixa`, `financeiro`).
- Configuração do formato padrão de impressão térmica (80mm ou 58mm).

## 4. Regras de Negócio e Lógica

### 4.1 Controle de Acesso Baseado em Papéis (RBAC)
- Cada usuário possui um único perfil ativo (`role`) registrado no banco de dados (`admin`, `lavajato`, `lanchonete`, `caixa`, `financeiro`).
- Usuário com role `lavajato` visualiza no menu lateral e acessa estritamente: Fila Lava-Jato, Serviços, Agendamentos e Convênios/Frotas. Os menus e telas de Lanchonete, Crediário, Financeiro, Relatórios e Configurações permanecem totalmente ocultos e inacessíveis.
- Usuário com role `lanchonete` visualiza e acessa estritamente: Mesas, Comandas Mobile, KDS Cozinha, Tele-Entrega e Catálogo de Produtos. Telas de Lava-Jato, Financeiro, Crediário, Relatórios e Configurações permanecem ocultas e inacessíveis.
- Usuário com role `caixa` acessa unicamente o PDV Unificado, Abertura/Fechamento de Caixa e Relatório de Caixa.
- Usuário com role `financeiro` acessa Contas a Pagar, Contas a Receber, Fluxo de Caixa, Crediário e Relatórios Financeiros.
- Usuário com role `admin` possui permissão irrestrita sobre todas as telas, menus e operações do sistema.
- Tentativas de acesso direto via digitação de URL não autorizada no navegador devem ser interceptadas, bloqueando a exibição da tela e redirecionando o usuário à sua área permitida com notificação amigável de acesso restrito.

### 4.2 Autorização de Cancelamentos e Estornos
- O cancelamento de itens lançados, comandas ou vendas fechadas exige validação de credencial de administrador e preenchimento obrigatório de justificativa.
- Todo cancelamento gera registro auditável consultável no relatório de cancelamentos.

### 4.3 Impressão Térmica
- Recibos e cupons adaptam o layout automaticamente conforme a largura configurada (80mm ou 58mm).

## 5. Situações Excepcionais e de Contorno

| Situação | Tratamento |
|---|---|
| Usuário do Lava-Jato tenta acessar rota restrita (ex: `/cozinha` ou `/relatorios`) via digitação de URL | O sistema intercepta o acesso, bloqueia a renderização da página, emite aviso de permissão negada e redireciona para a tela inicial do Lava-Jato |
| Usuário da Lanchonete tenta acessar rota restrita (ex: `/lava-jato` ou `/usuarios`) via URL | O sistema intercepta, bloqueia o acesso e redireciona para a tela inicial da Lanchonete com alerta amigável |
| Usuário sem permissão tenta acionar operação de cancelamento no PDV | O sistema solicita autenticação de Administrador para liberação da ação |
| Tentativa de registrar venda no PDV com o caixa fechado | O sistema bloqueia a venda e solicita a abertura de turno com fundo de troco |
| Lançamento de sangria com valor superior ao disponível em dinheiro no caixa | O sistema impede a operação e exibe alerta de saldo físico insuficiente |

## 6. Critérios de Aceitação

1. O administrador cadastra usuários associando obrigatoriamente um perfil de acesso (`admin`, `lavajato`, `lanchonete`, `caixa`, `financeiro`).
2. Ao efetuar login com perfil `lavajato`, o menu lateral e o dashboard exibem unicamente opções e métricas de Lava-Jato (Fila, Serviços, Agendamentos, Convênios), ocultando todos os demais módulos.
3. Ao efetuar login com perfil `lanchonete`, o menu lateral e o dashboard exibem unicamente opções e métricas de Lanchonete (Mesas, Comandas, KDS, Tele-Entrega, Produtos), ocultando os demais módulos.
4. Ao digitar manualmente no navegador uma URL não autorizada para o seu perfil, o usuário é bloqueado e redirecionado para a página do seu setor com mensagem amigável de restrição.
5. O usuário com perfil `admin` acessa todas as telas, menus, configurações e relatórios sem restrições de navegação.
6. O operador de caixa realiza abertura/fechamento de turno, vendas e emissão de comprovantes térmicos no PDV Unificado.
7. Cancelamentos de itens ou comandas exigem autenticação de administrador com registro de justificativa na auditoria.

## 7. Funcionalidades Não Implementadas Nesta Versão

- Emissão fiscal direta integrada com SEFAZ (NFC-e / NF-e)
- Reconhecimento automático de placas por câmeras (OCR/LPR)
- Portal de autoatendimento online para clientes finais
- Conciliação bancária automatizada por arquivo OFX