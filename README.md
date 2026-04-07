# ⚙️ OficinaPro

Sistema completo de gestão para oficinas mecânicas — controle de ordens de serviço, agendamentos, clientes, veículos, financeiro e integração com WhatsApp.

---

## Visão Geral

O OficinaPro é uma aplicação full-stack dividida em dois repositórios:

| Repositório | Stack | Deploy |
|---|---|---|
| `oficina-pro-backend` | Node.js · Express · TypeScript · Prisma · PostgreSQL | Render |
| `oficina-pro-frontend` | React · TypeScript · Vite · PWA | Vercel |

---

## Funcionalidades

### Operacional
- **Ordens de Serviço** — criação, edição, controle de status com fluxo validado (Orçamento → Aprovado → Em Manutenção → Aguardando Peça → Finalizado → Entregue)
- **Agendamentos** — página pública de agendamento online com seleção de horários disponíveis e autocomplete de CEP
- **Log de auditoria** — histórico completo de todas as alterações em cada OS (status, serviços, peças, pagamentos, envios de WhatsApp)

### Cadastros
- Clientes, veículos e mecânicos
- Catálogo de serviços com preços e tempo estimado
- Catálogo de peças com estoque mínimo

### Financeiro
- Registro de pagamentos por OS (Pix, cartão, dinheiro, parcelado, etc.)
- Dashboard com KPIs: OS abertas, faturamento do mês, a receber, clientes
- Relatórios de receita com gráfico dos últimos 6 meses

### Aprovação de Orçamento via WhatsApp
- Botão na OS gera link único com validade de 48h
- Cliente recebe mensagem e aprova ou recusa pelo celular sem precisar de login
- Resultado registrado automaticamente no log de auditoria

### WhatsApp (Z-API)
- Novo agendamento → confirmação automática para o cliente
- Novo agendamento → alerta interno para a oficina
- Orçamento pronto → link de aprovação para o cliente
- Veículo finalizado → notificação de retirada para o cliente

### Interface
- Tema claro / escuro com persistência
- 5 cores de destaque configuráveis
- Atalhos de teclado (`N` nova OS · `/` busca · `ESC` fechar · `Alt+D/O/C/V` navegação)
- PWA instalável em Android e iOS
- Layout responsivo (mobile / tablet / desktop)
- PDF de orçamento gerado no browser (vetorial, sem servidor)

### Controle de Acesso
- Três perfis: **Proprietário**, **Mecânico**, **Recepcionista**
- Rotas e menus filtrados por perfil
- Usuários ocultos (flag `isHidden`) para contas de desenvolvimento

---

## Estrutura do Projeto

```
oficina-pro/
├── backend/
│   ├── prisma/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── routes/
│   │   │   ├── appointments.ts
│   │   │   ├── approval.ts        ← aprovação pública via WhatsApp
│   │   │   ├── auth.ts
│   │   │   ├── catalog.ts
│   │   │   ├── clients.ts
│   │   │   ├── dashboard.ts
│   │   │   ├── mechanics.ts
│   │   │   ├── parts.ts
│   │   │   ├── payments.ts
│   │   │   ├── profile.ts
│   │   │   ├── reports.ts
│   │   │   ├── schedule.ts
│   │   │   ├── serviceOrders.ts
│   │   │   ├── users.ts
│   │   │   └── vehicles.ts
│   │   ├── services/
│   │   │   └── whatsapp.ts        ← integração Z-API
│   │   ├── middleware/
│   │   │   └── auth.ts
│   │   ├── prisma/
│   │   │   └── client.ts
│   │   └── index.ts
│   ├── .env.example
│   └── package.json
│
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── Layout.tsx
    │   │   ├── OSAuditTimeline.tsx
    │   │   └── OSFormModal.tsx
    │   ├── hooks/
    │   │   ├── useAuth.tsx
    │   │   ├── useKeyboardShortcuts.tsx
    │   │   └── useTheme.tsx
    │   ├── lib/
    │   │   ├── api.ts
    │   │   └── pdfGenerator.ts    ← PDF vetorial com jsPDF
    │   ├── pages/
    │   │   ├── ApprovalPage.tsx   ← página pública de aprovação
    │   │   ├── AppointmentsList.tsx
    │   │   ├── Catalog.tsx
    │   │   ├── Clients.tsx
    │   │   ├── Dashboard.tsx
    │   │   ├── Financial.tsx
    │   │   ├── Login.tsx
    │   │   ├── Mechanics.tsx
    │   │   ├── OSDetail.tsx
    │   │   ├── OSList.tsx
    │   │   ├── Profile.tsx
    │   │   ├── PublicBooking.tsx
    │   │   ├── Reports.tsx
    │   │   ├── ScheduleConfig.tsx
    │   │   ├── UsersManagement.tsx
    │   │   ├── VehicleHistory.tsx
    │   │   └── Vehicles.tsx
    │   ├── App.tsx
    │   ├── index.css
    │   └── main.tsx
    └── package.json
```

---

## Pré-requisitos

- Node.js 18+
- PostgreSQL (recomendado: [Neon](https://neon.tech) — serverless, gratuito)
- Conta Z-API para WhatsApp (opcional, R$29/mês)

---

## Instalação

### Backend

```bash
cd backend
npm install

# Copia e preenche as variáveis de ambiente
cp .env.example .env

# Sincroniza o banco e gera o Prisma Client
npx prisma db push

# (opcional) Popula com dados iniciais
npx prisma db seed

# Modo desenvolvimento
npm run dev
```

### Frontend

```bash
cd frontend
npm install

# Copia e preenche as variáveis
cp .env.example .env

# Modo desenvolvimento
npm run dev
```

---

## Variáveis de Ambiente

### Backend — `.env`

```env
# Banco de dados
DATABASE_URL="postgresql://user:password@host:5432/oficina_pro"

# JWT
JWT_SECRET="segredo_longo_e_aleatorio"
JWT_EXPIRES_IN="7d"

# Servidor
PORT=3333
NODE_ENV=development
FRONTEND_URL="http://localhost:5173"

# Identidade da oficina
SHOP_NAME="Nome da Oficina"

# WhatsApp — Z-API (opcional)
WHATSAPP_ENABLED=false
WHATSAPP_ZAPI_INSTANCE=SUA_INSTANCIA
WHATSAPP_ZAPI_TOKEN=SEU_TOKEN
WHATSAPP_ZAPI_CLIENT_TOKEN=SEU_CLIENT_TOKEN
SHOP_WHATSAPP_PHONE=5531999990000
```

### Frontend — `.env`

```env
VITE_API_URL="http://localhost:3333"
```

---

## Deploy

### Backend → Render

1. Crie um **Web Service** apontando para o repositório do backend
2. Configure as variáveis de ambiente no painel do Render
3. Build command: `npm run build`
4. Start command: `npm start`

### Frontend → Vercel

```bash
# Via CLI
vercel --prod

# Ou conecte o repositório no painel da Vercel
# Build command: npm run build
# Output directory: dist
```

---

## Configurando o WhatsApp (Z-API)

1. Crie uma conta em [z-api.io](https://www.z-api.io)
2. Crie uma instância e anote o **Instance ID**, **Token** e **Client-Token**
3. Clique em **Conectar** e escaneie o QR code com o WhatsApp da oficina
4. Preencha as variáveis `WHATSAPP_*` no `.env` do backend
5. Mude `WHATSAPP_ENABLED` para `true` e reinicie o servidor

> O celular precisa ficar conectado à internet. A Z-API funciona como um WhatsApp Web — não exige aprovação da Meta nem API oficial.

**Mensagens automáticas disparadas:**

| Evento | Destinatário |
|---|---|
| Novo agendamento online | Cliente (confirmação) + Oficina (alerta) |
| Orçamento enviado | Cliente (link de aprovação 48h) |
| OS finalizada | Cliente (aviso de retirada) |

---

## Banco de Dados

### Modelos principais

```
User ──── Mechanic ──── ServiceOrder ──── OSService
                    ├── OSPart
                    ├── Payment
                    ├── OSHistory        ← log de auditoria
                    └── OSChecklist

Client ──── Vehicle ──── ServiceOrder

Appointment ──── ServiceCatalog
ScheduleConfig
```

### Comandos úteis

```bash
# Abre o Prisma Studio (interface visual do banco)
npx prisma studio

# Aplica mudanças do schema no banco
npx prisma db push

# Gera o Prisma Client após mudar o schema
npx prisma generate

# Cria uma migration nomeada
npx prisma migrate dev --name nome_da_migration
```

---

## Perfis de Acesso

| Funcionalidade | Proprietário | Recepcionista | Mecânico |
|---|:---:|:---:|:---:|
| Dashboard | ✅ | ✅ | — |
| Ordens de Serviço | ✅ | ✅ | ✅ |
| Agendamentos | ✅ | ✅ | ✅ |
| Financeiro | ✅ | — | — |
| Clientes e Veículos | ✅ | ✅ | ✅ |
| Mecânicos | ✅ | — | — |
| Catálogo | ✅ | ✅ | — |
| Relatórios | ✅ | ✅ | — |
| Horários | ✅ | — | — |
| Usuários | ✅ | — | — |

---

## Scripts

### Backend

| Comando | Descrição |
|---|---|
| `npm run dev` | Servidor em modo watch (tsx) |
| `npm run build` | Compila TypeScript para `dist/` |
| `npm start` | Inicia versão compilada (produção) |
| `npm run db:migrate` | Cria e aplica migration |
| `npm run db:seed` | Popula banco com dados iniciais |
| `npm run db:studio` | Abre Prisma Studio |

### Frontend

| Comando | Descrição |
|---|---|
| `npm run dev` | Servidor Vite em desenvolvimento |
| `npm run build` | Build de produção |
| `npm run preview` | Preview do build local |

---

## Atalhos de Teclado

| Tecla | Ação |
|---|---|
| `N` | Nova Ordem de Serviço |
| `/` | Foca o campo de busca |
| `ESC` | Fecha modal aberto |
| `Alt + D` | Dashboard |
| `Alt + O` | Ordens de Serviço |
| `Alt + C` | Clientes |
| `Alt + V` | Veículos |

---

## Licença

Projeto privado — todos os direitos reservados.
